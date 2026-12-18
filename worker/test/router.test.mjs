import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeKV, jwt, mockFetch, json } from './helpers.mjs';
import worker from '../src/index.js';
import { GARMIN_BASE } from '../src/garmin.js';

const TOKEN = 'code-acces-tres-long-123';
const ORIGIN = 'https://julien.github.io';
const req = (path, init = {}) => new Request('https://carnet-sync.example.workers.dev' + path, {
  ...init, headers: { Authorization: 'Bearer ' + TOKEN, Origin: ORIGIN, ...(init.headers || {}) } });
const baseEnv = () => ({ APP_TOKEN: TOKEN, ALLOWED_ORIGIN: ORIGIN + ', http://localhost:8080', KV: fakeKV() });
const garminRoutes = () => [
  ['POST', GARMIN_BASE + '/personalapitoken-service', () => new Response(jwt(Math.floor(Date.now() / 1000) + 86400))],
  ['GET', GARMIN_BASE + '/activitylist-service', () => json([{ activityId: 9, activityType: { typeKey: 'running' }, startTimeGMT: '2026-10-20 06:00:00', distance: 8000, movingDuration: 2400, averageHR: 140 }])],
  ['GET', GARMIN_BASE + '/hrv-service/hrv/daily/', () => json({ hrvSummaries: [{ calendarDate: '2026-10-20', lastNightAvg: 60 }] })],
  ['GET', GARMIN_BASE + '/usersummary-service/v2/dailysummaries', () => json([{ calendarDate: '2026-10-20', heartRate: { restingValue: 45 } }])],
  ['GET', GARMIN_BASE + '/sleep-service/', () => json([])],
];

test('Routeur : code d’accès, origine et préflight CORS', async () => {
  const env = baseEnv();
  let r = await worker.fetch(new Request('https://x.dev/ping', { headers: { Origin: ORIGIN } }), env);
  assert.equal(r.status, 401);
  r = await worker.fetch(req('/ping', { headers: { Origin: 'https://pirate.example' } }), env);
  assert.equal(r.status, 403);
  r = await worker.fetch(req('/ping', { method: 'OPTIONS' }), env);
  assert.equal(r.status, 204); assert.equal(r.headers.get('Access-Control-Allow-Origin'), ORIGIN);
  assert.match(r.headers.get('Access-Control-Allow-Methods'), /POST/);
  r = await worker.fetch(req('/ping'), env);
  assert.equal(r.status, 200); assert.equal((await r.json()).ok, true);
  r = await worker.fetch(req('/ping'), { ...env, APP_TOKEN: 'court' });
  assert.equal(r.status, 401, 'code trop court : mode propriétaire désactivé');
});

test('Routeur : état des sources', async () => {
  const env = { ...baseEnv(), GARMIN_API_KEY: 'k' };
  const r = await worker.fetch(req('/status'), env); const s = await r.json();
  assert.deepEqual([s.garmin.configured, s.coros.configured, s.coros.connected], [true, true, false]);
});

test('Routeur : sorties Garmin avec drapeau .fit, dates vérifiées', async () => {
  const env = { ...baseEnv(), GARMIN_API_KEY: 'k' }; const f = mockFetch(garminRoutes());
  try {
    let r = await worker.fetch(req('/activities?oldest=2026-10-01&newest=2026-10-31'), env);
    const j = await r.json();
    assert.equal(j.activities.length, 1); assert.equal(j.activities[0].fit, true); assert.deepEqual(j.errors, []);
    r = await worker.fetch(req('/activities?oldest=01-10-2026'), env); assert.equal(r.status, 400);
  } finally { f.restore(); }
});

test('Routeur : aucune source → 409 explicite', async () => {
  const r = await worker.fetch(req('/activities?oldest=2026-10-01&newest=2026-10-31'), baseEnv());
  assert.equal(r.status, 409); assert.match(await r.text(), /GARMIN_API_KEY/);
});

test('Routeur : santé quotidienne fusionnée', async () => {
  const env = { ...baseEnv(), GARMIN_API_KEY: 'k' }; const f = mockFetch(garminRoutes());
  try {
    const j = await (await worker.fetch(req('/wellness?oldest=2026-10-15&newest=2026-10-21'), env)).json();
    assert.deepEqual(j.days, [{ date: '2026-10-20', hrv: 60, restingHr: 45, src: ['garmin'] }]); // provenance gardée (moteur adaptatif)
  } finally { f.restore(); }
});

test('Routeur : la connexion COROS exige le code d’accès', async () => {
  const env = baseEnv();
  let r = await worker.fetch(new Request('https://x.dev/coros/login?token=faux'), env);
  assert.equal(r.status, 400); assert.match(await r.text(), /incorrect/);
  r = await worker.fetch(new Request('https://x.dev/coros/workouts', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN }, body: '{}' }), env);
  assert.equal(r.status, 409, 'COROS non connecté');
});

test('Routeur : identifiant de séance invalide refusé', async () => {
  const env = { ...baseEnv(), GARMIN_API_KEY: 'k' };
  const r = await worker.fetch(req('/activity/' + encodeURIComponent('garmin:../../etc') + '/fit'), env);
  assert.equal(r.status, 400);
});

test('Routeur : l’appli servie par le serveur lui-même est autorisée, une autre origine non', async () => {
  const env = { APP_TOKEN: TOKEN, ALLOWED_ORIGIN: '', KV: fakeKV() };
  const same = 'https://carnet-sync.example.workers.dev';
  let r = await worker.fetch(new Request(same + '/ping', { headers: { Authorization: 'Bearer ' + TOKEN, Origin: same } }), env);
  assert.equal(r.status, 200);
  r = await worker.fetch(new Request(same + '/ping', { headers: { Authorization: 'Bearer ' + TOKEN, Origin: 'https://pirate.example' } }), env);
  assert.equal(r.status, 403);
});

test('Journal d’erreurs anonyme : rien de stocké, adresses et e-mails nettoyés', async () => {
  const env = baseEnv(); const lines = []; const orig = console.error; console.error = (x) => lines.push(x);
  try {
    let r = await worker.fetch(new Request('https://x.dev/err', { method: 'POST', headers: { Origin: 'https://x.dev' }, body: JSON.stringify({ m: 'TypeError at https://x.dev/app.js?token=abc', s: 'a@b.com', v: 'v1', tab: 'plan' }) }), env);
    assert.equal(r.status, 204); assert.equal(env.KV.m.size, 0);
    const o = JSON.parse(lines[0]); assert.equal(o.evt, 'app-err'); assert.doesNotMatch(lines[0], /token=abc|a@b\.com/);
    r = await worker.fetch(new Request('https://x.dev/err', { method: 'POST', headers: { Origin: 'https://pirate.example' }, body: '{}' }), env);
    assert.equal(r.status, 403);
  } finally { console.error = orig; }
});

test('Limite KV du jour : cache sauté, vraie donnée refusée avec un message clair', async () => {
  const { kvPut, HttpError } = await import('../src/util.js');
  const full = { KV: { put: async () => { throw new Error('KV put() limit exceeded for the day.'); } } };
  const warn = console.warn; console.warn = () => {};
  try {
    await kvPut(full, 'routed3:12', { a: 1 }, 3600); // cache : pas d'erreur
    await assert.rejects(kvPut(full, 'u:abc:prof:x', { a: 1 }), (e) => e instanceof HttpError && e.status === 503);
    await assert.rejects(kvPut(full, 'sess:x', { a: 1 }, 3600), (e) => e.status === 503);
  } finally { console.warn = warn; }
});
