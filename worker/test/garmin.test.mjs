import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeKV, jwt, mockFetch, json, makeZip } from './helpers.mjs';
import { garminToken, garminActivities, garminFit, garminWellness, garminProfile, GARMIN_BASE } from '../src/garmin.js';

const B = GARMIN_BASE;
const TOKEN_URL = B + '/personalapitoken-service/personal-api/personal-api-key/token';

test('Garmin : échange de la clé contre un JWT, mis en cache jusqu’à son expiration', async () => {
  const env = { GARMIN_API_KEY: 'cle', KV: fakeKV() };
  const tok = jwt(Math.floor(Date.now() / 1000) + 86400);
  const f = mockFetch([['POST', TOKEN_URL, (req) => { assert.equal(req.headers.get('Authorization'), 'ApiKey cle'); return new Response(tok, { headers: { 'Content-Type': 'text/plain' } }); }]]);
  try {
    assert.equal(await garminToken(env), tok);
    assert.equal(await garminToken(env), tok);
    assert.equal(f.calls.length, 1, 'le second appel doit venir du cache');
    const cached = JSON.parse(env.KV.m.get('garmin_token'));
    assert.ok(Math.abs(cached.exp - (Date.now() + 86400e3)) < 5000, 'expiration lue dans le JWT');
  } finally { f.restore(); }
});

test('Garmin : clé refusée → message clair', async () => {
  const env = { GARMIN_API_KEY: 'mauvaise', KV: fakeKV() };
  const f = mockFetch([['POST', TOKEN_URL, () => new Response('', { status: 401 })]]);
  try { await assert.rejects(garminToken(env), /clé API/); } finally { f.restore(); }
});

test('Garmin : liste paginée, seules les courses sont gardées, jeton renouvelé après un 401', async () => {
  const env = { GARMIN_API_KEY: 'cle', KV: fakeKV() };
  let tokens = 0, first401 = true;
  const page = (start) => Array.from({ length: start === 0 ? 100 : 3 }, (_, i) => ({
    activityId: start + i, activityName: 'Sortie ' + (start + i), startTimeGMT: '2026-10-20 06:00:00', startTimeLocal: '2026-10-20 08:00:00',
    activityType: { typeKey: i % 10 === 0 ? 'cycling' : i % 10 === 1 ? 'trail_running' : 'running' }, distance: 10000, duration: 2700, movingDuration: 2650, elapsedDuration: 2800,
    averageHR: 150, maxHR: 170, elevationGain: 40, averageRunningCadenceInStepsPerMinute: 176, hrTimeInZone_2: 1200, directWorkoutRpe: 40 }));
  const f = mockFetch([
    ['POST', TOKEN_URL, () => { tokens++; return new Response(jwt(Math.floor(Date.now() / 1000) + 86400)); }],
    ['GET', B + '/activitylist-service/activities/search/activities', (req, url) => {
      if (first401) { first401 = false; return new Response('', { status: 401 }); }
      assert.equal(url.searchParams.get('startDate'), '2026-10-01');
      return json(page(+url.searchParams.get('start')));
    }],
  ]);
  try {
    const list = await garminActivities(env, '2026-10-01', '2026-10-31');
    assert.equal(tokens, 2, 'nouveau jeton après le 401');
    assert.equal(list.length, 103 - 11, 'vélo exclu (10 + 1 sur 103)');
    const a = list[0];
    assert.equal(a.id, 'garmin:1'); assert.equal(a.start_date, '2026-10-20T06:00:00.000Z');
    assert.equal(a.moving_time, 2650); assert.equal(a.cadence, 176); assert.equal(a.rpe, 4);
    assert.ok(list.some((x) => x.sport === 'trail_running'));
  } finally { f.restore(); }
});

test('Garmin : vélo et natation sur demande, sans fichier .fit', async () => {
  const env = { GARMIN_API_KEY: 'cle', KV: fakeKV() };
  const acts = [
    { activityId: 1, activityName: 'Footing', startTimeGMT: '2026-10-20 06:00:00', activityType: { typeKey: 'running' }, distance: 10000, duration: 2700 },
    { activityId: 2, activityName: 'Vélo', startTimeGMT: '2026-10-21 06:00:00', activityType: { typeKey: 'road_biking' }, distance: 60000, duration: 7200, averageHR: 130 },
    { activityId: 3, activityName: 'Piscine', startTimeGMT: '2026-10-22 06:00:00', activityType: { typeKey: 'lap_swimming' }, distance: 2000, duration: 2400 },
    { activityId: 4, activityName: 'Marche', startTimeGMT: '2026-10-22 08:00:00', activityType: { typeKey: 'walking' }, distance: 4000, duration: 2400 },
    { activityId: 5, activityName: 'Rando', startTimeGMT: '2026-10-23 08:00:00', activityType: { typeKey: 'hiking' }, distance: 15000, duration: 18000, averageHR: 112 },
  ];
  const f = mockFetch([
    ['POST', TOKEN_URL, () => new Response(jwt(Math.floor(Date.now() / 1000) + 86400))],
    ['GET', B + '/activitylist-service/activities/search/activities', () => json(acts)],
  ]);
  try {
    assert.equal((await garminActivities(env, '2026-10-01', '2026-10-31')).length, 1, 'par défaut : course seulement');
    const l = await garminActivities(env, '2026-10-01', '2026-10-31', { other: true });
    assert.deepEqual(l.map((a) => a.type), ['Run', 'Ride', 'Swim', 'Hike'], 'randonnée gardée, marche écartée');
    assert.equal(l[1].sport, 'bike'); assert.equal(l[1].fit, false); assert.equal(l[2].distance, 2000);
  } finally { f.restore(); }
});

test('Garmin : le fichier .fit est extrait du zip', async () => {
  const env = { GARMIN_API_KEY: 'cle', KV: fakeKV() };
  const fit = Buffer.from('.FIT-données-binaires'.repeat(20));
  const zip = await makeZip('123_ACTIVITY.fit', fit);
  const f = mockFetch([
    ['POST', TOKEN_URL, () => new Response(jwt(Math.floor(Date.now() / 1000) + 86400))],
    ['GET', B + '/download-service/files/activity/123', () => new Response(zip, { headers: { 'Content-Type': 'application/zip' } })],
  ]);
  try { assert.deepEqual(Buffer.from(await garminFit(env, '123')), fit); } finally { f.restore(); }
});

test('Garmin : VFC, FC de repos et sommeil fusionnés par jour, une erreur partielle n’arrête rien', async () => {
  const env = { GARMIN_API_KEY: 'cle', KV: fakeKV() };
  const f = mockFetch([
    ['POST', TOKEN_URL, () => new Response(jwt(Math.floor(Date.now() / 1000) + 86400))],
    ['GET', B + '/hrv-service/hrv/daily/', () => json({ hrvSummaries: [
      { calendarDate: '2026-10-20', lastNightAvg: 61, weeklyAvg: 58, status: 'BALANCED', baseline: { balancedLow: 50, balancedUpper: 66 } },
      { calendarDate: '2026-10-21', lastNightAvg: 55, weeklyAvg: 57, status: 'BALANCED', baseline: { balancedLow: 50, balancedUpper: 66 } }] })],
    ['GET', B + '/usersummary-service/v2/dailysummaries', () => json([{ calendarDate: '2026-10-20', heartRate: { restingValue: 44 }, stress: { avgLevel: -1 } }])],
    ['GET', B + '/sleep-service/sleep/dailySleepSummariesByDate', () => new Response('', { status: 500 })],
  ]);
  try {
    const w = await garminWellness(env, '2026-10-20', '2026-10-21');
    assert.deepEqual(w.days[0], { date: '2026-10-20', hrv: 61, hrv7: 58, hrvStatus: 'BALANCED', hrvLow: 50, hrvHigh: 66, restingHr: 44 });
    assert.equal(w.days[1].hrv, 55);
    assert.equal(w.errors.length, 1); assert.equal(w.errors[0].part, 'sleep');
  } finally { f.restore(); }
});

test('Garmin : profil (poids en grammes) et FC max des zones', async () => {
  const env = { GARMIN_API_KEY: 'cle', KV: fakeKV() };
  const f = mockFetch([
    ['POST', TOKEN_URL, () => new Response(jwt(Math.floor(Date.now() / 1000) + 86400))],
    ['GET', B + '/userprofile-service/userprofile/settings', () => json({ userData: { gender: 'MALE', weight: 64000.0, height: 178.0, birthDate: '1996-03-02' } })],
    ['GET', B + '/biometric-service/heartRateZones/v2', () => json([{ sport: 'DEFAULT', maxHeartRateUsed: 195, restingHeartRateUsed: 46 }, { sport: 'RUNNING', maxHeartRateUsed: 197, restingHeartRateUsed: 45 }])],
  ]);
  try {
    const p = await garminProfile(env);
    assert.deepEqual(p, { source: 'garmin', weightKg: 64, heightCm: 178, birthDate: '1996-03-02', sex: 'M', hrMax: 197, hrRest: 45 });
  } finally { f.restore(); }
});
