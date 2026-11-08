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

test('séance du jour faite : sorties du jour seulement, course et autres sports', async () => {
  const { faitLeJour } = await import('../src/core/seances.ts');
  const t0 = Date.UTC(2026, 10, 8), H = 3600e3;
  assert.equal(faitLeJour([{ date: t0 - H, km: 10, mov: 3000 }], [], t0), null);
  assert.deepEqual(faitLeJour([{ date: t0 + 8 * H, km: 14.1, mov: 84 * 60 }], undefined, t0), { km: 14.1, min: 84, course: true });
  assert.deepEqual(faitLeJour([], [{ date: t0 + 10 * H, km: 30, mov: 3600, sport: 'bike' }], t0), { km: 30, min: 60, course: false });
  assert.equal(faitLeJour([{ date: t0 + 25 * H, km: 5 }], [], t0), null);
});
