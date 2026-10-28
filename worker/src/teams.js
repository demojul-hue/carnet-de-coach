// Équipes et concours « Most Improved Runner ».
//
// Le score est calculé ici, par le serveur, à partir des sorties lues sur la montre (COROS ou Garmin) :
// personne ne peut le modifier depuis son téléphone. Seuls les coureurs qui ont rejoint une équipe sont
// calculés ; leurs coéquipiers voient leur nom, leur photo et leur progression, jamais leurs sorties.
//
// Méthode (expliquée aussi dans l'appli) :
//   - chaque sortie de 3 km ou plus (hors trail et tapis) donne un VDOT (formules de Daniels et Gilbert) ;
//   - le niveau sur une période de 3 mois = moyenne des 2 meilleurs VDOT de cette période ;
//   - progression = (niveau des 3 derniers mois − niveau des 3 premiers mois) / niveau des 3 premiers mois, en %.
//   Périodes : 12 derniers mois glissants, et saison civile (janvier-mars contre octobre-décembre),
//   archivée et figée chaque année.
import { HttpError, kvGet, kvPut, kvDel, rand, iso, DAY } from './util.js';
import { userEnv } from './session.js';
import { garminActivities } from './garmin.js';
import { corosActivities, corosConnected } from './coros.js';

const WIN = 91 * DAY;            // fenêtre de 3 mois
const HISTORY = 456 * DAY;       // 15 mois : de quoi couvrir les 12 mois glissants et la saison civile en cours
const KEEP = 800 * DAY;
const MAX_MEMBERS = 100, MAX_TEAMS = 10;
export const MIN_RUNS = 2;       // sorties qualifiées par fenêtre

/* ------------------------------------------------------------------ calcul */
export function vdot(distM, timeS) {
  const tm = timeS / 60; const v = distM / tm; // m/min
  const vo2 = -4.60 + 0.182258 * v + 0.000104 * v * v;
  const pct = 0.8 + 0.1894393 * Math.exp(-0.012778 * tm) + 0.2989558 * Math.exp(-0.1932605 * tm);
  return vo2 / pct;
}
const EXCLUDED = /trail|treadmill|tapis|virtual|indoor/i;
/** Sorties → performances (date, VDOT). Filtre les mesures peu fiables. */
export function effortsFrom(acts) {
  const out = [];
  for (const a of acts) {
    const d = +a.distance, t = +a.moving_time, ts = Date.parse(a.start_date);
    if (!ts || !(d >= 3000) || !(t >= 600)) continue;
    if (EXCLUDED.test(String(a.sport || '') + ' ' + String(a.type || ''))) continue;
    const pace = t / (d / 1000); if (pace < 150 || pace > 600) continue; // entre 2:30 et 10:00 /km
    const v = vdot(d, t); if (!(v >= 20 && v <= 85)) continue;
    out.push({ id: String(a.id), t: ts, v: Math.round(v * 100) / 100, d: Math.round(d) });
  }
  return out;
}
/** Fusionne en retirant les doublons (même sortie vue par COROS et Garmin, ou déjà connue). */
export function mergeEfforts(oldList, fresh, now = Date.now()) {
  const out = []; const ids = new Set();
  for (const e of [...fresh, ...oldList]) {
    if (ids.has(e.id) || now - e.t > KEEP) continue;
    if (out.some((x) => Math.abs(x.t - e.t) < 10 * 60e3 && Math.abs(x.d - e.d) / Math.max(x.d, e.d) < 0.05)) continue;
    ids.add(e.id); out.push(e);
  }
  return out.sort((a, b) => a.t - b.t);
}
export function levelIn(efforts, from, to) {
  const xs = efforts.filter((e) => e.t >= from && e.t < to).map((e) => e.v).sort((a, b) => b - a);
  return { n: xs.length, level: xs.length >= MIN_RUNS ? (xs[0] + xs[1]) / 2 : null };
}
/** Progression entre les 3 premiers et les 3 derniers mois de [from, to). */
export function progression(efforts, from, to) {
  const a = levelIn(efforts, from, from + WIN), b = levelIn(efforts, to - WIN, to);
  const ok = a.level != null && b.level != null;
  return { start: a.level && +a.level.toFixed(2), end: b.level && +b.level.toFixed(2), nStart: a.n, nEnd: b.n, eligible: ok,
    pct: ok ? +(((b.level - a.level) / a.level) * 100).toFixed(2) : null, from, to };
}
export function scoresFor(efforts, now = Date.now()) {
  const y = new Date(now).getUTCFullYear(); const seasons = {};
  for (const Y of [y - 1, y]) {
    const from = Date.UTC(Y, 0, 1), end = Date.UTC(Y + 1, 0, 1), to = Math.min(end, now);
    if (to - from < 2 * WIN) continue; // moins de 6 mois écoulés : pas encore de comparaison possible
    seasons[Y] = { ...progression(efforts, from, to), final: now >= end };
  }
  return { rolling: progression(efforts, now - 365 * DAY, now), seasons, runs: efforts.filter((e) => now - e.t <= 365 * DAY).length };
}

/* ------------------------------------------------------------------ données d'un coureur */
/** Lit les sorties sur la montre et recalcule le score. Première fois : 15 mois ; ensuite : les 40 derniers jours. */
export async function refreshUser(env, uid, now = Date.now()) {
  const E = await userEnv(env, uid);
  const st = (await kvGet(E, 'effs')) || { list: [], full: false };
  const oldest = iso(st.full ? now - 40 * DAY : now - HISTORY), newest = iso(now + DAY);
  const acts = []; const errors = [];
  if (E.GARMIN_API_KEY) { try { acts.push(...(await garminActivities(E, oldest, newest))); } catch (e) { errors.push('garmin : ' + e.message); } }
  if (await corosConnected(E)) { try { acts.push(...(await corosActivities(E, oldest, newest))); } catch (e) { errors.push('coros : ' + e.message); } }
  const list = mergeEfforts(st.list, effortsFrom(acts), now);
  await kvPut(E, 'effs', { list, full: st.full || (!errors.length && acts.length > 0), at: now });
  const score = { ...scoresFor(list, now), at: now, errors };
  await kvPut(E, 'score', score);
  return score;
}

/* ------------------------------------------------------------------ profils */
const NAME_RE = /^[\p{L}\p{N} ._'’-]{2,30}$/u;
export async function getProfile(env, uid) { return (await kvGet(env, 'prof:' + uid)) || { name: '', photo: null }; }
export async function setProfile(env, uid, { name, photo }) {
  const cur = await getProfile(env, uid);
  if (name !== undefined) { name = String(name).trim().replace(/\s+/g, ' '); if (!NAME_RE.test(name)) throw new HttpError(400, 'Nom d’utilisateur : 2 à 30 lettres ou chiffres.'); cur.name = name; }
  if (photo !== undefined) {
    if (photo === null) cur.photo = null;
    else {
      if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(String(photo))) throw new HttpError(400, 'Photo : format d’image non reconnu.');
      if (photo.length > 90000) throw new HttpError(413, 'Photo trop lourde.');
      cur.photo = photo;
    }
  }
  await kvPut(env, 'prof:' + uid, cur); return cur;
}

/* ------------------------------------------------------------------ équipes */
const TEAM_RE = /^[A-Za-z0-9_-]{8,24}$/;
const TNAME_RE = /^[\p{L}\p{N} ._'’&!-]{2,40}$/u;
async function myTeams(env, uid) { return (await kvGet(env, 'uteams:' + uid)) || []; }
async function league(env) { return (await kvGet(env, 'league')) || []; }
async function setLeague(env, uid, on) {
  const l = await league(env); const has = l.includes(uid);
  if (on && !has) await kvPut(env, 'league', [...l, uid]);
  if (!on && has) await kvPut(env, 'league', l.filter((x) => x !== uid));
}
export async function getTeam(env, id) { return TEAM_RE.test(String(id || '')) ? kvGet(env, 'team:' + id) : null; }

export async function createTeam(env, uid, name) {
  name = String(name || '').trim().replace(/\s+/g, ' ');
  if (!TNAME_RE.test(name)) throw new HttpError(400, 'Nom d’équipe : 2 à 40 caractères.');
  const mine = await myTeams(env, uid); if (mine.length >= MAX_TEAMS) throw new HttpError(409, `${MAX_TEAMS} équipes au maximum.`);
  const team = { id: rand(9), name, owner: uid, created: Date.now(), members: [uid], archives: {} };
  await kvPut(env, 'team:' + team.id, team); await kvPut(env, 'uteams:' + uid, [...mine, team.id]); await setLeague(env, uid, true);
  return team;
}
export async function joinTeam(env, uid, id) {
  const team = await getTeam(env, id); if (!team) throw new HttpError(404, 'Code d’équipe inconnu.');
  if (!team.members.includes(uid)) {
    if (team.members.length >= MAX_MEMBERS) throw new HttpError(409, 'Équipe complète.');
    const mine = await myTeams(env, uid); if (mine.length >= MAX_TEAMS) throw new HttpError(409, `${MAX_TEAMS} équipes au maximum.`);
    team.members.push(uid); await kvPut(env, 'team:' + id, team); await kvPut(env, 'uteams:' + uid, [...mine, id]);
  }
  await setLeague(env, uid, true);
  return team;
}
export async function leaveTeam(env, uid, id) {
  const team = await getTeam(env, id); const mine = await myTeams(env, uid);
  await kvPut(env, 'uteams:' + uid, mine.filter((x) => x !== id));
  if (team) {
    team.members = team.members.filter((x) => x !== uid);
    if (!team.members.length) await kvDel(env, 'team:' + id);
    else { if (team.owner === uid) team.owner = team.members[0]; await kvPut(env, 'team:' + id, team); }
  }
  if (mine.length <= 1) await setLeague(env, uid, false);
}
export async function teamsOf(env, uid) {
  const out = [];
  for (const id of await myTeams(env, uid)) { const t = await getTeam(env, id); if (t) out.push({ id: t.id, name: t.name, members: t.members.length, owner: t.owner === uid }); }
  return out;
}
const rank = (rows, key) => rows.filter((r) => r[key] && r[key].eligible).sort((a, b) => b[key].pct - a[key].pct);

/** Classement d'une équipe : 12 mois glissants, saison en cours, saisons archivées. */
export async function board(env, uid, id, now = Date.now()) {
  const team = await getTeam(env, id); if (!team || !team.members.includes(uid)) throw new HttpError(404, 'Équipe introuvable.');
  const y = new Date(now).getUTCFullYear(); const rows = [];
  for (const m of team.members) {
    const [p, sc] = await Promise.all([getProfile(env, m), kvGet(await userEnv(env, m), 'score')]);
    rows.push({ id: m, me: m === uid, name: p.name || 'Coureur', photo: p.photo || null, rolling: sc ? sc.rolling : null,
      season: sc && sc.seasons ? sc.seasons[y] || null : null, last: sc && sc.seasons ? sc.seasons[y - 1] || null : null, at: sc ? sc.at : null, runs: sc ? sc.runs : 0 });
  }
  // saison précédente : figée une fois pour toutes dès que l'année est terminée
  if (!team.archives) team.archives = {};
  if (!team.archives[y - 1] && team.created < Date.UTC(y, 0, 1) && rows.some((r) => r.last && r.last.final && r.last.eligible)) {
    team.archives[y - 1] = { frozen: now, podium: rank(rows, 'last').map((r, i) => ({ rank: i + 1, id: r.id, name: r.name, photo: r.photo, pct: r.last.pct, start: r.last.start, end: r.last.end })) };
    await kvPut(env, 'team:' + id, team);
  }
  const order = (key) => [...rank(rows, key).map((r) => r.id), ...rows.filter((r) => !(r[key] && r[key].eligible)).map((r) => r.id)];
  return { id: team.id, name: team.name, owner: team.owner === uid, members: rows.map(({ last, ...r }) => r), year: y,
    order: { rolling: order('rolling'), season: order('season') }, archives: team.archives };
}

/* ------------------------------------------------------------------ mise à jour planifiée */
/** Rafraîchit les coureurs inscrits dont le score est le plus ancien (limite de requêtes par exécution). */
export async function refreshLeague(env, now = Date.now(), max = 2) {
  const users = await league(env); const ages = [];
  for (const u of users) { const sc = await kvGet(await userEnv(env, u), 'score'); ages.push([u, sc ? sc.at : 0]); }
  const due = ages.filter(([, at]) => now - at > 12 * 3600e3).sort((a, b) => a[1] - b[1]).slice(0, max);
  const done = [];
  for (const [u] of due) { try { await refreshUser(env, u, now); done.push(u); } catch (e) { console.warn('score', u, e.message); } }
  return done;
}
