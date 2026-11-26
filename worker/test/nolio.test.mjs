import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeKV, mockFetch, json } from './helpers.mjs';
import { nolioActivities, nolioPush, nolioPlan, versWorkout, versSortie, cleValide, NOLIO_BASE } from '../src/nolio.js';

const B = NOLIO_BASE;
const SPORTS = { data: [{ id: 'spt_run', name: 'Course à pied' }, { id: 'spt_trail', name: 'Trail' }, { id: 'spt_bike', name: 'Vélo de route' }, { id: 'spt_yoga', name: 'Yoga' }], has_more: false };

test('Nolio : clé personnelle reconnue à son préfixe', () => {
  assert.ok(cleValide('nolio_sk_abcdEFGH1234'));
  assert.ok(!cleValide('abc'));
  assert.ok(!cleValide('nolio_sk_ espace'));
});

test('Nolio : séances réalisées paginées, unités converties, sports triés', async () => {
  const env = { NOLIO_KEY: 'nolio_sk_test1234', KV: fakeKV() };
  const p1 = { data: [
    { id: 'trn_1', name: 'Footing', sport: 'spt_run', date_start: '2026-11-20', hour_start: '07:30:00', duration: { value: 3600, unit: 's' }, distance: { value: 12, unit: 'km' }, elevation_gain: { value: 80, unit: 'm' }, debrief: { rpe: 4 } },
    { id: 'trn_2', name: 'Sortie vélo', sport: 'spt_bike', date_start: '2026-11-21', hour_start: '10:00:00', duration: { value: 5400, unit: 's' }, distance: { value: 45, unit: 'km' } },
  ], has_more: true };
  const p2 = { data: [{ id: 'trn_3', name: 'Yoga', sport: 'spt_yoga', date_start: '2026-11-22', duration: { value: 1800, unit: 's' }, distance: null }], has_more: false };
  const f = mockFetch([
    ['GET', B + '/sports/', () => json(SPORTS)],
    ['GET', B + '/real/trainings/', (req, url) => { assert.equal(req.headers.get('Authorization'), 'Bearer nolio_sk_test1234'); return json(url.searchParams.get('starting_after') === 'trn_2' ? p2 : p1); }],
  ]);
  try {
    const runs = await nolioActivities(env, '2026-11-01', '2026-11-30');
    assert.deepEqual(runs.map((r) => r.id), ['nolio:trn_1']);
    assert.equal(runs[0].distance, 12000); assert.equal(runs[0].moving_time, 3600); assert.equal(runs[0].start_date, '2026-11-20T07:30:00Z'); assert.equal(runs[0].rpe, 4); assert.equal(runs[0].fit, false);
    const all = await nolioActivities(env, '2026-11-01', '2026-11-30', { other: true });
    assert.deepEqual(all.map((r) => r.type), ['Run', 'Ride']);
    assert.equal(f.calls.filter((c) => c.url.includes('/sports/')).length, 1, 'sports gardés en cache');
  } finally { f.restore(); }
});

test('Nolio : étapes du plan → séance structurée (répétitions, allures en m:ss /km)', () => {
  const w = versWorkout([
    { kind: 'warmup', distanceM: 2000, paceLow: 330, paceHigh: 360 },
    { kind: 'repeat', reps: 5, steps: [{ kind: 'active', distanceM: 1000, paceLow: 237, paceHigh: 243 }, { kind: 'recovery', durationS: 120 }] },
  ]);
  assert.deepEqual(w[0], { kind: 'step', intensity: 'warmup', distance: { value: 2000, unit: 'm' }, targets: [{ type: 'raw', value: '5:30', value_max: '6:00', unit: '/km' }] });
  assert.equal(w[1].kind, 'repeat'); assert.equal(w[1].times, 5);
  assert.deepEqual(w[1].steps[1], { kind: 'step', intensity: 'rest', duration: { value: 120, unit: 's' }, targets: [{ type: 'no_target' }] });
});

test('Nolio : envoi d’abord à blanc, puis création sans doublon', async () => {
  const env = { NOLIO_KEY: 'nolio_sk_test1234', KV: fakeKV() };
  const day = new Date(Date.now() + 2 * 86400e3).toISOString().slice(0, 10);
  const bodies = [];
  const f = mockFetch([
    ['GET', B + '/sports/', () => json(SPORTS)],
    ['POST', B + '/planned/trainings/', (req, url, body) => { const b = JSON.parse(body); bodies.push(b); return json(b.dry_run ? { ok: true } : { id: 'ptrn_9' }, 201); }],
  ]);
  try {
    const s = [{ date: day, name: 'Seuil · 10 km', steps: [{ kind: 'active', durationS: 600 }] }];
    const a = await nolioPush(env, s, true);
    assert.ok(a.results[0].ok && a.results[0].dryRun); assert.equal(bodies[0].sport, 'spt_run'); assert.equal(bodies[0].dry_run, true);
    const b = await nolioPush(env, s, false);
    assert.equal(b.results[0].id, 'ptrn_9'); assert.equal(bodies[1].dry_run, undefined);
    const c = await nolioPush(env, s, false);
    assert.ok(c.results[0].deja, 'une séance déjà envoyée n’est pas recréée');
    assert.equal(bodies.length, 2);
  } finally { f.restore(); }
});

test('Nolio : 403 → abonnement payant demandé', async () => {
  const env = { NOLIO_KEY: 'nolio_sk_test1234', KV: fakeKV() };
  const f = mockFetch([['GET', B + '/sports/', () => json({ error: { code: 'permission_denied' } }, 403)]]);
  try { await assert.rejects(nolioActivities(env, '2026-11-01', '2026-11-30'), /abonnement Nolio payant/); } finally { f.restore(); }
});

test('Nolio : séance sans sport connu ignorée', () => {
  assert.equal(versSortie({ id: 'trn_x', sport: 'spt_?' }, {}), null);
});

test('Nolio : plan prévu (séances + courses), détail des séances structurées proches', async () => {
  const env = { NOLIO_KEY: 'nolio_sk_test1234', KV: fakeKV() };
  const d1 = new Date(Date.now() + 2 * 86400e3).toISOString().slice(0, 10), d2 = new Date(Date.now() + 40 * 86400e3).toISOString().slice(0, 10);
  const f = mockFetch([
    ['GET', B + '/sports/', () => json(SPORTS)],
    ['GET', B + '/planned/trainings/ptrn_1/', () => json({ id: 'ptrn_1', workout: [{ kind: 'step', intensity: 'work', duration: { value: 600, unit: 's' }, targets: [{ type: 'no_target' }] }] })],
    ['GET', B + '/planned/trainings/', () => json({ data: [
      { id: 'ptrn_1', name: 'Seuil 3 × 10 min', sport: 'spt_run', date_start: d1, duration: { value: 4200, unit: 's' }, has_structured_workout: true, description: 'Au seuil' },
      { id: 'ptrn_2', name: 'Vélo', sport: 'spt_bike', date_start: d2, duration: { value: 3600, unit: 's' }, distance: { value: 30, unit: 'km' } },
    ], has_more: false })],
    ['GET', B + '/planned/competitions/', () => json({ data: [{ id: 'pcmp_1', name: 'Trail des Fagnes', sport: 'spt_trail', date_start: d2, distance: { value: 42, unit: 'km' } }], has_more: false })],
  ]);
  try {
    const p = await nolioPlan(env, d1, d2);
    assert.equal(p.rows.length, 3);
    const s = p.rows.find((r) => r.id === 'ptrn_1'); assert.equal(s.min, 70); assert.equal(s.sport, 'run'); assert.equal(s.desc, 'Au seuil'); assert.equal(s.workout.length, 1);
    assert.equal(p.rows.find((r) => r.id === 'ptrn_2').km, 30);
    const c = p.rows.find((r) => r.comp); assert.equal(c.name, 'Trail des Fagnes'); assert.equal(c.sport, 'run'); assert.equal(c.km, 42);
  } finally { f.restore(); }
});
