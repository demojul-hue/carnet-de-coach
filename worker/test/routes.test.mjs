import test from 'node:test';
import assert from 'node:assert/strict';
import { listQuery, parseList, chainWays, lengthKm, toGpx, haversine, geomQuery, geomsQuery, denivele, difficulte, echantillon } from '../src/routes.js';

test('Parcours : requête Overpass par sport, rayon borné, position arrondie côté appelant', () => {
  assert.match(listQuery(50.63, 5.57, 10, 'bike'), /bicycle\|mtb.*\(50\.54,5\.428,50\.72,5\.712\)/);
  assert.match(listQuery(50.63, 5.57, 500, 'hike'), /\(50\.18,4\.861,51\.08,6\.279\)/, 'rayon plafonné à 50 km');
  assert.doesNotMatch(listQuery(50.63, 5.57, 10, 'run'), /around/, 'recherche par rectangle, indexée');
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

test('Parcours : dénivelé avec seuil anti-bruit, difficulté par kilomètre-effort, échantillon régulier', () => {
  assert.deepEqual(denivele([100, 101, 99, 100, 110, 120, 118, 119, 105, 100]), { up: 20, down: 20 });
  assert.deepEqual(denivele([]), { up: null, down: null });
  assert.equal(difficulte(6, 100, 'hike').niveau, 0); assert.equal(difficulte(10, 600, 'run').niveau, 2); assert.equal(difficulte(30, 1200, 'hike').niveau, 3);
  assert.equal(difficulte(40, 900, 'bike').niveau, 2); assert.equal(difficulte(40, 900, 'bike').effort, 60); assert.equal(difficulte(40, 400, 'bike').niveau, 1);
  const seg = Array.from({ length: 1000 }, (_, i) => [50 + i * 1e-4, 5]); const e = echantillon([seg], 100);
  assert.equal(e.length, 100); assert.deepEqual(e[0], seg[0]); assert.deepEqual(e[99], seg[999]);
  assert.equal(geomsQuery(['12', 'x', 34]), '[out:json][timeout:25];relation(id:12,34);out geom;');
});
