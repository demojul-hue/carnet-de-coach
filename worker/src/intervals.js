// intervals.icu (option) : utile si tu y synchronises déjà une montre d'une autre marque.
import { HttpError, otherSport } from './util.js';
const ICU = 'https://intervals.icu/api/v1';
const auth = (env) => ({ Authorization: 'Basic ' + btoa('API_KEY:' + env.INTERVALS_API_KEY) });
export async function icuActivities(env, oldest, newest, { other = false } = {}) {
  const r = await fetch(`${ICU}/athlete/0/activities?oldest=${oldest}&newest=${newest}`, { headers: auth(env) });
  if (!r.ok) throw new HttpError(502, `intervals.icu répond ${r.status}`);
  const sp = (a) => (/run/i.test(a.type || '') ? 'run' : otherSport(a.type));
  return (await r.json()).filter((a) => sp(a) === 'run' || (other && sp(a))).map((a) => ({
    id: 'icu:' + a.id, source: 'intervals', type: sp(a) === 'run' ? 'Run' : ({ bike: 'Ride', swim: 'Swim', hike: 'Hike' })[sp(a)], ...(sp(a) !== 'run' ? { sport: sp(a) } : {}), name: a.name || '', start_date: a.start_date || (a.start_date_local ? a.start_date_local + 'Z' : null),
    distance: a.distance ?? a.icu_distance, moving_time: a.moving_time ?? a.elapsed_time, elapsed_time: a.elapsed_time,
    average_heartrate: a.average_heartrate ?? a.icu_average_hr ?? null, max_heartrate: a.max_heartrate ?? a.icu_hr_max ?? null,
    total_elevation_gain: a.total_elevation_gain ?? a.icu_elevation_gain ?? 0, fit: sp(a) === 'run' }));
}
export async function icuFit(env, id) {
  const r = await fetch(`${ICU}/activity/${encodeURIComponent(id)}/fit-file`, { headers: auth(env) });
  if (!r.ok) throw new HttpError(r.status === 404 ? 404 : 502, `intervals.icu répond ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
}
