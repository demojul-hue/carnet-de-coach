import test from 'node:test';
import assert from 'node:assert/strict';
import { zonesFc, enduranceSeuil } from '../src/core/zonesfc.ts';
import { vdotOf, pacesOf, mmss } from '../src/core/engine.ts';

test('Zones FC : Karvonen avec la FC de repos (profil de Julien : 193 / 55)', () => {
  const z = zonesFc(193, 55);
  assert.equal(z.methode, 'karvonen');
  assert.deepEqual(z.bornes, [138, 152, 165, 179]);
});
test('Zones FC : sans FC de repos (ou valeur absurde), % de FC max de Seiler', () => {
  assert.deepEqual(zonesFc(193, null), { bornes: [139, 158, 168, 178], methode: 'fcmax' });
  assert.equal(zonesFc(193, 150).methode, 'fcmax');
});
test('Allures d’endurance : 70 à 80 % de la vitesse au seuil (semi en 1:14 → 4:22 à 4:59/km ; avant 65–75 %, revue coach des 500 plans)', () => {
  const P = pacesOf(vdotOf(21097.5, 4440));
  assert.equal(mmss(P.T), '3:29');
  const [f, l] = enduranceSeuil(P.T);
  assert.deepEqual([mmss(f), mmss(l)], ['4:22', '4:59']);
  assert.deepEqual(P.E.map(mmss), ['4:22', '4:59']);
});
