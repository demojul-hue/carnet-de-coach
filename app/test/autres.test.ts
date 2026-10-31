import test from 'node:test';
import assert from 'node:assert/strict';
import { sportOf, toAutre, mergeAutres, chargeAutre, minutesParJour, minutesPour, type Autre } from '../src/core/autres.ts';

const t0 = Date.parse('2026-10-20T06:00:00Z');
const bike = { id: 'garmin:2', source: 'garmin', type: 'Ride', sport: 'bike', name: 'Vélo', start_date: '2026-10-20T06:00:00Z', distance: 60000, moving_time: 7200, average_heartrate: 130 };

test('Autres sports : type reconnu, course à pied écartée', () => {
  assert.equal(sportOf(bike), 'bike'); assert.equal(sportOf({ type: 'Swim' }), 'swim'); assert.equal(sportOf({ type: 'VirtualRide' }), 'bike');
  assert.equal(sportOf({ type: 'Run' }), null); assert.equal(toAutre({ type: 'Run', start_date: bike.start_date, distance: 10000, moving_time: 3000 }), null);
  const a = toAutre(bike)!; assert.equal(a.date, t0); assert.equal(a.km, 60); assert.equal(a.mov, 7200); assert.equal(a.hrAvg, 130);
  assert.equal(toAutre({ ...bike, moving_time: 120 }), null, 'trop court');
});

test('Autres sports : la même séance vue par COROS et Garmin n’est gardée qu’une fois', () => {
  const g = toAutre(bike)!, c = toAutre({ ...bike, id: 'coros:9', source: 'coros', start_date: '2026-10-20T06:02:00Z', distance: 59500 })!;
  const sw = toAutre({ ...bike, id: 'garmin:3', type: 'Swim', sport: 'swim', distance: 2000, moving_time: 2400 })!;
  const m = mergeAutres([g], [c, sw, g]); assert.equal(m.length, 2); assert.deepEqual(m.map((x) => x.sport), ['bike', 'swim']);
});

test('Autres sports : charge avec la FC à vélo, estimée par la durée en natation', () => {
  const w = (bpm: number) => bpm / 100; const b = toAutre(bike)!;
  assert.deepEqual(chargeAutre(b, w, 1.5), { trimp: 120 * 1.3, est: false });
  const s = toAutre({ ...bike, type: 'Swim', sport: 'swim', distance: 2000, moving_time: 3600 })!;
  const c = chargeAutre(s, w, 1.5); assert.ok(c.est); assert.ok(Math.abs(c.trimp - 60 * 1.5 * 0.85) < 1e-9);
  assert.ok(chargeAutre({ ...b, hrAvg: null }, w, 1.5).est);
});

test('Autres sports : minutes par jour et par sport pour juger une séance du plan', () => {
  const o: Autre[] = [toAutre(bike)!, toAutre({ ...bike, id: 4, type: 'Swim', sport: 'swim', distance: 1500, moving_time: 1800 })!];
  const m = minutesParJour(o, [{ date: t0 + 3 * 3600e3, mov: 1200 }]); const j = m.get('2026-10-20');
  assert.equal(minutesPour('bike', j), 120); assert.equal(minutesPour('swim', j), 30); assert.equal(minutesPour('run', j), 20);
  assert.equal(minutesPour('brick', j), 170, 'enchaînement : tous les sports du jour');
  assert.equal(minutesPour('bike', m.get('2026-10-21')), null);
});

test('Randonnée : reconnue, longue durée acceptée, charge avec la FC ou estimée à 50 %', () => {
  const h = toAutre({ id: 9, source: 'coros', type: 'Hike', start_date: '2026-10-20T06:00:00Z', distance: 18000, moving_time: 8 * 3600, average_heartrate: null })!;
  assert.equal(h.sport, 'hike'); assert.equal(h.mov, 8 * 3600);
  const c = chargeAutre(h, (b) => b / 100, 1.5); assert.ok(c.est); assert.ok(Math.abs(c.trimp - 480 * 1.5 * 0.5) < 1e-9);
  assert.equal(chargeAutre({ ...h, hrAvg: 110 }, (b) => b / 100, 1.5).est, false);
});
