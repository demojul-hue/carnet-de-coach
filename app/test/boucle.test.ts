import test from 'node:test';
import assert from 'node:assert/strict';
import { pointsBoucle, distanceKm, capDe, dureeEstimee, fDuree, gpxDe } from '../src/core/boucle.ts';

test('Boucle : triangle dont le périmètre vaut la distance ÷ 1,3', () => {
  const p = pointsBoucle(27.71, 85.32, 13, 0);
  assert.equal(p.length, 4); assert.deepEqual(p[0], p[3]);
  const per = distanceKm(p[0], p[1]) + distanceKm(p[1], p[2]) + distanceKm(p[2], p[3]);
  assert.ok(Math.abs(per - 10) < 0.05, `périmètre ${per}`);
  assert.ok(p[1][0] > 27.71, 'cap 0 : vers le nord');
  assert.notEqual(capDe(1), capDe(2));
});

test('Boucle : durée estimée et GPX', () => {
  assert.equal(dureeEstimee(10, 100, 'run', 360), 70);
  assert.equal(dureeEstimee(9, 600, 'hike'), 180);
  assert.equal(dureeEstimee(40, 450, 'bike'), 165);
  assert.equal(fDuree(76), '1 h 16'); assert.equal(fDuree(45), '45 min');
  const g = gpxDe('Boucle <test>', [[27.7, 85.3, 1400], [27.71, 85.31]]);
  assert.match(g, /<trkpt lat="27.700000" lon="85.300000"><ele>1400<\/ele>/); assert.match(g, /Boucle &lt;test&gt;/);
});
