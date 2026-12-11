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
test('Allures d’endurance : E de Daniels, 59 à 74 % de la VO2max (semi en 1:14 → 4:01 à 4:49/km ; demande de judo, 9 déc. 2026)', () => {
  const P = pacesOf(vdotOf(21097.5, 4440));
  assert.equal(mmss(P.T), '3:29');
  const [f, l] = enduranceSeuil(P.T); // l'ancienne règle (65–75 % du seuil) reste dans zonesfc.ts pour mémoire
  assert.deepEqual([mmss(f), mmss(l)], ['4:39', '5:22']);
  assert.deepEqual(P.E.map(mmss), [mmss(P.E[0]), mmss(P.E[1])]);
  assert.ok(P.E[0] < f && P.E[1] < l);
});
