import test from 'node:test';
import assert from 'node:assert/strict';
import { semainesRecentes } from '../src/core/barres.ts';

const wk = (n: number, f: (i: number) => number) => Array.from({ length: n }, (_, i) => ({ t: i * 7 * 86400000, km: f(i) }));

test('Barres : les n dernières semaines, de la plus ancienne à la plus récente', () => {
  const r = semainesRecentes(wk(20, (i) => i + 1), 12);
  assert.equal(r.semaines.length, 12);
  assert.equal(r.semaines[0].km, 9); assert.equal(r.semaines[11].km, 20);
});

test('Barres : la plus haute colonne vaut 1, les autres sont proportionnelles', () => {
  const r = semainesRecentes(wk(4, (i) => [10, 20, 40, 30][i]), 12);
  assert.deepEqual(r.semaines.map((s) => s.h), [0.25, 0.5, 1, 0.75]);
  assert.equal(r.max, 40); assert.equal(r.moyenne, 25);
});

test('Barres : une semaine à zéro reste visible mais plate, une semaine allégée est repérée', () => {
  const r = semainesRecentes(wk(6, (i) => [40, 40, 40, 40, 20, 0][i]), 12);
  assert.equal(r.semaines[5].h, 0);
  assert.equal(r.semaines[4].legere, true);
  assert.equal(r.semaines[0].legere, false);
});

test('Barres : sans données ou valeurs aberrantes, pas de division par zéro ni de NaN', () => {
  assert.deepEqual(semainesRecentes([], 12).semaines, []);
  const r = semainesRecentes(wk(3, () => 0), 12);
  assert.ok(r.semaines.every((s) => s.h === 0) && r.max === 0 && r.moyenne === 0);
  const b = semainesRecentes([{ t: 1, km: NaN }, { t: 2, km: 10 }], 12);
  assert.ok(b.semaines.every((s) => Number.isFinite(s.h)));
});

import { minutesParSemaine } from '../src/core/barres.ts';

test('Minutes par semaine : les n dernières semaines (lundis), les semaines vides comptent zéro', () => {
  const now = Date.parse('2026-11-18T12:00:00Z'); // mercredi
  const r = minutesParSemaine([{ date: '2026-11-02', min: 20 }, { date: '2026-11-04', min: 25 }, { date: '2026-11-17', min: 30 }], now, 4);
  assert.deepEqual(r.map((w) => w.km), [0, 45, 0, 30]);
  assert.equal(r.length, 4);
  assert.equal(r[3].t, Date.parse('2026-11-16T00:00:00Z'));
});

test('Minutes par semaine : dates ou durées invalides ignorées', () => {
  const now = Date.parse('2026-11-18T12:00:00Z');
  const r = minutesParSemaine([{ date: 'oups', min: 20 }, { date: '2026-11-17', min: NaN }, { date: '2026-11-17', min: 10 }], now, 2);
  assert.deepEqual(r.map((w) => w.km), [0, 10]);
});
