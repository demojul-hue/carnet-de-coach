import { test } from 'node:test';
import assert from 'node:assert/strict';
import { famille, conformite } from '../src/core/seances.ts';

test('famille : chaque type de séance du plan a sa famille', () => {
  for (const t of ['E', 'rec', 'opener']) assert.equal(famille(t), 'facile');
  for (const t of ['L', 'MLR', 'Lq']) assert.equal(famille(t), 'longue');
  assert.equal(famille('T'), 'seuil');
  for (const t of ['I', 'R', 'cotes']) assert.equal(famille(t), 'vo2');
  for (const t of ['M', 'HM', 'K10', 'K5', 'race']) assert.equal(famille(t), 'course');
  assert.equal(famille('X'), 'repos');
  assert.equal(famille('inconnu'), 'facile');
});

test('conformité : case cochée ou sortie entre 70 et 130 % du prévu', () => {
  assert.equal(conformite({ prevuKm: 10, faitKm: null, coche: true, passe: true }), 'conforme');
  assert.equal(conformite({ prevuKm: 10, faitKm: 7, coche: false, passe: true }), 'conforme');
  assert.equal(conformite({ prevuKm: 10, faitKm: 13, coche: false, passe: true }), 'conforme');
});

test('conformité : sortie hors de la fourchette = à côté', () => {
  assert.equal(conformite({ prevuKm: 10, faitKm: 6.9, coche: false, passe: true }), 'a-cote');
  assert.equal(conformite({ prevuKm: 10, faitKm: 13.1, coche: false, passe: false }), 'a-cote');
});

test('conformité : jour passé sans rien = manquée ; sinon à venir', () => {
  assert.equal(conformite({ prevuKm: 10, faitKm: null, coche: false, passe: true }), 'manquee');
  assert.equal(conformite({ prevuKm: 10, faitKm: null, coche: false, passe: false }), 'a-venir');
  assert.equal(conformite({ prevuKm: 0, faitKm: null, coche: false, passe: true }), 'a-venir');
});
