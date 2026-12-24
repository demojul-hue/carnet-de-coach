import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeKV, mockFetch, json } from './helpers.mjs';
import worker from '../src/index.js';
import { POLAR_API, POLAR_TOKEN, dureeIso, sportPolar, polarActivities, polarWellness, polarProfile, polarNiveau } from '../src/polar.js';
import { SUUNTO_API, SUUNTO_OAUTH, suuntoActivities, suuntoWellness, versSortie } from '../src/suunto.js';

const O = 'https://carnet-sync.example.workers.dev';
const POLAR = { POLAR_CLIENT_ID: 'pid', POLAR_CLIENT_SECRET: 'psec' };
const SUUNTO = { SUUNTO_CLIENT_ID: 'sid', SUUNTO_CLIENT_SECRET: 'ssec', SUUNTO_SUBSCRIPTION_KEY: 'cle' };
const RUN = { id: '2AC312F', start_time: '2026-12-20T08:00:00', start_time_utc_offset: 60, duration: 'PT1H0M30.5S', distance: 12000, heart_rate: { average: 145, maximum: 170 }, sport: 'RUNNING', detailed_sport_info: 'TRAIL_RUNNING' };
const appel = (env, path, { token, method = 'GET', body } = {}) => worker.fetch(new Request(O + path, { method, headers: { ...(token ? { Authorization: 'Bearer ' + token } : {}), 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }), env);
async function relier(env, marque) {
  const { link } = await (await appel(env, '/session/link', { method: 'POST' })).json();
  const l = await appel(env, `/${marque}/login?link=${link}`); assert.equal(l.status, 302);
  const u = new URL(l.headers.get('Location'));
  const cb = await appel(env, `/${marque}/callback?code=abc&state=${u.searchParams.get('state')}`);
  return { u, cb, claim: await (await appel(env, '/session/claim', { method: 'POST', body: { link } })).json() };
}

test('Polar et Suunto : fermées tant que le serveur n’a pas leurs identifiants', async () => {
  const env = { KV: fakeKV() };
  assert.deepEqual((await (await appel(env, '/hello')).json()).montres, { polar: false, suunto: false });
  assert.equal((await appel(env, '/polar/login?link=x')).status, 400);
  assert.deepEqual((await (await appel({ ...env, ...POLAR }, '/hello')).json()).montres, { polar: true, suunto: false });
});

test('Polar : connexion complète, inscription, séances, fichier et déconnexion', async () => {
  const env = { KV: fakeKV(), ...POLAR };
  const f = mockFetch([
    ['POST', POLAR_TOKEN, (r, u, b) => { assert.equal(r.headers.get('Authorization'), 'Basic ' + btoa('pid:psec')); assert.equal(new URLSearchParams(b).get('redirect_uri'), O + '/polar/callback'); return json({ access_token: 'tok', x_user_id: 42 }); }],
    ['POST', POLAR_API + '/v3/users', () => json({}, 409)], // déjà inscrit : accepté
    ['GET', POLAR_API + '/v3/exercises/2AC312F/fit', () => new Response(new Uint8Array([1, 2, 3]))],
    ['GET', POLAR_API + '/v3/exercises', () => json([RUN])],
    ['DELETE', POLAR_API + '/v3/users/42', () => new Response(null, { status: 204 })],
  ]);
  try {
    const { u, cb, claim } = await relier(env, 'polar');
    assert.equal(u.origin + u.pathname, 'https://flow.polar.com/oauth2/authorization'); assert.equal(u.searchParams.get('scope'), 'accesslink.read_all');
    assert.equal(cb.status, 200); assert.equal(claim.status, 'ok'); const token = claim.token;
    assert.equal((await (await appel(env, '/status', { token })).json()).polar.connected, true);
    const j = await (await appel(env, '/activities?oldest=2026-12-01&newest=2026-12-24', { token })).json();
    assert.deepEqual(j.activities.map((a) => a.id), ['polar:2AC312F']);
    assert.equal(new Uint8Array(await (await appel(env, '/activity/polar%3A2AC312F/fit', { token })).arrayBuffer()).length, 3);
    await appel(env, '/polar/disconnect', { token, method: 'POST' });
    assert.ok(f.calls.some((c) => c.method === 'DELETE'), 'accès révoqué chez Polar');
    assert.equal((await (await appel(env, '/status', { token })).json()).polar.connected, false);
  } finally { f.restore(); }
});

test('Polar : un état créé pour une autre marque est refusé', async () => {
  const env = { KV: fakeKV(), ...POLAR, ...SUUNTO };
  const { link } = await (await appel(env, '/session/link', { method: 'POST' })).json();
  const state = new URL((await appel(env, '/polar/login?link=' + link)).headers.get('Location')).searchParams.get('state');
  assert.equal((await appel(env, '/suunto/callback?code=x&state=' + state)).status, 400);
});

test('Polar : consentement manquant expliqué, rien n’est relié', async () => {
  const env = { KV: fakeKV(), ...POLAR };
  const f = mockFetch([['POST', POLAR_TOKEN, () => json({ access_token: 'tok', x_user_id: 1 })], ['POST', POLAR_API + '/v3/users', () => json({}, 403)]]);
  try { const { cb, claim } = await relier(env, 'polar'); assert.equal(cb.status, 400); assert.match(await cb.text(), /account\.polar\.com/); assert.equal(claim.status, 'pending'); } finally { f.restore(); }
});

test('Polar : durée, sport, heure locale ramenée en UTC, dates filtrées', async () => {
  assert.equal(dureeIso('PT2H44M'), 9840); assert.equal(dureeIso('PT45.5S'), 45.5); assert.equal(dureeIso('n’importe quoi'), null);
  assert.equal(sportPolar({ sport: 'CYCLING', detailed_sport_info: 'ROAD_BIKING' }), 'bike'); assert.equal(sportPolar({ sport: 'OTHER', detailed_sport_info: 'WATERSPORTS_WATERSKI' }), null);
  assert.equal(sportPolar({ detailed_sport_info: 'TRIATHLON' }), null); assert.equal(sportPolar({ detailed_sport_info: 'TREADMILL_RUNNING' }), 'run');
  const env = { KV: fakeKV(), ...POLAR }; await env.KV.put('polar_tokens', JSON.stringify({ access: 'tok', user: 1 }));
  const f = mockFetch([['GET', POLAR_API + '/v3/exercises', () => json([RUN, { ...RUN, id: 'vieux', start_time: '2026-11-01T08:00:00' }])]]);
  try {
    const [a, ...reste] = await polarActivities(env, '2026-12-01', '2026-12-24'); assert.equal(reste.length, 0);
    assert.equal(a.start_date, '2026-12-20T07:00:00.000Z'); assert.equal(a.moving_time, 3630.5); assert.equal(a.average_heartrate, 145); assert.equal(a.fit, true);
  } finally { f.restore(); }
});

test('Polar : VFC et sommeil ; la FC moyenne de nuit et la VO2max sans date ne sont pas maquillées', async () => {
  const env = { KV: fakeKV(), ...POLAR }; await env.KV.put('polar_tokens', JSON.stringify({ access: 'tok', user: 1 }));
  const f = mockFetch([
    ['GET', POLAR_API + '/v3/users/nightly-recharge', () => json({ recharges: [{ date: '2026-12-20', heart_rate_avg: 52, heart_rate_variability_avg: 61 }] })],
    ['GET', POLAR_API + '/v3/users/sleep', () => json({ nights: [{ date: '2026-12-20', light_sleep: 14400, deep_sleep: 5400, rem_sleep: 5400, sleep_score: 78 }] })],
    ['GET', POLAR_API + '/v3/users/physical-info', () => json({ weight: 68.04, height: 178, birthday: '1988-04-02', gender: 'MALE', maximum_heart_rate: 188, vo2_max: 54 })],
  ]);
  try {
    assert.deepEqual((await polarWellness(env, '2026-12-01', '2026-12-24')).days, [{ date: '2026-12-20', hrv: 61, sleepH: 7, sleepScore: 78 }]);
    assert.deepEqual(await polarProfile(env), { source: 'polar', weightKg: 68, heightCm: 178, birthDate: '1988-04-02', sex: 'M', hrMax: 188 });
    const n = await polarNiveau(env); assert.equal(n.vo2max, null); assert.equal(n.vo2maxNonDatee, 54);
  } finally { f.restore(); }
});

test('Suunto : connexion, clé d’abonnement, séances', async () => {
  const env = { KV: fakeKV(), ...SUUNTO }; const t = Date.parse('2026-12-20T07:00:00Z');
  const f = mockFetch([
    ['POST', SUUNTO_OAUTH + '/token', () => json({ access_token: 'a1', refresh_token: 'r1', expires_in: 86400 })],
    ['GET', SUUNTO_API + '/v3/workouts/', (r) => { assert.equal(r.headers.get('Ocp-Apim-Subscription-Key'), 'cle'); return json({ payload: [{ workoutKey: 'w1', activityId: 22, startTime: t, stopTime: t + 3700e3, totalTime: 3600, totalDistance: 10000, totalAscent: 350, hrdata: { workoutAvgHR: 150 } }, { workoutKey: 'w2', activityId: 23, startTime: t, totalTime: 1800, totalDistance: 0 }] }); }],
  ]);
  try {
    const { claim } = await relier(env, 'suunto'); assert.equal(claim.status, 'ok');
    const j = await (await appel(env, '/activities?oldest=2026-12-01&newest=2026-12-24', { token: claim.token })).json();
    assert.equal(j.activities.length, 1); const a = j.activities[0];
    assert.deepEqual([a.id, a.type, a.moving_time, a.elapsed_time, a.total_elevation_gain, a.average_heartrate, a.fit], ['suunto:w1', 'Run', 3600, 3700, 350, 150, true]);
  } finally { f.restore(); }
  assert.equal(versSortie({ workoutKey: 'v', activityId: 99, startTime: t, totalTime: 3600, totalDistance: 25000 }).type, 'Ride');
});

test('Suunto : jeton périmé renouvelé ; renouvellement refusé = reconnexion demandée', async () => {
  const env = { KV: fakeKV(), ...SUUNTO }; const perime = JSON.stringify({ access: 'vieux', refresh: 'r1', exp: 0 }); await env.KV.put('suunto_tokens', perime);
  let ok = true;
  const f = mockFetch([
    ['POST', SUUNTO_OAUTH + '/token', (r, u, b) => { assert.equal(new URLSearchParams(b).get('refresh_token'), 'r1'); return ok ? json({ access_token: 'neuf', expires_in: 86400 }) : json({}, 400); }],
    ['GET', SUUNTO_API + '/v3/workouts/', (r) => { assert.equal(r.headers.get('Authorization'), 'Bearer neuf'); return json({ payload: [] }); }],
  ]);
  try {
    assert.deepEqual(await suuntoActivities(env, '2026-12-01', '2026-12-24'), []);
    assert.equal(JSON.parse(await env.KV.get('suunto_tokens')).refresh, 'r1', 'jeton de renouvellement gardé s’il n’est pas renvoyé');
    ok = false; await env.KV.put('suunto_tokens', perime);
    await assert.rejects(suuntoActivities(env, '2026-12-01', '2026-12-24'), /reconnecte Suunto/); assert.equal(await env.KV.get('suunto_tokens'), null);
  } finally { f.restore(); }
});

test('Suunto : nuits sur 20 jours au plus, siestes écartées', async () => {
  const env = { KV: fakeKV(), ...SUUNTO }; await env.KV.put('suunto_tokens', JSON.stringify({ access: 'a', refresh: 'r', exp: Date.now() + 864e5 }));
  const f = mockFetch([['GET', SUUNTO_API + '/247samples/sleep', (r, u) => { assert.ok(u.searchParams.get('to') - u.searchParams.get('from') <= 20 * 864e5);
    return json([{ entryData: { BedtimeEnd: '2026-12-20T07:00:00+01:00', Duration: 27000, AvgHRV: 58, SleepQualityScore: 80 } }, { entryData: { BedtimeEnd: '2026-12-20T15:00:00+01:00', Duration: 1800, IsNap: true } }]); }]]);
  try { assert.deepEqual((await suuntoWellness(env, '2026-10-25', '2026-12-24')).days, [{ date: '2026-12-20', hrv: 58, sleepH: 7.5, sleepScore: 80 }]); } finally { f.restore(); }
});
