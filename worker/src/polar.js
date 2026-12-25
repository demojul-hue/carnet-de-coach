// Connecteur Polar : API officielle AccessLink v3 (OAuth 2.0, lecture seule).
// Documentation : https://www.polar.com/accesslink-api/ — voir docs/CONNECTEURS.md.
// Limites de Polar à connaître : seules les séances envoyées dans Polar Flow APRÈS la connexion à Tempo, et depuis moins de
// 30 jours, sont données ; sommeil et Nightly Recharge : 28 jours. L'historique passe par des fichiers .fit ou l'archive Strava.
import { HttpError, kvGet, kvPut, kvDel, mergeDay, otherSport } from './util.js';

export const POLAR_AUTH = 'https://flow.polar.com/oauth2/authorization';
export const POLAR_TOKEN = 'https://polarremote.com/v2/oauth2/token';
export const POLAR_API = 'https://www.polaraccesslink.com';
const CONSENTEMENT = 'Polar demande d’abord d’accepter ses consentements obligatoires : ouvre account.polar.com, accepte-les, puis reconnecte Polar.';
const RECONNECTER = 'Polar a refusé l’accès : reconnecte Polar depuis l’appli.';

/** Le serveur a-t-il ses identifiants Polar (secrets POLAR_CLIENT_ID et POLAR_CLIENT_SECRET) ? */
export const polarConfigure = (env) => !!(env.POLAR_CLIENT_ID && env.POLAR_CLIENT_SECRET);
export async function polarConnected(env) { return polarConfigure(env) && !!(await kvGet(env, 'polar_tokens')); }
export function polarLoginUrl(env, redirect, state) {
  return POLAR_AUTH + '?' + new URLSearchParams({ response_type: 'code', client_id: env.POLAR_CLIENT_ID, redirect_uri: redirect, scope: 'accesslink.read_all', state });
}

/** Retour de Polar : échange du code, puis inscription de la personne (sans elle, Polar refuse toute lecture). */
export async function polarCallback(env, code, redirect, uid) {
  const r = await fetch(POLAR_TOKEN, { method: 'POST', body: new URLSearchParams({ grant_type: 'authorization_code', code: code || '', redirect_uri: redirect }).toString(),
    headers: { Authorization: 'Basic ' + btoa(env.POLAR_CLIENT_ID + ':' + env.POLAR_CLIENT_SECRET), 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' } });
  if (!r.ok) throw new HttpError(502, `Polar refuse la connexion (erreur ${r.status}). Réessaie depuis l’appli.`);
  const j = await r.json(); if (!j.access_token) throw new HttpError(502, 'Polar n’a pas donné de jeton d’accès.');
  const u = await fetch(POLAR_API + '/v3/users', { method: 'POST', body: JSON.stringify({ 'member-id': uid }),
    headers: { Authorization: 'Bearer ' + j.access_token, 'Content-Type': 'application/json', Accept: 'application/json' } });
  if (u.status === 403) throw new HttpError(409, CONSENTEMENT);
  if (!u.ok && u.status !== 409) throw new HttpError(502, `Polar n’a pas pu inscrire ton compte (erreur ${u.status}).`); // 409 : déjà inscrit
  await kvPut(env, 'polar_tokens', { access: j.access_token, user: j.x_user_id ?? null });
}

/** Déconnexion : Polar révoque l'accès, puis le jeton est effacé. */
export async function polarDisconnect(env) {
  const t = await kvGet(env, 'polar_tokens');
  if (t && t.user != null) await fetch(`${POLAR_API}/v3/users/${encodeURIComponent(t.user)}`, { method: 'DELETE', headers: { Authorization: 'Bearer ' + t.access } }).catch(() => {});
  await kvDel(env, 'polar_tokens');
}

async function get(env, path, accept = 'application/json') {
  const t = await kvGet(env, 'polar_tokens'); if (!t) throw new HttpError(409, RECONNECTER);
  const r = await fetch(POLAR_API + path, { headers: { Authorization: 'Bearer ' + t.access, Accept: accept } });
  if (r.status === 401) { await kvDel(env, 'polar_tokens'); throw new HttpError(409, RECONNECTER); }
  if (r.status === 403) throw new HttpError(409, CONSENTEMENT);
  if (r.status === 429) throw new HttpError(429, 'Polar limite le nombre de requêtes : réessaie dans quelques minutes.');
  if (r.status === 404) throw new HttpError(404, 'Polar ne trouve pas cette donnée (plus de 30 jours, ou supprimée).');
  if (!r.ok) throw new HttpError(502, `Polar répond ${r.status}`);
  return r;
}
const getJson = async (env, path) => { const r = await get(env, path); return r.status === 204 ? null : r.json(); };

/** Durée ISO 8601 (« PT1H2M3.5S ») en secondes. */
export function dureeIso(s) {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:([\d.]+)S)?)?$/.exec(String(s || '')); if (!m) return null;
  return (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) || null;
}
/** Sport de Polar (« TRAIL_RUNNING », « ROAD_BIKING »…) → run, bike, swim, hike ou null (reste écarté). */
export function sportPolar(e) {
  const s = `${e.detailed_sport_info || ''} ${e.sport || ''}`;
  if (/SWIMRUN|AQUA|(TRI|DU)ATHLON$|MULTISPORT/i.test(e.detailed_sport_info || '')) return null;
  return /RUNNING|JOGGING/i.test(s) ? 'run' : otherSport(s);
}
export function versSortie(e) {
  const sp = sportPolar(e), sec = dureeIso(e.duration), dist = +e.distance || 0;
  if (!sp || !sec || !dist || !e.start_time) return null;
  // Polar donne l'heure locale sans fuseau et le décalage en minutes
  const local = String(e.start_time).replace(/(\.\d+)?Z?$/, ''); const t = Date.parse(local + 'Z') - (+e.start_time_utc_offset || 0) * 60e3;
  if (!isFinite(t)) return null;
  const hr = e.heart_rate || {};
  return { id: 'polar:' + e.id, source: 'polar', type: { run: 'Run', bike: 'Ride', swim: 'Swim', hike: 'Hike' }[sp], ...(sp !== 'run' ? { sport: sp } : {}), name: '',
    start_date: new Date(t).toISOString(), start_date_local: local, distance: dist, moving_time: sec, elapsed_time: sec,
    average_heartrate: hr.average ?? null, max_heartrate: hr.maximum ?? null, total_elevation_gain: null /* seulement dans le fichier .fit */, fit: sp === 'run' };
}
export async function polarActivities(env, oldest, newest, { other = false } = {}) {
  const l = await getJson(env, '/v3/exercises');
  return (Array.isArray(l) ? l : []).map(versSortie).filter((a) => a && (other || a.type === 'Run') && a.start_date_local.slice(0, 10) >= oldest && a.start_date_local.slice(0, 10) <= newest);
}
export async function polarFit(env, id) { return new Uint8Array(await (await get(env, `/v3/exercises/${encodeURIComponent(id)}/fit`, '*/*')).arrayBuffer()); }

/** VFC de la nuit (Nightly Recharge, RMSSD) et sommeil. Polar ne donne pas de FC de repos quotidienne : sa moyenne de nuit
 *  (heart_rate_avg, 4 h) est une autre mesure, elle n'est pas présentée comme une FC de repos. */
export async function polarWellness(env, oldest, newest) {
  const days = {}, errors = []; const dans = (d) => d >= oldest && d <= newest;
  const safe = async (part, fn) => { try { await fn(); } catch (e) { errors.push({ source: 'polar', part, message: e.message }); } };
  await safe('hrv', async () => { for (const n of ((await getJson(env, '/v3/users/nightly-recharge')) || {}).recharges || []) if (dans(n.date)) mergeDay(days, n.date, { hrv: n.heart_rate_variability_avg > 0 ? n.heart_rate_variability_avg : null }); });
  await safe('sleep', async () => { for (const n of ((await getJson(env, '/v3/users/sleep')) || {}).nights || []) if (dans(n.date)) {
    const s = (+n.light_sleep || 0) + (+n.deep_sleep || 0) + (+n.rem_sleep || 0) + (+n.unrecognized_sleep_stage || 0);
    mergeDay(days, n.date, { sleepH: s ? Math.round(s / 360) / 10 : null, sleepScore: n.sleep_score > 0 ? n.sleep_score : null });
  } });
  return { days: Object.values(days).sort((a, b) => a.date.localeCompare(b.date)), errors };
}

export async function polarProfile(env) {
  const p = (await getJson(env, '/v3/users/physical-info')) || {}; const out = { source: 'polar' };
  if (+p.weight) out.weightKg = Math.round(+p.weight * 10) / 10;
  if (+p.height) out.heightCm = Math.round(+p.height);
  if (p.birthday) out.birthDate = String(p.birthday).slice(0, 10);
  if (/^(fe)?male$/i.test(p.gender || '')) out.sex = /^f/i.test(p.gender) ? 'F' : 'M';
  if (+p.maximum_heart_rate) out.hrMax = Math.round(+p.maximum_heart_rate);
  if (+p.resting_heart_rate) out.hrRest = Math.round(+p.resting_heart_rate);
  return out;
}
/** VO2max du profil Polar : ni la date ni l'origine (test de la montre ou saisie à la main) ne sont données. Elle est donc
 *  affichée, mais jamais comptée dans le VDOT (`vo2maxNonDatee`, pas `vo2max`). */
export async function polarNiveau(env) {
  const p = (await getJson(env, '/v3/users/physical-info')) || {};
  return { source: 'polar', at: Date.now(), vo2max: null, vo2maxNonDatee: +p.vo2_max > 0 ? +p.vo2_max : null };
}
