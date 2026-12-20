import test from 'node:test';
import assert from 'node:assert/strict';
import { seuils, repartition, total, lecture } from '../src/core/polarise.ts';

const paces = { M: 222, T: 212 };

test('seuils : test d’effort d’abord, sinon FC max et allures de Daniels (estimés)', () => {
  const t = seuils({ test: { vt1: 150, vt2: 170, paceVt1: 250, paceVt2: 215 }, hrMax: 190, paces });
  assert.deepEqual(t.hr, [150, 170]); assert.deepEqual(t.pace, [250, 215]); assert.equal(t.sourceHr, 'test'); assert.equal(t.sourcePace, 'test');
  const e = seuils({ hrMax: 190, paces });
  assert.deepEqual(e.hr, [156, 165]); assert.equal(Math.round(e.pace![0]), 233); assert.equal(e.pace![1], 212); assert.equal(e.sourceHr, 'estime');
  assert.equal(seuils({}).hr, null);
});

test('répartition : cardio seulement avec une ceinture, sinon allure des tours ou des kilomètres', () => {
  const s = seuils({ test: { vt1: 150, vt2: 170 }, hrMax: 190, paces });
  const hist: Record<number, number> = { 140: 1800, 160: 600, 175: 300 };
  const c = repartition({ hist, capteur: 'ceinture', km: 10, mov: 2700 }, s)!;
  assert.equal(c.methode, 'cardio'); assert.deepEqual([c.s1, c.s2, c.s3], [1800, 600, 300]);
  // même sortie au poignet : à l'allure (3 km faciles, 3 km au seuil, 1 km facile)
  const p = repartition({ hist, capteur: 'poignet', km: 7, mov: 7 * 260, splits: [290, 290, 290, 210, 210, 210, 290] }, s)!;
  assert.equal(p.methode, 'allure'); assert.deepEqual([p.s1, p.s2, p.s3], [1160, 0, 630]);
  // tours : 10 × 400 m en 78 s, récupérations de 60 s, échauffement et retour au calme
  const laps = [{ t: 900, d: 3000 }, ...Array.from({ length: 10 }, () => [{ t: 78, d: 400 }, { t: 60, d: 200 }]).flat(), { t: 600, d: 2000 }];
  const l = repartition({ laps, km: 11, mov: laps.reduce((a, x) => a + x.t, 0) }, s)!;
  assert.equal(l.s3, 780); assert.equal(l.s2, 0);
  assert.equal(repartition({ km: 0, mov: 0 }, { hr: null, pace: null, sourceHr: null, sourcePace: null }), null);
});

test('total et lecture : repères de Seiler', () => {
  const t = total([{ s1: 8000, s2: 500, s3: 1500, methode: 'allure' }, null, { s1: 3000, s2: 0, s3: 0, methode: 'cardio' }])!;
  assert.equal(t.n, 2); assert.equal(t.cardio, 1); assert.equal(Math.round(t.p1 * 100), 85);
  assert.ok(lecture(t).ok); assert.match(lecture(t).txt, /polarisée/);
  assert.match(lecture({ p1: 0.6, p2: 0.3, p3: 0.1 }).txt, /entre les deux seuils/);
  assert.match(lecture({ p1: 0.65, p2: 0.1, p3: 0.25 }).txt, /Moins de 70 %/);
});
