// Connecteur Garmin : API personnelle officielle (lecture seule).
// Chemins et formats tirés du client de référence publié par Garmin (garmin-connect-personal-api-python 1.0.0)
// et de la spécification Swagger de l'API personnelle. Voir docs/CONNECTEURS.md.
import { HttpError, kvGet, kvPut, kvDel, jwtExp, chunks, dig, pick, findArray, mergeDay, unzipFirstFit, toMs, otherSport } from './util.js';

export const GARMIN_BASE = 'https://personal.connectapi.garmin.com';
const TOKEN_PATH = '/personalapitoken-service/personal-api/personal-api-key/token';
const RUN_TYPE = /running|treadmill|track|trail|ultra|virtual_run|obstacle/i;
const base = (env) => (env.GARMIN_BASE_URL || GARMIN_BASE).replace(/\/+$/, '');

/** Échange la clé personnelle contre un jeton de 24 h (réponse : un JWT brut). */
export async function garminToken(env, force = false) {
  if (!force) { const c = await kvGet(env, 'garmin_token'); if (c && c.exp > Date.now() + 3600e3) return c.token; }
  const r = await fetch(base(env) + TOKEN_PATH, { method: 'POST', headers: { Authorization: 'ApiKey ' + env.GARMIN_API_KEY, Accept: '*/*' } });
  // une clé Garmin expire (30 jours à 1 an, au choix à sa création) : on le note pour que l'appli demande une nouvelle clé
  if (r.status === 401 || r.status === 403) { await kvPut(env, 'garmin_refusee', Date.now()).catch(() => {}); throw new HttpError(502, 'Garmin refuse ta clé API : elle a expiré ou a été supprimée. Crée-en une nouvelle dans Garmin Connect (durée conseillée : 1 an).'); }
  if (!r.ok) throw new HttpError(502, `Garmin ne délivre pas de jeton (erreur ${r.status}).`);
  let token = (await r.text()).trim();
  try { const j = JSON.parse(token); token = typeof j === 'string' ? j : (j.access_token || j.accessToken || j.token || token); } catch (e) { /* JWT brut */ }
  const exp = jwtExp(token) || Date.now() + 23 * 3600e3;
  if (await kvGet(env, 'garmin_refusee')) await kvDel(env, 'garmin_refusee');
  await kvPut(env, 'garmin_token', { token, exp }, Math.max(60, (exp - Date.now()) / 1000 - 300));
  return token;
}

export async function garminGet(env, path, params, accept = 'application/json') {
  const q = params ? '?' + new URLSearchParams(Object.entries(params).filter(([, v]) => v != null)).toString() : '';
  const go = async (tok) => fetch(base(env) + path + q, { headers: { Authorization: 'Bearer ' + tok, Accept: accept } });
  let r = await go(await garminToken(env));
  if (r.status === 401) { await kvDel(env, 'garmin_token'); r = await go(await garminToken(env, true)); }
  if (r.status === 429) throw new HttpError(429, 'Garmin limite le nombre de requêtes : réessaie dans quelques minutes.');
  if (r.status === 404) throw new HttpError(404, `Garmin ne propose pas ${path.split('?')[0]} dans l’API personnelle.`);
  if (!r.ok) throw new HttpError(502, `Garmin répond ${r.status} sur ${path.split('?')[0]}`);
  return r;
}
const getJson = async (env, path, params) => (await garminGet(env, path, params)).json();

const gmtToIso = (s) => (s ? new Date(toMs(String(s).replace(' ', 'T').replace(/(\.\d+)?Z?$/, '') + 'Z')).toISOString() : null);

/** Sorties de course entre deux dates (AAAA-MM-JJ). */
export async function garminActivities(env, oldest, newest, { other = false } = {}) {
  const out = []; const limit = 100;
  for (let start = 0; start < 10000; start += limit) {
    const page = await getJson(env, '/activitylist-service/activities/search/activities', { start, limit, startDate: oldest, endDate: newest });
    const list = Array.isArray(page) ? page : (page.activityList || page.activities || []);
    for (const a of list) {
      const type = (a.activityType && (a.activityType.typeKey || a.activityType.parentTypeKey)) || (a.activityTypeDTO && a.activityTypeDTO.typeKey) || '';
      const os = RUN_TYPE.test(type) ? null : otherSport(type); // randonnée, vélo, natation (la marche reste écartée)
      if (os) {
        if (other && a.distance > 0 && (a.movingDuration || a.duration) > 0) out.push({
          id: 'garmin:' + a.activityId, source: 'garmin', type: ({ bike: 'Ride', swim: 'Swim', hike: 'Hike' })[os], sport: os, name: a.activityName || '',
          start_date: gmtToIso(a.startTimeGMT) || null, start_date_local: a.startTimeLocal || null,
          distance: a.distance, moving_time: a.movingDuration || a.duration, elapsed_time: a.elapsedDuration || a.duration,
          average_heartrate: a.averageHR ?? null, max_heartrate: a.maxHR ?? null, total_elevation_gain: a.elevationGain ?? 0, fit: false,
          average_watts: a.avgPower ?? a.averagePower ?? null, weighted_average_watts: a.normPower ?? a.normalizedPower ?? null, max20_watts: a.maxAvgPower_1200 ?? null,
        });
        continue;
      }
      if (!RUN_TYPE.test(type) || /walk|hik/i.test(type)) continue;
      out.push({
        id: 'garmin:' + a.activityId, source: 'garmin', type: 'Run', sport: type, name: a.activityName || '',
        start_date: gmtToIso(a.startTimeGMT) || null, start_date_local: a.startTimeLocal || null,
        distance: a.distance, moving_time: a.movingDuration || a.duration, elapsed_time: a.elapsedDuration || a.duration,
        average_heartrate: a.averageHR ?? null, max_heartrate: a.maxHR ?? null, total_elevation_gain: a.elevationGain ?? 0,
        cadence: a.averageRunningCadenceInStepsPerMinute ?? null,
        start_latlng: a.startLatitude != null && a.startLongitude != null ? [a.startLatitude, a.startLongitude] : null,
        hr_zones_s: [1, 2, 3, 4, 5].map((i) => a['hrTimeInZone_' + i] ?? null),
        rpe: a.directWorkoutRpe != null ? a.directWorkoutRpe / 10 : null,
        race: /race/i.test(String((a.eventType && (a.eventType.typeKey || a.eventType.typeId)) || (a.eventTypeDTO && a.eventTypeDTO.typeKey) || '')),
      });
    }
    if (list.length < limit) break;
  }
  return out;
}

/** Fichier .fit d'origine (l'API renvoie un zip contenant <id>_ACTIVITY.fit). */
export async function garminFit(env, id) {
  let r;
  try { r = await garminGet(env, `/download-service/files/activity/${encodeURIComponent(id)}`, null, 'application/zip, application/x-zip-compressed, application/octet-stream'); }
  catch (e) { if (e.status === 404) throw new HttpError(404, `Sortie Garmin ${id} introuvable (supprimée ou pas encore synchronisée).`); throw e; }
  return unzipFirstFit(await r.arrayBuffer());
}

/** Santé quotidienne : VFC de la nuit, FC de repos, sommeil. Chaque source est facultative. */
export async function garminWellness(env, oldest, newest) {
  const days = {}; const errors = [];
  const safe = async (label, fn) => { try { await fn(); } catch (e) { errors.push({ source: 'garmin', part: label, message: e.message }); } };
  await safe('hrv', async () => {
    for (const [a, b] of chunks(oldest, newest, 366)) {
      const j = await getJson(env, `/hrv-service/hrv/daily/${a}/${b}`);
      const list = (j && j.hrvSummaries) || findArray(j) || [];
      for (const s of list) mergeDay(days, s.calendarDate, {
        hrv: s.lastNightAvg ?? null, hrv7: s.weeklyAvg ?? null, hrvStatus: s.status || null,
        hrvLow: dig(s, 'baseline.balancedLow') ?? null, hrvHigh: dig(s, 'baseline.balancedUpper') ?? null,
      });
    }
  });
  await safe('summaries', async () => {
    for (const [a, b] of chunks(oldest, newest, 31)) {
      const j = await getJson(env, '/usersummary-service/v2/dailysummaries', { startDate: a, endDate: b });
      for (const d of (Array.isArray(j) ? j : findArray(j) || [])) mergeDay(days, d.calendarDate, {
        restingHr: dig(d, 'heartRate.restingValue') ?? d.restingHeartRate ?? null,
        stress: (dig(d, 'stress.avgLevel') ?? -1) >= 0 ? dig(d, 'stress.avgLevel') : null,
        bodyBattery: dig(d, 'bodyBattery.maxValue') ?? null,
      });
    }
  });
  await safe('sleep', async () => {
    for (const [a, b] of chunks(oldest, newest, 31)) {
      const j = await getJson(env, '/sleep-service/sleep/dailySleepSummariesByDate', { startDate: a, endDate: b });
      for (const s0 of (Array.isArray(j) ? j : findArray(j) || [])) {
        const s = s0.dailySleepDTO || s0;
        mergeDay(days, s.calendarDate, {
          sleepH: s.sleepTimeSeconds ? Math.round(s.sleepTimeSeconds / 360) / 10 : null,
          sleepScore: dig(s, 'sleepScores.overall.value') ?? null,
        });
      }
    }
  });
  return { days: Object.values(days).sort((x, y) => x.date.localeCompare(y.date)), errors };
}

/** Profil : poids (grammes côté Garmin), taille, date de naissance, sexe, FC max et de repos des zones. */
export async function garminProfile(env) {
  const out = { source: 'garmin' };
  try {
    const s = await getJson(env, '/userprofile-service/userprofile/settings');
    const u = s.userData || s;
    const w = +u.weight; if (w) out.weightKg = Math.round((w > 1000 ? w / 1000 : w) * 10) / 10;
    const h = +u.height; if (h) out.heightCm = Math.round(h > 3 ? h : h * 100);
    if (u.birthDate) out.birthDate = String(u.birthDate).slice(0, 10);
    if (u.gender) out.sex = /^f/i.test(u.gender) ? 'F' : 'M';
  } catch (e) { out.profileError = e.message; }
  try {
    const z = await getJson(env, '/biometric-service/heartRateZones/v2');
    const list = Array.isArray(z) ? z : findArray(z) || [z];
    const run = list.find((x) => /run/i.test(String(x.sport || ''))) || list.find((x) => /default|generic/i.test(String(x.sport || ''))) || list[0] || {};
    const mx = pick(run, /^max.*heart.*rate/i) ?? pick(run, /maxHr/i); if (mx) out.hrMax = Math.round(+mx);
    const rs = pick(run, /^resting.*heart.*rate/i); if (rs) out.hrRest = Math.round(+rs);
  } catch (e) { out.zonesError = e.message; }
  return out;
}

/** VO2max de course calculée par Garmin (API personnelle officielle : /metrics-service/metrics/maxmet/daily, client
 *  garmin/connect-personal-api-python get_daily_vo2_max) : dernière valeur des 90 derniers jours, avec sa date. */
export function lireVo2Garmin(j) {
  const list = Array.isArray(j) ? j : findArray(j) || [];
  let best = null;
  for (const it of list) {
    const g = (it && (it.generic || it.running)) || it || {};
    const v = +(g.vo2MaxPreciseValue ?? g.vo2MaxValue ?? it.vo2MaxPreciseValue ?? it.vo2MaxValue);
    const d = String(g.calendarDate || it.calendarDate || it.date || '').slice(0, 10);
    if (v >= 20 && v <= 95 && /^\d{4}-\d{2}-\d{2}$/.test(d) && (!best || d > best.date)) best = { vo2max: v, date: d };
  }
  return best;
}
export async function garminNiveau(env) {
  const b = new Date().toISOString().slice(0, 10), a = new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10);
  const r = lireVo2Garmin(await getJson(env, `/metrics-service/metrics/maxmet/daily/${a}/${b}`));
  return { source: 'garmin', at: Date.now(), vo2max: r ? r.vo2max : null, vo2maxDate: r ? r.date : null };
}
