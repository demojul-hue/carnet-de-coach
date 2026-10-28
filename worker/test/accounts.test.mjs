// Comptes : passkeys vérifiées pour de vrai (authentificateur logiciel), code de secours, amis, groupes entre amis.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeKV, jwt, mockFetch, json } from './helpers.mjs';
import { GARMIN_BASE } from '../src/garmin.js';
import { Authenticator } from './authenticator.mjs';
import worker from '../src/index.js';

const SRV = 'https://carnet-sync.example.workers.dev';
const env = () => ({ KV: fakeKV(), ALLOWED_ORIGIN: '' });
const call = async (e, path, { method = 'GET', token, body } = {}) => {
  const r = await worker.fetch(new Request(SRV + path, {
    method, headers: { Origin: SRV, ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined }), e);
  const text = await r.text(); let data; try { data = JSON.parse(text); } catch { data = text; }
  return { status: r.status, data };
};
const post = (e, path, body, token) => call(e, path, { method: 'POST', body: body || {}, token });

async function register(e, auth, username, token) {
  const o = await post(e, '/account/register/options', { username }, token);
  if (o.status !== 200) return o;
  return post(e, '/account/register/verify', { flow: o.data.flow, response: await auth.create(o.data.options) }, token);
}
async function login(e, auth, which = 0) {
  const o = await post(e, '/account/login/options');
  return post(e, '/account/login/verify', { flow: o.data.flow, response: await auth.get(o.data.options, which) });
}

test('Compte : création par passkey, connexion, nom unique, code de secours', async () => {
  const e = env(); const phone = new Authenticator(SRV);
  const r = await register(e, phone, 'Julien.R');
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.ok(r.data.token, 'session ouverte'); assert.match(r.data.recovery, /^[A-Z0-9-]{12,}$/, 'code de secours montré une fois');
  const me = (await call(e, '/me', { token: r.data.token })).data;
  assert.equal(me.account.username, 'Julien.R'); assert.equal(me.account.passkeys, 1); assert.equal(me.profile.name, 'Julien.R');

  assert.equal((await register(e, new Authenticator(SRV), 'julien.r')).status, 409, 'nom déjà pris, sans tenir compte des majuscules');
  assert.equal((await register(e, new Authenticator(SRV), 'x')).status, 400, 'nom trop court');

  const l = await login(e, phone);
  assert.equal(l.status, 200); assert.equal(l.data.username, 'Julien.R');
  assert.equal((await call(e, '/me', { token: l.data.token })).data.id, me.id, 'même compte');

  const stranger = new Authenticator(SRV); stranger.creds.push(...(await (async () => { const s = new Authenticator(SRV); const o = await post(env(), '/account/register/options', { username: 'ailleurs' }); await s.create(o.data.options); return s.creds; })()));
  assert.equal((await login(e, stranger)).status, 404, 'passkey créée sur un autre serveur');

  const other = new Authenticator('https://faux-site.example');
  other.creds = phone.creds.map((c) => ({ ...c }));
  const o = await post(e, '/account/login/options');
  const bad = await post(e, '/account/login/verify', { flow: o.data.flow, response: await other.get(o.data.options) });
  assert.equal(bad.status, 401, 'signature pour un autre site refusée');

  const rec = await post(e, '/account/recover', { code: r.data.recovery.toLowerCase() });
  assert.equal(rec.status, 200); assert.equal(rec.data.username, 'Julien.R'); assert.notEqual(rec.data.recovery, r.data.recovery, 'nouveau code');
  assert.equal((await post(e, '/account/recover', { code: r.data.recovery })).status, 404, 'l’ancien code ne marche plus');
});

test('Compte : ajouter un deuxième appareil, et créer le compte après avoir connecté sa montre', async () => {
  const e = env(); const phone = new Authenticator(SRV), laptop = new Authenticator(SRV);
  const r = await register(e, phone, 'sarah');
  const add = await register(e, laptop, 'ignoré', r.data.token);
  assert.equal(add.status, 200); assert.equal(add.data.username, 'sarah'); assert.equal(add.data.recovery, undefined); assert.equal(add.data.token, undefined);
  assert.equal((await call(e, '/me', { token: r.data.token })).data.account.passkeys, 2);
  assert.equal((await login(e, laptop)).data.username, 'sarah');

  // une session existante (montre connectée) devient un compte : même identifiant, données gardées
  const net = mockFetch([['POST', GARMIN_BASE + '/personalapitoken-service', () => new Response(jwt(Math.floor(Date.now() / 1000) + 86400))],
    ['GET', GARMIN_BASE + '/activitylist-service', () => json([])]]);
  const s = await post(e, '/garmin/connect', { key: 'cle-garmin-assez-longue' }); net.restore();
  assert.equal(s.status, 200, JSON.stringify(s.data)); const sess = s.data.token;
  {
    const id = (await call(e, '/me', { token: sess })).data.id;
    const a = await register(e, new Authenticator(SRV), 'montre', sess);
    assert.equal(a.status, 200); assert.ok(a.data.recovery); assert.equal(a.data.token, undefined, 'la session reste la même');
    assert.equal((await call(e, '/me', { token: sess })).data.id, id);
  }
});

test('Amis : recherche, demande, acceptation, refus, retrait', async () => {
  const e = env();
  const [a, b, c] = [await register(e, new Authenticator(SRV), 'julien'), await register(e, new Authenticator(SRV), 'sarah'), await register(e, new Authenticator(SRV), 'samuel')];
  const T = (x) => x.data.token; const id = async (x) => (await call(e, '/me', { token: T(x) })).data.id;
  const [ia, ib, ic] = [await id(a), await id(b), await id(c)];

  const found = (await call(e, '/users/search?q=sa', { token: T(a) })).data;
  assert.deepEqual(found.map((x) => x.name).sort(), ['samuel', 'sarah']); assert.equal(found[0].status, null);
  assert.ok(!('photo' in found[0]) || found[0].photo === null);

  assert.equal((await post(e, '/friends/request', { id: ib }, T(a))).data.status, 'demandé');
  assert.equal((await call(e, '/users/search?q=sarah', { token: T(a) })).data[0].status, 'demandé');
  assert.equal((await call(e, '/users/search?q=julien', { token: T(b) })).data[0].status, 'te demande');
  assert.equal((await call(e, '/friends', { token: T(b) })).data.incoming[0].name, 'julien');
  assert.equal((await post(e, '/friends/accept', { id: ia }, T(b))).data.status, 'ami');
  assert.deepEqual((await call(e, '/friends', { token: T(a) })).data.friends.map((x) => x.name), ['sarah']);
  assert.equal((await call(e, '/friends', { token: T(a) })).data.outgoing.length, 0);

  await post(e, '/friends/request', { id: ia }, T(c));
  await post(e, '/friends/decline', { id: ic }, T(a));
  assert.equal((await call(e, '/friends', { token: T(c) })).data.outgoing.length, 0, 'refus : la demande disparaît');
  await post(e, '/friends/request', { id: ia }, T(c)); await post(e, '/friends/request', { id: ic }, T(a));
  assert.equal((await call(e, '/friends', { token: T(c) })).data.friends.length, 1, 'demandes croisées : amis directement');

  await post(e, '/friends/remove', { id: ib }, T(a));
  assert.equal((await call(e, '/friends', { token: T(b) })).data.friends.length, 0, 'le retrait vaut des deux côtés');
  assert.equal((await post(e, '/friends/request', { id: 'inconnu' }, T(a))).status, 404);
  assert.equal((await call(e, '/friends')).status >= 400, true, 'sans session');
});

test('Groupes : on invite seulement ses amis, l’invité accepte ou refuse', async () => {
  const e = env();
  const [a, b, c] = [await register(e, new Authenticator(SRV), 'julien'), await register(e, new Authenticator(SRV), 'sarah'), await register(e, new Authenticator(SRV), 'samuel')];
  const T = (x) => x.data.token; const id = async (x) => (await call(e, '/me', { token: T(x) })).data.id;
  const [ib, ic] = [await id(b), await id(c)];
  await post(e, '/friends/request', { id: ib }, T(a)); await post(e, '/friends/accept', { id: await id(a) }, T(b));

  const g = (await post(e, '/teams', { name: 'Les copains' }, T(a))).data;
  assert.equal((await post(e, '/teams/' + g.id + '/invite', { ids: [ib, ic] }, T(a))).data.invited, 1, 'samuel n’est pas un ami : pas invité');
  const inv = (await call(e, '/me', { token: T(b) })).data.invites;
  assert.equal(inv.length, 1); assert.equal(inv[0].name, 'Les copains'); assert.equal(inv[0].from, 'julien');
  assert.equal((await call(e, '/teams/' + g.id, { token: T(b) })).status, 404, 'pas encore membre');
  assert.deepEqual((await call(e, '/teams/' + g.id, { token: T(a) })).data.invited.map((x) => x.name || x), ['sarah']);

  assert.equal((await post(e, '/teams/' + g.id + '/accept', {}, T(b))).status, 200);
  const meB = (await call(e, '/me', { token: T(b) })).data;
  assert.equal(meB.invites.length, 0); assert.deepEqual(meB.teams.map((t) => t.name), ['Les copains']);
  const bd = (await call(e, '/teams/' + g.id, { token: T(b) })).data;
  assert.equal(bd.members.length, 2); assert.ok(bd.order && 'km' in bd.order && 'days' in bd.order && 'longest' in bd.order, 'défis du mois');
  assert.equal((await post(e, '/teams/' + g.id + '/decline', {}, T(c))).status, 404, 'pas d’invitation');
});

const proofOf = async (code) => Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code))).toString('base64url');
test('Code de secours créé par le téléphone : le serveur ne voit que son empreinte, bilan de santé chiffré', async () => {
  const e = env(); const phone = new Authenticator(SRV);
  const o = await post(e, '/account/register/options', { username: 'lea' });
  const R1 = 'CODE-SECRET-UN-0001';
  const r = await post(e, '/account/register/verify', { flow: o.data.flow, response: await phone.create(o.data.options), recovery: await proofOf(R1) });
  assert.equal(r.status, 200); assert.equal(r.data.recovery, undefined, 'le serveur ne crée pas de code'); assert.equal(r.data.recoverySet, true);
  assert.ok(![...e.KV.m.keys(), ...e.KV.m.values()].some((x) => String(x).includes(R1)), 'le code lui-même n’est stocké nulle part');

  assert.equal((await call(e, '/me/health', { token: r.data.token })).status, 404);
  const blob = { v: 1, iv: 'aXY', ct: 'Y2hpZmZyw6k', wrap: { salt: 'c2Vs', iv: 'aXYy', ct: 'Y2zDqQ', it: 310000 } };
  assert.equal((await post(e, '/me/health', { v: 1, ct: 'en clair !' }, r.data.token)).status, 400, 'seul un bloc chiffré est accepté');
  assert.equal((await post(e, '/me/health', blob, r.data.token)).status, 200);
  assert.equal((await call(e, '/me/health', { token: r.data.token })).data.ct, blob.ct);

  // téléphone perdu : preuve du code, et empreinte du code suivant
  const R2 = 'CODE-SECRET-DEUX-002';
  const rec = await post(e, '/account/recover', { proof: await proofOf(R1), next: await proofOf(R2) });
  assert.equal(rec.status, 200); assert.equal(rec.data.username, 'lea'); assert.equal(rec.data.rotated, true); assert.equal(rec.data.recovery, undefined);
  assert.equal((await call(e, '/me/health', { token: rec.data.token })).data.ct, blob.ct, 'bilan retrouvé sur le nouveau téléphone');
  assert.equal((await post(e, '/account/recover', { proof: await proofOf(R1) })).status, 404, 'l’ancien code ne marche plus');
  // compte d'avant : passage à un code créé par le téléphone
  const old = await register(e, new Authenticator(SRV), 'ancien');
  assert.ok(old.data.recovery, 'ancien format : code créé par le serveur');
  assert.equal((await post(e, '/account/recovery', { proof: await proofOf('NOUVEAU-CODE-0003') }, old.data.token)).status, 200);
  assert.equal((await post(e, '/account/recover', { code: old.data.recovery })).status, 404);
  assert.equal((await post(e, '/account/recover', { proof: await proofOf('NOUVEAU-CODE-0003') })).status, 200);
  // sans compte : pas de bilan sur le serveur
  const s = await post(e, '/garmin/connect', { key: 'x' }); void s;
});
