import test from 'node:test';
import assert from 'node:assert/strict';
import { resumer, meilleursTemps, hms } from '../src/core/resume.ts';

const DAY = 86400e3, NOW = Date.UTC(2026, 11, 3);
const run = (j: number, km: number, mov: number, x: object = {}) => ({ date: NOW - j * DAY, km, mov, ...x });

test('aucune séance : rien n’est inventé', () => {
  const r = resumer([], [], NOW);
  assert.equal(r.km4w, null); assert.equal(r.kmv, null); assert.equal(r.cur, null); assert.equal(r.dur, null);
  assert.deepEqual(r.perfs, []); assert.deepEqual(r.sports, []); assert.equal(r.hrMaxMeasured, null);
});

test('volume, sortie longue, régularité, ancienneté', () => {
  const runs = [];
  for (let w = 0; w < 8; w++) { runs.push(run(w * 7 + 1, 10, 3000), run(w * 7 + 3, 8, 2400), run(w * 7 + 5, 16, 5400)); }
  runs.push(run(800, 10, 3000));
  const r = resumer(runs, [], NOW);
  assert.equal(r.kmv, 34); assert.equal(r.km4w, 34); assert.equal(r.long30, 16);
  assert.equal(r.cur, 'reg'); assert.equal(r.dur, '2-5');
});

test('meilleurs temps : segment du fichier détaillé, sinon sortie entière proche de la distance', () => {
  const p = meilleursTemps([run(40, 10.05, 2700), run(10, 12, 3500, { best: { 10000: 2650, 5000: 1290 } }), run(5, 5.01, 1300)]);
  const t10 = p.find((x) => x.m === 10000)!, t5 = p.find((x) => x.m === 5000)!;
  assert.equal(t10.s, 2650); assert.equal(t5.s, 1290);
  assert.equal(hms(5074), '1:24:34'); assert.equal(hms(1290), '21:30');
});

test('erreur de GPS plus rapide que le record du monde ignorée', () => {
  assert.equal(meilleursTemps([run(3, 5, 600)]).length, 0);
});

test('autres sports réguliers et heures par semaine', () => {
  const runs = [run(2, 10, 3600), run(9, 10, 3600)];
  const autres = [1, 8, 15, 22].map((j) => ({ date: NOW - j * DAY, sport: 'bike', mov: 7200 }));
  const r = resumer(runs, autres, NOW);
  assert.deepEqual(r.sports, ['velo']); assert.equal(r.h, '1');
});
