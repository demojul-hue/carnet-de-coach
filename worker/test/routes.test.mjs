import test from 'node:test';
import assert from 'node:assert/strict';
import { bbox, toMerc, fromMerc, fromWmtList, routesNear, routeDetails, chainWays, lengthKm, toGpx, haversine, denivele, difficulte, echantillon, loopRoute, toRoute } from '../src/routes.js';

test('Parcours : rectangle de recherche, Web Mercator aller-retour', () => {
  assert.deepEqual(bbox(50.63, 5.57, 10), [50.54, 5.428, 50.72, 5.712]);
  const [x, y] = toMerc(50.63, 5.57); assert.equal(Math.round(x), 620050); const [la, lo] = fromMerc(x, y); assert.ok(Math.abs(la - 50.63) < 1e-9 && Math.abs(lo - 5.57) < 1e-9);
});

test('Parcours : liste Waymarked, locaux d’abord, européens après', () => {
  const l = fromWmtList({ results: [{ type: 'relation', id: 1, name: 'E2', group: 'INT' }, { type: 'relation', id: 2, name: 'Boucle du bois', group: 'LOC' }, { type: 'relation', id: 3, ref: 'L3', group: 'REG' }] }, 'hiking');
  assert.deepEqual(l.sort((a, b) => a.rank - b.rank).map((x) => x.id), [2, 3, 1]); assert.equal(l[1].name, 'L3'); assert.equal(l[0].network, 'lwn');
});

test('Parcours : recherche et détails en appelant Waymarked et Open-Meteo (simulés)', async () => {
  const calls = []; const real = globalThis.fetch;
  const m = (x, y) => toMerc(x, y);
  globalThis.fetch = async (u) => { u = String(u); calls.push(u);
    if (u.includes('/list/by_area')) return new Response(JSON.stringify({ results: [{ type: 'relation', id: 11, name: 'Boucle', group: 'LOC' }] }));
    if (u.includes('/details/relation/11')) return new Response(JSON.stringify({ name: 'Boucle', bbox: [...m(50.60, 5.56), ...m(50.62, 5.58)], route: { length: 2500, main: [{ ways: [{ geometry: { type: 'LineString', coordinates: [m(50.60, 5.56), m(50.61, 5.57)].map(([a, b]) => [a, b]) } }, { geometry: { type: 'LineString', coordinates: [m(50.60, 5.56), m(50.61, 5.57)].map(([a, b]) => [a, b]).reverse().map((p, i) => i ? p : p) } }] }] } }));
    if (u.includes('elevation')) { const n = new URL(u).searchParams.get('latitude').split(',').length; return new Response(JSON.stringify({ elevation: Array.from({ length: n }, (_, i) => 100 + 10 * i) })); }
    return new Response('?', { status: 404 }); };
  try {
    const env = { WMT_BASE: 'http://wmt' };
    const l = await routesNear(env, 50.631, 5.574, 10, 'bike');
    assert.equal(l.length, 1); assert.ok(calls.some((u) => u.startsWith('http://wmt/cycling/api/v1/list/by_area?bbox=')) && calls.some((u) => u.startsWith('http://wmt/mtb/')), 'vélo : route et VTT');
    const d = await routeDetails(env, ['11', 'x'], 'hike', [50.63, 5.57]);
    assert.equal(d.length, 1); assert.equal(d[0].km, 2.5, 'longueur officielle Waymarked'); assert.ok(d[0].dplus > 0); assert.ok(d[0].from < 3); assert.equal(d[0].diff.niveau, 0);
  } finally { globalThis.fetch = real; }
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
});

test('Boucle sur mesure : BRouter appelé avec un triangle, longueur corrigée au second calcul', async () => {
  const calls = []; const real = globalThis.fetch;
  globalThis.fetch = async (u) => {
    u = String(u); calls.push(u);
    const n = calls.length; const km = n === 1 ? 14 : 10.3; // le premier calcul est trop long
    return new Response(JSON.stringify({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: { 'track-length': String(km * 1000), 'filtered ascend': '120' }, geometry: { type: 'LineString', coordinates: [[85.32, 27.71, 1400], [85.33, 27.72, 1450], [85.32, 27.71, 1400]] } }] }), { status: 200 });
  };
  try {
    const r = await loopRoute({ BROUTER_URL: 'http://b/brouter' }, 27.71, 85.32, 10, 'run', 90);
    assert.equal(calls.length, 2); assert.match(calls[0], /profile=hiking-mountain/); assert.match(calls[0], /lonlats=85\.32000,27\.71000\|/);
    assert.equal(r.km, 10.3); assert.equal(r.dplus, 120); assert.deepEqual(r.pts[1], [27.72, 85.33, 1450]); assert.equal(r.boucle, true); assert.equal(r.diff.niveau, 1);
    await assert.rejects(loopRoute({}, 99, 0, 10, 'run', 0), /Position invalide/);
  } finally { globalThis.fetch = real; }
});

test('Itinéraire d’un point à un autre : deux points pour BRouter, trop loin refusé', async () => {
  const calls = []; const real = globalThis.fetch;
  globalThis.fetch = async (u) => { calls.push(String(u)); return new Response(JSON.stringify({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: { 'track-length': '3200', 'filtered ascend': '40' }, geometry: { type: 'LineString', coordinates: [[5.57, 50.58, 200], [5.59, 50.59, 240]] } }] }), { status: 200 }); };
  try {
    const r = await toRoute({ BROUTER_URL: 'http://b/brouter' }, 50.58, 5.57, 50.59, 5.59, 'run');
    assert.equal(calls.length, 1); assert.match(calls[0], /lonlats=5\.57000,50\.58000\|5\.59000,50\.59000&/); assert.equal(r.km, 3.2); assert.equal(r.dplus, 40);
    await assert.rejects(toRoute({}, 50, 5, 52, 5, 'run'), /Trop loin/);
  } finally { globalThis.fetch = real; }
});
