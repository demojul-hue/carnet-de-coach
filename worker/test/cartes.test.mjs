import test from 'node:test';
import assert from 'node:assert/strict';
import { source, planete, relief, _oublie } from '../src/cartes.js';
import worker from '../src/index.js';
import { fakeKV } from './helpers.mjs';

const avec = async (fn, routes) => { const real = globalThis.fetch; const calls = []; globalThis.fetch = async (u, o = {}) => { calls.push({ u: String(u), o }); return routes(String(u), o); }; try { return await fn(calls); } finally { globalThis.fetch = real; } };

test('Carte du monde : dernière version trouvée en sondant les jours précédents, gardée 6 h', async () => {
  _oublie(); const now = Date.parse('2026-11-04T10:00:00Z');
  await avec(async (calls) => {
    assert.deepEqual(await source({}, now), { build: '20261103' });
    assert.equal(calls.length, 2); assert.equal(calls[0].o.method, 'HEAD'); assert.match(calls[0].u, /20261104\.pmtiles$/);
    await source({}, now + 3600e3); assert.equal(calls.length, 2);
  }, (u) => new Response(null, { status: /20261103/.test(u) ? 200 : 404 }));
  _oublie(); await avec(async () => assert.deepEqual(await source({}, now), { build: 'v4' }), () => new Response(null, { status: 404 }));
  assert.deepEqual(await source({ PLANET_URL: 'http://m/{build}.pmtiles' }), { build: 'essai' });
});

test('Relais des plages d’octets : Range obligatoire et bornée, version disparue = 410', async () => {
  await avec(async (calls) => {
    const r = await planete({}, '20261103', 'bytes=0-16383');
    assert.equal(r.status, 206); assert.equal(r.headers['Content-Range'], 'bytes 0-16383/999'); assert.equal(calls[0].o.headers.Range, 'bytes=0-16383');
  }, () => new Response('x', { status: 206, headers: { 'Content-Range': 'bytes 0-16383/999' } }));
  await assert.rejects(planete({}, '20261103', null), (e) => e.status === 416);
  await assert.rejects(planete({}, '20261103', 'bytes=0-99999999'), (e) => e.status === 416);
  await assert.rejects(planete({}, '../etc', 'bytes=0-1'), (e) => e.status === 400);
  await avec(() => assert.rejects(planete({}, '20261001', 'bytes=0-9'), (e) => e.status === 410), () => new Response('', { status: 404 }));
});

test('Relief : tuiles Terrarium relayées, coordonnées vérifiées ; routes du serveur', async () => {
  await avec(async (calls) => { const r = await relief({}, 12, 3000, 1700); assert.equal(r.headers['Content-Type'], 'image/png'); assert.match(calls[0].u, /terrarium\/12\/3000\/1700\.png$/); }, () => new Response('png'));
  await assert.rejects(relief({}, 15, 0, 0), (e) => e.status === 400); await assert.rejects(relief({}, 2, 9, 0), (e) => e.status === 400);
  const env = { KV: fakeKV(), PLANET_URL: 'http://m/{build}.pmtiles' };
  await avec(async () => {
    let r = await worker.fetch(new Request('https://x.dev/cartes/source'), env); assert.deepEqual(await r.json(), { build: 'essai' });
    r = await worker.fetch(new Request('https://x.dev/cartes/planete/essai', { headers: { Range: 'bytes=0-3' } }), env); assert.equal(r.status, 206); assert.equal(await r.text(), 'abcd');
  }, () => new Response('abcd', { status: 206, headers: { 'Content-Range': 'bytes 0-3/10' } }));
});
