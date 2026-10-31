import test from 'node:test';
import assert from 'node:assert/strict';
import { listQuery, parseList, chainWays, lengthKm, toGpx, haversine, geomQuery } from '../src/routes.js';

test('Parcours : requête Overpass par sport, rayon borné, position arrondie côté appelant', () => {
  assert.match(listQuery(50.63, 5.57, 10, 'bike'), /route"~"\^\(bicycle\|mtb\)\$"\]\(around:10000,50\.63,5\.57\)/);
  assert.match(listQuery(50.63, 5.57, 500, 'hike'), /around:50000/);
  assert.match(listQuery(50.63, 5.57, 10, 'run'), /running\|fitness_trail\|hiking\|foot/);
  assert.equal(geomQuery('123abc'), '[out:json][timeout:25];relation(123);way(r);out geom;');
});

test('Parcours : liste triée par distance, les très longs itinéraires après', () => {
  const j = { elements: [
    { type: 'relation', id: 1, tags: { name: 'GR 5', route: 'hiking', network: 'iwn' }, bounds: { minlat: 45, minlon: 5, maxlat: 52, maxlon: 7 } },
    { type: 'relation', id: 2, tags: { name: 'Boucle du bois', route: 'hiking', distance: '8,5', roundtrip: 'yes' }, bounds: { minlat: 50.60, minlon: 5.55, maxlat: 50.62, maxlon: 5.58 } },
    { type: 'relation', id: 3, tags: { route: 'hiking', ref: 'L3' }, bounds: { minlat: 50.70, minlon: 5.60, maxlat: 50.71, maxlon: 5.62 } },
  ] };
  const l = parseList(j, 50.63, 5.57);
  assert.deepEqual(l.map((x) => x.id), [2, 3, 1]); assert.equal(l[0].km, 8.5); assert.equal(l[0].roundtrip, true); assert.equal(l[1].name, 'L3');
});

test('Parcours : chemins remis bout à bout, même à l’envers ; un trou ouvre un segment', () => {
  const g = (...pts) => ({ geometry: pts.map(([lat, lon]) => ({ lat, lon })) });
  const segs = chainWays([g([0, 0.001], [0, 0.002]), g([0, 0.003], [0, 0.002]), g([0, 0], [0, 0.001]), g([1, 1], [1, 1.001])]);
  assert.equal(segs.length, 2);
  assert.deepEqual(segs[0], [[0, 0], [0, 0.001], [0, 0.002], [0, 0.003]]);
  assert.ok(Math.abs(lengthKm([segs[0]]) - haversine([0, 0], [0, 0.003])) < 1e-9);
  const gpx = toGpx('Boucle <du> bois', segs, 2);
  assert.match(gpx, /<name>Boucle &lt;du&gt; bois<\/name>/); assert.equal((gpx.match(/<trkseg>/g) || []).length, 2); assert.match(gpx, /OpenStreetMap/);
});
