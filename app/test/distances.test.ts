import test from 'node:test';
import assert from 'node:assert/strict';
import { distanceLibre, paramsProches, libelleDistance } from '../src/core/distances.ts';

test('distances libres : saisie, paramètres de la distance proche, libellé', () => {
  assert.equal(distanceLibre('15'), 15000); assert.equal(distanceLibre('12,5'), 12500); assert.equal(distanceLibre(20), 20000);
  assert.equal(distanceLibre('0.5'), null); assert.equal(distanceLibre('abc'), null); assert.equal(distanceLibre(300), null);
  const RP = { 5000: { taper: 1, spec: 5, rec: 1, peak: 1.1 }, 10000: { taper: 1, spec: 6, rec: 1, peak: 1.15 }, 21097.5: { taper: 2, spec: 6, rec: 1, peak: 1.2 }, 42195: { taper: 2, spec: 8, rec: 2, peak: 1.3 } };
  assert.equal(paramsProches(15000, RP), RP[21097.5]); // log(15/10)=0,405 > log(21,1/15)=0,341
  assert.equal(paramsProches(12000, RP), RP[10000]);
  assert.equal(paramsProches(20000, RP), RP[21097.5]);
  assert.equal(paramsProches(30000, RP), RP[42195]);
  assert.equal(libelleDistance(15000), '15 km'); assert.equal(libelleDistance(12500), '12,5 km');
});
