// Connecteur Nolio : API v2, clé personnelle (« nolio_sk_… », créée dans le portail API de Nolio, abonnement payant requis).
// Lecture des séances réalisées (real/trainings/) et envoi des séances du plan (planned/trainings/, avec essai à blanc).
// Formats tirés du guide de migration v1 → v2 publié par Nolio (github.com/NolioApp/NolioAPI-Documentation). Voir docs/CONNECTEURS.md.
import { HttpError, kvGet, kvPut, DAY, iso, otherSport } from './util.js';

export const NOLIO_BASE = 'https://www.nolio.io/api/v2';
const base = (env) => (env.NOLIO_BASE_URL || NOLIO_BASE).replace(/\/+$/, '');
const RUN = /course|running|\brun\b|trail|footing|corrida|hardlopen|laufen|piste|track/i;

export const cleValide = (k) => /^nolio_sk_[A-Za-z0-9_-]{8,200}$/.test(String(k || '').trim());

export async function nolioFetch(env, path, { method = 'GET', params, body } = {}) {
  const q = params ? '?' + new URLSearchParams(Object.entries(params).filter(([, v]) => v != null)).toString() : '';
  const r = await fetch(base(env) + path + q, { method, headers: { Authorization: 'Bearer ' + env.NOLIO_KEY, Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  if (r.status === 401) throw new HttpError(502, 'Nolio refuse ta clé : elle est invalide ou révoquée. Crée-en une nouvelle dans le portail API de Nolio.');
  if (r.status === 403) { const j = await r.json().catch(() => null); const c = j && j.error && j.error.code; throw new HttpError(502, c === 'missing_scope' ? 'Ta clé Nolio n’a pas le droit demandé : ajoute-le dans le portail API de Nolio.' : 'Nolio refuse l’accès : la clé personnelle demande un abonnement Nolio payant actif.'); }
  if (r.status === 429) throw new HttpError(429, 'Nolio limite le nombre de requêtes : réessaie plus tard.');
  if (r.status === 204) return null;
  const j = await r.json().catch(() => null);
  if (!r.ok) { const e = j && j.error; const f = e && e.fields ? ' (' + Object.entries(e.fields).map(([k, v]) => `${k} : ${[].concat(v).join(', ')}`).join(' ; ') + ')' : ''; throw new HttpError(r.status === 400 ? 400 : 502, `Nolio répond ${r.status}${e && e.message ? ' : ' + e.message : ''}${f}`); }
  return j;
}

/** Sports de Nolio (spt_…) : nom → course, vélo, natation… (gardés une semaine). */
export async function nolioSports(env) {
  const c = await kvGet(env, 'nolio_sports'); if (c) return c;
  const j = await nolioFetch(env, '/sports/', { params: { limit: 100 } });
  const rows = Array.isArray(j) ? j : (j && j.data) || [];
  const m = {}; for (const s of rows) if (s && s.id) m[s.id] = { name: String(s.name || s.label || s.slug || ''), slug: s.slug || null };
  await kvPut(env, 'nolio_sports', m, 7 * 86400);
  return m;
}
export const sportDe = (s) => { const n = `${(s && s.slug) || ''} ${(s && s.name) || ''}`; return RUN.test(n) && !/vélo|velo|bike|cycl|swim|natation|nage/i.test(n) ? 'run' : otherSport(n); };

const qte = (q, unit) => { if (q == null) return null; if (typeof q === 'number') return q; const v = +q.value; if (!Number.isFinite(v)) return null; const u = q.unit || unit;
  return u === 'km' ? v * 1000 : u === 'mi' ? v * 1609.344 : u === 'min' ? v * 60 : u === 'h' ? v * 3600 : v; };

/** Une séance réalisée de Nolio → format commun des sorties (comme Garmin, COROS, intervals.icu). */
export function versSortie(t, sports) {
  const sp = sportDe(sports[t.sport]); if (!sp) return null;
  const dist = qte(t.distance, 'km'), dur = qte(t.duration, 's');
  const hr = (k) => { const v = t[k] ?? (t.heart_rate && t.heart_rate[k.replace(/^hr_/, '')]); return Number.isFinite(+v) && +v > 0 ? +v : null; };
  return {
    id: 'nolio:' + t.id, source: 'nolio', type: sp === 'run' ? 'Run' : ({ bike: 'Ride', swim: 'Swim', hike: 'Hike' })[sp], ...(sp !== 'run' ? { sport: sp } : {}),
    name: String(t.name || ''), start_date: t.date_start ? `${t.date_start}T${t.hour_start || '12:00:00'}Z` : null,
    distance: dist, moving_time: dur, elapsed_time: dur, average_heartrate: hr('hr_avg'), max_heartrate: hr('hr_max'),
    total_elevation_gain: qte(t.elevation_gain, 'm') || 0, rpe: t.debrief && Number.isFinite(+t.debrief.rpe) ? +t.debrief.rpe : null, fit: false,
  };
}

/** Séances réalisées entre deux dates (AAAA-MM-JJ), page par page (100 au plus par page). */
export async function nolioActivities(env, oldest, newest, { other = false } = {}) {
  const sports = await nolioSports(env); const out = []; let after = null;
  for (let i = 0; i < 20; i++) {
    const j = await nolioFetch(env, '/real/trainings/', { params: { date_from: oldest, date_to: newest, limit: 100, starting_after: after } });
    const rows = (j && j.data) || [];
    for (const t of rows) { const s = versSortie(t, sports); if (s && (s.type === 'Run' || other)) out.push(s); }
    if (!j || !j.has_more || !rows.length) break;
    after = rows[rows.length - 1].id;
  }
  return out;
}

const mmss = (s) => { s = Math.round(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const INT = { warmup: 'warmup', cooldown: 'cooldown', active: 'work', recovery: 'rest' };
/** Étapes de Tempo (ui/etapes.ts) → séance structurée Nolio (`workout`). */
export function versWorkout(steps) {
  const conv = (s) => {
    if (s.kind === 'repeat') return { kind: 'repeat', times: Math.max(1, s.reps | 0), steps: (s.steps || []).map(conv) };
    const n = { kind: 'step', intensity: INT[s.kind] || 'work' };
    if (s.distanceM) n.distance = { value: Math.round(s.distanceM), unit: 'm' }; else if (s.durationS) n.duration = { value: Math.round(s.durationS), unit: 's' };
    n.targets = s.paceLow && s.paceHigh ? [{ type: 'raw', value: mmss(Math.min(s.paceLow, s.paceHigh)), value_max: mmss(Math.max(s.paceLow, s.paceHigh)), unit: '/km' }] : [{ type: 'no_target' }];
    return n;
  };
  return (steps || []).map(conv);
}

/** Sport « course à pied » du compte Nolio (spt_…). */
async function sportCourse(env) {
  const s = await nolioSports(env);
  const id = Object.keys(s).find((k) => sportDe(s[k]) === 'run' && !/trail|piste|track|tapis|treadmill/i.test(s[k].name)) || Object.keys(s).find((k) => sportDe(s[k]) === 'run');
  if (!id) throw new HttpError(409, 'Aucun sport « course à pied » dans ton compte Nolio.');
  return id;
}

/** Envoie les séances du plan dans le calendrier Nolio. Avec dryRun, Nolio valide sans rien créer. Les ids créés sont gardés. */
export async function nolioPush(env, sessions, dryRun) {
  const sport = await sportCourse(env); const today = iso(Date.now()), max = iso(Date.now() + 120 * DAY);
  const faits = (await kvGet(env, 'nolio_planned')) || {}; const results = [];
  for (const s of sessions.slice(0, 21)) {
    if (!s || !s.date || s.date < today || s.date > max) { results.push({ date: s && s.date, ok: false, error: 'Date hors de la fenêtre (aujourd’hui à J+120).' }); continue; }
    const clef = s.date + '|' + s.name;
    if (!dryRun && faits[clef]) { results.push({ date: s.date, ok: true, deja: true }); continue; }
    const body = { date_start: s.date, name: String(s.name || 'Séance').slice(0, 120), sport, ...(s.steps && s.steps.length ? { workout: versWorkout(s.steps) } : {}), ...(dryRun ? { dry_run: true } : {}) };
    try { const j = await nolioFetch(env, '/planned/trainings/', { method: 'POST', body }); if (!dryRun && j && j.id) faits[clef] = j.id; results.push({ date: s.date, ok: true, ...(dryRun ? { dryRun: true } : { id: j && j.id }) }); }
    catch (e) { results.push({ date: s.date, ok: false, error: e.message }); }
  }
  if (!dryRun) await kvPut(env, 'nolio_planned', faits);
  return { results };
}

/** Liste paginée d'un calendrier Nolio (planned/trainings/, planned/competitions/…). */
async function liste(env, path, oldest, newest) {
  const out = []; let after = null;
  for (let i = 0; i < 10; i++) {
    const j = await nolioFetch(env, path, { params: { date_from: oldest, date_to: newest, limit: 100, starting_after: after } });
    const rows = (j && j.data) || []; out.push(...rows);
    if (!j || !j.has_more || !rows.length) break;
    after = rows[rows.length - 1].id;
  }
  return out;
}
/** Séance prévue de Nolio → forme commune pour l'appli (core/nolioplan.ts la place dans les semaines). */
export function versPrevue(t, sports, comp = false) {
  const s = sports[t.sport]; const sp = sportDe(s) || 'other';
  const dist = qte(t.distance, 'km'), dur = qte(t.duration, 's');
  return {
    id: t.id, date: t.date_start, name: String(t.name || (comp ? 'Course' : 'Séance')).slice(0, 120), sport: sp, sportNom: s ? s.name : null,
    km: dist ? Math.round(dist / 100) / 10 : null, min: dur ? Math.round(dur / 60) : null,
    desc: String(t.description ?? t.comment ?? '').slice(0, 600) || null, comp, ...(Array.isArray(t.workout) ? { workout: t.workout } : {}),
  };
}
/** Plan Nolio entre deux dates : séances et courses prévues ; séances structurées des 10 prochains jours lues en détail. */
export async function nolioPlan(env, oldest, newest) {
  const sports = await nolioSports(env);
  const tr = await liste(env, '/planned/trainings/', oldest, newest);
  let cp = []; try { cp = await liste(env, '/planned/competitions/', oldest, newest); } catch (e) { /* courses : facultatif */ }
  const soon = iso(Date.now() + 10 * DAY), today = iso(Date.now() - DAY);
  let n = 0;
  for (const t of tr) {
    if (n >= 8 || !t.has_structured_workout || t.workout || t.date_start < today || t.date_start > soon) continue;
    n++; try { const d = await nolioFetch(env, `/planned/trainings/${encodeURIComponent(t.id)}/`); if (d && Array.isArray(d.workout)) t.workout = d.workout; } catch (e) { /* détail facultatif */ }
  }
  return { at: Date.now(), rows: [...tr.map((t) => versPrevue(t, sports)), ...cp.map((c) => versPrevue(c, sports, true))].sort((a, b) => String(a.date).localeCompare(String(b.date))) };
}
