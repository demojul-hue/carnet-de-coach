// Connecteur Suunto : Cloud API officielle (OAuth 2.0 + clé d'abonnement), lecture seule.
// Suunto n'ouvre cette API qu'aux organisations acceptées dans son programme partenaire : sans les trois secrets
// (SUUNTO_CLIENT_ID, SUUNTO_CLIENT_SECRET, SUUNTO_SUBSCRIPTION_KEY), la connexion n'est pas proposée et l'appli passe par
// les fichiers .fit de l'appli Suunto. Sources et points à vérifier avec un vrai accès : docs/CONNECTEURS.md.
import { HttpError, kvGet, kvPut, kvDel, mergeDay, DAY } from './util.js';

export const SUUNTO_OAUTH = 'https://cloudapi-oauth.suunto.com/oauth';
export const SUUNTO_API = 'https://cloudapi.suunto.com';
const RECONNECTER = 'Suunto a refusé l’accès : reconnecte Suunto depuis l’appli.';
// Identifiants publiés par Suunto (apizone.suunto.com › FIT file description › Activities.pdf)
const RUN = [1, 22, 53, 59, 60, 103, 115]; // course, trail, tapis, piste, orientation, piste, course verticale
const AUTRE = { bike: [2, 10, 52, 99, 105, 106, 114], swim: [21, 85], hike: [11, 70, 83] };

export const suuntoConfigure = (env) => !!(env.SUUNTO_CLIENT_ID && env.SUUNTO_CLIENT_SECRET && env.SUUNTO_SUBSCRIPTION_KEY);
export async function suuntoConnected(env) { return suuntoConfigure(env) && !!(await kvGet(env, 'suunto_tokens')); }
export function suuntoLoginUrl(env, redirect, state) {
  return SUUNTO_OAUTH + '/authorize?' + new URLSearchParams({ response_type: 'code', client_id: env.SUUNTO_CLIENT_ID, redirect_uri: redirect, state });
}
async function demanderJeton(env, form, ancien = {}) {
  const r = await fetch(SUUNTO_OAUTH + '/token', { method: 'POST', body: new URLSearchParams(form).toString(),
    headers: { Authorization: 'Basic ' + btoa(env.SUUNTO_CLIENT_ID + ':' + env.SUUNTO_CLIENT_SECRET), 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' } });
  if (r.status === 400 || r.status === 401) { if (form.grant_type === 'refresh_token') await kvDel(env, 'suunto_tokens'); throw new HttpError(409, RECONNECTER); }
  if (!r.ok) throw new HttpError(502, `Suunto ne délivre pas de jeton (erreur ${r.status}).`);
  const j = await r.json(); if (!j.access_token) throw new HttpError(502, 'Suunto n’a pas donné de jeton d’accès.');
  const t = { access: j.access_token, refresh: j.refresh_token || ancien.refresh || null, exp: Date.now() + (+j.expires_in || 86400) * 1000 };
  await kvPut(env, 'suunto_tokens', t); return t;
}
export async function suuntoCallback(env, code, redirect) { await demanderJeton(env, { grant_type: 'authorization_code', code: code || '', redirect_uri: redirect }); }
async function jeton(env, force = false) {
  const t = await kvGet(env, 'suunto_tokens'); if (!t) throw new HttpError(409, RECONNECTER);
  if (!force && t.exp > Date.now() + 5 * 60e3) return t.access;
  if (!t.refresh) throw new HttpError(409, RECONNECTER);
  return (await demanderJeton(env, { grant_type: 'refresh_token', refresh_token: t.refresh }, t)).access;
}
export async function suuntoDisconnect(env) {
  const t = await kvGet(env, 'suunto_tokens');
  if (t) await fetch(`${SUUNTO_OAUTH}/deauthorize?client_id=${encodeURIComponent(env.SUUNTO_CLIENT_ID || '')}`, { headers: { Authorization: 'Bearer ' + t.access } }).catch(() => {});
  await kvDel(env, 'suunto_tokens');
}
async function get(env, path, accept = 'application/json') {
  const go = (tok) => fetch(SUUNTO_API + path, { headers: { Authorization: 'Bearer ' + tok, 'Ocp-Apim-Subscription-Key': env.SUUNTO_SUBSCRIPTION_KEY, Accept: accept } });
  let r = await go(await jeton(env)); if (r.status === 401) r = await go(await jeton(env, true));
  if (r.status === 401 || r.status === 403) throw new HttpError(409, RECONNECTER);
  if (r.status === 429) throw new HttpError(429, 'Suunto limite le nombre de requêtes : la suite arrivera à une prochaine synchro.');
  if (r.status === 404) throw new HttpError(404, 'Suunto ne trouve pas cette donnée.');
  if (!r.ok) throw new HttpError(502, `Suunto répond ${r.status}`);
  return r;
}

export function versSortie(w) {
  const n = +w.activityId; const sp = RUN.includes(n) ? 'run' : Object.keys(AUTRE).find((k) => AUTRE[k].includes(n));
  const cle = w.workoutKey || w.workoutId; const t = +w.startTime, sec = +w.totalTime, dist = +w.totalDistance || 0;
  if (!sp || !cle || !t || !sec || !dist) return null;
  const h = w.hrdata || {}; const dec = +w.timeOffsetInMinutes || 0;
  return { id: 'suunto:' + cle, source: 'suunto', type: { run: 'Run', bike: 'Ride', swim: 'Swim', hike: 'Hike' }[sp], ...(sp !== 'run' ? { sport: sp } : {}), name: w.workoutName || w.name || '',
    start_date: new Date(t).toISOString(), start_date_local: new Date(t + dec * 60e3).toISOString().slice(0, 19), distance: dist, moving_time: sec, elapsed_time: w.stopTime > t ? (w.stopTime - t) / 1000 : sec,
    average_heartrate: h.workoutAvgHR || h.avg || null, max_heartrate: h.workoutMaxHR || h.max || null, total_elevation_gain: w.totalAscent ?? null, fit: sp === 'run' };
}
export async function suuntoActivities(env, oldest, newest, { other = false } = {}) {
  // `since` en secondes ; s'il était lu en millisecondes, tout l'historique reviendrait : les dates sont donc refiltrées ici
  const since = Math.floor(Date.parse(oldest + 'T00:00:00Z') / 1000) - 86400; const out = [], N = 100;
  for (let p = 0; p < 10; p++) {
    const j = await (await get(env, `/v3/workouts/?since=${since}&limit=${N}&offset=${p * N}`)).json();
    const l = (j && j.payload) || []; out.push(...l); if (l.length < N) break;
  }
  return out.map(versSortie).filter((a) => a && (other || a.type === 'Run') && a.start_date_local.slice(0, 10) >= oldest && a.start_date_local.slice(0, 10) <= newest);
}
export async function suuntoFit(env, id) { return new Uint8Array(await (await get(env, `/v3/workouts/${encodeURIComponent(id)}/fit`, '*/*')).arrayBuffer()); }

/** Sommeil et VFC de la nuit. Une seule requête (20 derniers jours au plus) : le quota de Suunto est serré, et l'appli garde
 *  déjà les nuits reçues avant. La FC la plus basse de la nuit n'est pas présentée comme une FC de repos. */
export async function suuntoWellness(env, oldest, newest) {
  const b = Date.parse(newest + 'T23:59:59Z'), a = Math.max(Date.parse(oldest + 'T00:00:00Z'), b - 20 * DAY + 1000); const days = {};
  try {
    const l = await (await get(env, `/247samples/sleep?from=${a}&to=${b}`)).json();
    for (const x of Array.isArray(l) ? l : []) {
      const e = x.entryData || {}; if (e.IsNap) continue;
      mergeDay(days, e.BedtimeEnd || x.timestamp, { hrv: e.AvgHRV > 0 ? e.AvgHRV : null, sleepH: e.Duration > 0 ? Math.round(e.Duration / 360) / 10 : null, sleepScore: e.SleepQualityScore > 0 ? e.SleepQualityScore : null });
    }
  } catch (e) { return { days: [], errors: [{ source: 'suunto', part: 'sleep', message: e.message }] }; }
  return { days: Object.values(days).sort((x, y) => x.date.localeCompare(y.date)), errors: [] };
}
