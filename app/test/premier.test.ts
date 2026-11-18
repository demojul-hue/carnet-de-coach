import test from 'node:test';
import assert from 'node:assert/strict';
import { niveauDeclare, semaines, phraseSemaines, estimation, objectif, TEMPS_DEFAUT } from '../src/core/premier.ts';

test('premier lancement : niveau déclaré, semaines, estimation', () => {
  const v = niveauDeclare(10000, 2790)!; assert.ok(v > 42 && v < 46, String(v)); // 46:30 au 10 km ≈ VDOT 44
  assert.equal(niveauDeclare(10000, 1000), null); // 1:40/km : impossible
  assert.equal(niveauDeclare(5000, 4000), null); // 13:20/km : marche
  const today = Date.UTC(2026, 10, 18);
  assert.equal(semaines('2027-03-14', today), 16);
  assert.equal(semaines('2020-01-01', today), 0);
  assert.match(phraseSemaines(16, 21097.5), /bien/);
  assert.match(phraseSemaines(5, 42195), /court/);
  const e = estimation(45, 21097.5); assert.ok(e.temps > 5800 && e.temps < 6300, String(e.temps)); assert.ok(e.seuil > 250 && e.seuil < 290, String(e.seuil));
  assert.deepEqual(objectif('2027-03-14', 21097.5), { date: '2027-03-14', dist: 21097.5, name: '', target: '', prio: 'A' });
  for (const t of Object.values(TEMPS_DEFAUT)) assert.ok(t > 0);
});
