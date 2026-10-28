import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeKV, jwt, mockFetch, json } from './helpers.mjs';
import worker from '../src/index.js';
import { GARMIN_BASE } from '../src/garmin.js';

const SRV = 'https://carnet-sync.example.workers.dev';
const G = 'https://mcp.coros.com';
const env = () => ({ KV: fakeKV() });
const call = (e, path, { method = 'GET', token, body } = {}) => worker.fetch(new Request(SRV + path, {
  method, redirect: 'manual', headers: { Origin: SRV, ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
  body: body ? JSON.stringify(body) : undefined }), e);
const routes = () => [
  ['GET', G + '/.well-known/openid-configuration', () => json({ issuer: G })],
  ['POST', G + '/connect/register', () => json({ client_id: 'cid' }, 201)],
  ['POST', G + '/oauth2/token', () => json({ access_token: 'at', refresh_token: 'rt', expires_in: 3600 })],
  ['POST', GARMIN_BASE + '/personalapitoken-service', (req) => req.headers.get('Authorization') === 'ApiKey cle-garmin-valide-123456'
    ? new Response(jwt(Math.floor(Date.now() / 1000) + 86400)) : new Response('', { status: 401 })],
];

/** Parcours complet de l'appli : lien → page COROS → retour → récupération du jeton. */
async function connectCoros(e, token) {
  const { link } = await (await call(e, '/session/link', { method: 'POST', token })).json();
  assert.deepEqual(await (await call(e, '/session/claim', { method: 'POST', body: { link } })).json(), { status: 'pending' });
  const r1 = await call(e, '/coros/login?link=' + link); assert.equal(r1.status, 302);
  const auth = new URL(r1.headers.get('Location')); assert.equal(auth.origin + auth.pathname, G + '/oauth2/authorize');
  const r2 = await call(e, `/coros/callback?code=c0de&state=${auth.searchParams.get('state')}`);
  const html = await r2.text(); assert.match(html, /COROS est connecté/); assert.match(html, /Retour à l’appli/);
  const c = await (await call(e, '/session/claim', { method: 'POST', body: { link } })).json();
  assert.equal(c.status, 'ok'); assert.ok(c.token.length >= 30);
  assert.deepEqual(await (await call(e, '/session/claim', { method: 'POST', body: { link } })).json(), { status: 'expired' }, 'jeton remis une seule fois');
  assert.match(await (await call(e, '/coros/login?link=' + link)).text(), /expiré/, 'lien inutilisable ensuite');
  return c.token;
}

test('Session : connexion COROS sans code, jeton remis à l’appli, données rangées par personne', async () => {
  const e = env(); const f = mockFetch(routes());
  try {
    const hello = await (await call(e, '/hello')).json(); assert.equal(hello.app, 'carnet-sync'); assert.equal(hello.accounts, true);
    assert.equal((await call(e, '/status')).status, 401);
    const tok = await connectCoros(e);
    const s = await (await call(e, '/status', { token: tok })).json();
    assert.equal(s.account, 'user'); assert.equal(s.coros.connected, true); assert.equal(s.garmin.configured, false); assert.equal(s.garmin.canConnect, true);
    const keys = [...e.KV.m.keys()];
    assert.ok(keys.some((k) => /^u:[\w-]+:coros_tokens$/.test(k)), 'jetons COROS dans l’espace de la personne');
    assert.ok(!keys.includes('coros_tokens'), 'rien à la racine');
    assert.ok(keys.some((k) => k.startsWith('sess:')) && !keys.some((k) => k.includes(tok)), 'seule l’empreinte du jeton est stockée');
  } finally { f.restore(); }
});

test('Session : deux personnes ne voient jamais les données de l’autre', async () => {
  const e = env(); const f = mockFetch(routes());
  try {
    const a = await connectCoros(e);
    const g = await (await call(e, '/garmin/connect', { method: 'POST', body: { key: 'cle-garmin-valide-123456' } })).json();
    assert.equal(g.ok, true); assert.ok(g.token, 'clé Garmin sans session : un compte est créé');
    const sb = await (await call(e, '/status', { token: g.token })).json();
    assert.equal(sb.garmin.configured, true); assert.equal(sb.coros.connected, false, 'B n’a pas la COROS de A');
    const sa = await (await call(e, '/status', { token: a })).json();
    assert.equal(sa.garmin.configured, false, 'A n’a pas la clé Garmin de B');
  } finally { f.restore(); }
});

test('Session : ajouter Garmin puis COROS au même compte, puis se déconnecter', async () => {
  const e = env(); const f = mockFetch(routes());
  try {
    const { token } = await (await call(e, '/garmin/connect', { method: 'POST', body: { key: 'cle-garmin-valide-123456' } })).json();
    const same = await connectCoros(e, token);
    const s = await (await call(e, '/status', { token: same })).json();
    assert.deepEqual([s.garmin.configured, s.coros.connected], [true, true], 'le lien créé avec une session rattache COROS au même compte');
    assert.equal((await (await call(e, '/garmin/connect', { method: 'POST', token, body: { key: 'cle-garmin-valide-123456' } })).json()).token, undefined, 'pas de nouveau compte');
    await call(e, '/logout', { method: 'POST', token });
    assert.equal((await call(e, '/status', { token })).status, 401);
    assert.equal((await call(e, '/status', { token: same })).status, 200, 'l’autre appareil reste connecté');
  } finally { f.restore(); }
});

test('Session : clé Garmin refusée ou mal copiée, jeton inconnu, lien invalide', async () => {
  const e = env(); const f = mockFetch(routes());
  try {
    let r = await call(e, '/garmin/connect', { method: 'POST', body: { key: 'cle garmin avec espaces' } }); assert.equal(r.status, 400);
    r = await call(e, '/garmin/connect', { method: 'POST', body: { key: 'cle-garmin-refusee-0000000' } }); assert.ok(r.status >= 400); assert.match(await r.text(), /clé/i);
    assert.ok(![...e.KV.m.keys()].some((k) => k.startsWith('sess:')), 'aucun compte créé avec une clé refusée');
    assert.equal((await call(e, '/status', { token: 'x'.repeat(43) })).status, 401);
    assert.match(await (await call(e, '/coros/login?link=../../etc')).text(), /expiré/);
    assert.equal((await call(e, '/session/link', { method: 'POST' }, )).status, 200);
    r = await worker.fetch(new Request(SRV + '/session/link', { method: 'POST', headers: { Origin: 'https://pirate.example' } }), e); assert.equal(r.status, 403);
  } finally { f.restore(); }
});
