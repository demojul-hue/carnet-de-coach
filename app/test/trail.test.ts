import test from 'node:test';
import assert from 'node:assert/strict';
import { kmEffort, distanceEffort, trailValide, categorie, libelleTrail, adapterSemaine, FORMATS, longueMax } from '../src/core/trail.ts';

test('trail : km-effort ITRA = km + D+/100', () => {
  assert.equal(kmEffort({ km: 42, dplus: 2000 }), 62);
  assert.equal(distanceEffort({ km: 25, dplus: 1000 }), 35000);
  assert.equal(categorie({ km: 42, dplus: 2000 }), 'M');
  assert.equal(categorie({ km: 12, dplus: 400 }), 'XS');
  assert.equal(categorie({ km: 170, dplus: 10000 }), 'XXL');
  assert.equal(longueMax({ km: 110, dplus: 6000 }), 240);
  assert.equal(FORMATS.length, 5);
});

test('trail : saisie vérifiée (virgule, bornes)', () => {
  assert.deepEqual(trailValide({ km: '23,5', dplus: '1 200' }), { km: 23.5, dplus: 1200 });
  assert.equal(trailValide({ km: 2, dplus: 100 }), null);
  assert.equal(trailValide({ km: 30, dplus: -5 }), null);
  assert.equal(trailValide(null), null);
  assert.match(libelleTrail({ km: 30, dplus: 1500 }), /^Trail 30 km · 1[\s  ]?500 m D\+$/);
});

const semaine = () => [
  { k: 'E', title: 'Footing', det: '8 km', km: 8, z: 'Z1–Z2' },
  { k: 'Q', title: 'Seuil', det: '…', km: 10, z: 'Z4' },
  { k: 'X', title: 'Repos', det: '', km: 0, z: '' },
  { k: 'Q', title: 'Allure marathon', det: '…', km: 12, z: 'Z3' },
  { k: 'X', title: 'Repos', det: '', km: 0, z: '' },
  { k: 'E', title: 'Footing', det: '9 km', km: 9, z: 'Z1–Z2' },
  { k: 'L', title: 'Sortie longue', det: '…', km: 24, z: 'Z2' },
];

test('trail : semaine spécifique — côtes longues, sortie longue avec D+, enchaînement pour un trail long', () => {
  const d = adapterSemaine(semaine(), { t: { km: 70, dplus: 3500 }, phase: 'spécifique', deload: false, prog: 1, i: 4 });
  assert.equal(d[1].title, 'Côtes longues'); assert.match(d[1].det, /7 × 4 min en montée/);
  assert.equal(d[6].title, 'Sortie longue en terrain vallonné'); assert.equal(d[6].dplus, 1200); // 24 km × 50 m/km × 1,0, arrondi à 50 m
  assert.equal(d[5].title, 'Footing sur sentier');
  assert.match(d[0].det, /descentes/);
});

test('trail : développement — côtes courtes, moins de D+ ; semaine allégée sans côtes', () => {
  const d = adapterSemaine(semaine(), { t: { km: 25, dplus: 1000 }, phase: 'développement', deload: false, prog: 0, i: 1 });
  assert.equal(d[1].title, 'Côtes courtes'); assert.equal(d[6].dplus, 400); // 24 × 40 × 0,4 ≈ 384 → 400
  assert.equal(d[5].title, 'Footing');
  const a = adapterSemaine(semaine(), { t: { km: 25, dplus: 1000 }, phase: 'développement', deload: true, prog: 0, i: 3 });
  assert.equal(a[1].title, 'Seuil');
});

test('trail : jour de course renommé, sans allure au km', () => {
  const d = adapterSemaine([{ k: 'R', title: 'Course · 62 km', det: 'Mon trail · objectif 6:10:00 (5:58/km)', km: 63, z: 'Course' }], { t: { km: 42, dplus: 2000 }, phase: 'course', deload: false, prog: 0, i: 9 });
  assert.match(d[0].title, /^Course · Trail 42 km/); assert.equal(d[0].km, 42); assert.doesNotMatch(d[0].det, /\/km/);
});
