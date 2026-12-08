import test from 'node:test';
import assert from 'node:assert/strict';
import { volumeActuel, facteurPause } from '../src/core/volactuel.ts';

const DAY = 864e5, now = Date.UTC(2026, 11, 9);
// `kms[i]` = km de la semaine i avant aujourd'hui (0 = cette semaine), en 4 sorties
const semaines = (kms: number[]) => kms.flatMap((km, i) => km ? [1, 2, 4, 6].map((d) => ({ date: now - (i * 7 + d) * DAY, km: km / 4 })) : []);

test('sans pause : volume des 8 dernières semaines', () => {
  const v = volumeActuel(semaines([60, 60, 60, 60, 60, 60, 60, 60, 60]), now)!;
  assert.equal(v.depart, 60); assert.equal(v.habituel, 60); assert.equal(v.pause, 0);
});

test('une semaine sans course (vacances courtes) est mise de côté', () => {
  const v = volumeActuel(semaines([100, 0, 100, 100, 100, 100, 100, 100, 100]), now)!;
  assert.equal(v.vides, 1); assert.equal(v.depart, 100); assert.equal(v.moy8, Math.round(700 / 8));
});

test('un mois de vacances après 100 km/sem : habituel 100, départ réduit, pas la moyenne brute de 50', () => {
  const v = volumeActuel(semaines([0, 0, 0, 0, 100, 100, 100, 100, 100, 100, 100, 100]), now)!;
  assert.ok(v.enCours && v.pause >= 28 && v.pause < 35, String(v.pause));
  assert.equal(v.habituel, 100); assert.equal(v.moy8, 50);
  assert.equal(v.depart, 60, '4 à 8 semaines d’arrêt : 60 % du volume habituel');
});

test('pause terminée : la proposition remonte vers l’habituel, puis suit ce qui est couru', () => {
  // 3 semaines d'arrêt, reprise depuis 1 semaine à 40 km
  const v = volumeActuel(semaines([40, 0, 0, 0, 100, 100, 100, 100, 100, 100, 100, 100]), now)!;
  assert.ok(!v.enCours && v.pause >= 21 && v.depuis === 0, JSON.stringify(v));
  assert.ok(v.depart >= 75 && v.depart <= 100, String(v.depart));
  // reprise finie (3 semaines à 90 km depuis le retour après 16 jours d'arrêt) : seul compte le volume couru
  const w = volumeActuel(semaines([90, 90, 90, 0, 0, 100, 100, 100, 100, 100, 100, 100]), now)!;
  assert.ok(w.pause >= 14 && w.depart >= 88 && w.depart <= 96, JSON.stringify(w));
});

test('parts gardées selon la durée de la pause', () => {
  assert.deepEqual([10, 20, 40, 70, 120].map(facteurPause), [1, 0.75, 0.6, 0.5, 0.4]);
  assert.equal(volumeActuel([], now), null);
});
