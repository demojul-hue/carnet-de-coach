import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeKV } from './helpers.mjs';
import worker from '../src/index.js';

const ORIGIN = 'https://carnet-sync.example.workers.dev';
const env = () => ({ ADMIN_CODE: 'code-admin-tres-long', KV: fakeKV() });
const post = (path, b, ip = '1.2.3.4') => new Request(ORIGIN + path, { method: 'POST', headers: { Origin: ORIGIN, 'Content-Type': 'application/json', 'CF-Connecting-IP': ip }, body: JSON.stringify(b) });

test('Feedback : envoi sans compte, lecture par l’administrateur seulement', async () => {
  const E = env();
  let r = await worker.fetch(post('/feedback', { type: 'bug', msg: 'Le bouton Déplacer ne marche pas', ecran: 'plan', version: 'abc123', appareil: 'iPhone · 390×844', lang: 'fr' }), E);
  assert.equal(r.status, 200);
  r = await worker.fetch(post('/feedback/admin', { code: 'mauvais-code-long' }), E);
  assert.equal(r.status, 403);
  r = await worker.fetch(post('/feedback/admin', { code: 'code-admin-tres-long' }), E);
  const j = await r.json();
  assert.equal(j.items.length, 1); assert.equal(j.nouveaux, 1);
  assert.equal(j.items[0].ecran, 'plan'); assert.equal(j.items[0].type, 'bug');
  assert.ok(!JSON.stringify(j).includes('1.2.3.4'), 'adresse IP jamais gardée');
  r = await worker.fetch(post('/feedback/admin', { code: 'code-admin-tres-long', action: 'statut', id: j.items[0].id, statut: 'corrige' }), E);
  assert.equal((await r.json()).nouveaux, 0);
  r = await worker.fetch(post('/feedback/admin', { code: 'code-admin-tres-long', action: 'effacer', id: j.items[0].id }), E);
  assert.equal((await r.json()).items.length, 0);
});

test('Feedback : message vide refusé, 10 retours par jour au plus', async () => {
  const E = env();
  assert.equal((await worker.fetch(post('/feedback', { msg: ' ' }), E)).status, 400);
  for (let i = 0; i < 10; i++) assert.equal((await worker.fetch(post('/feedback', { msg: 'retour ' + i }, '9.9.9.9'), E)).status, 200);
  assert.equal((await worker.fetch(post('/feedback', { msg: 'un de trop' }, '9.9.9.9'), E)).status, 429);
});

test('Feedback : l’auteur relit le statut de ses retours avec sa clé, personne d’autre', async () => {
  const E = env();
  const a = await (await worker.fetch(post('/feedback', { type: 'bug', msg: 'Le plan ne se met pas à jour' }), E)).json();
  assert.ok(a.id && a.cle && a.cle.length >= 18);
  let j = await (await worker.fetch(post('/feedback/admin', { code: 'code-admin-tres-long' }), E)).json();
  assert.ok(!('cle' in j.items[0]), 'la clé n’est pas montrée à l’administrateur');
  await worker.fetch(post('/feedback/admin', { code: 'code-admin-tres-long', action: 'statut', id: a.id, statut: 'corrige' }), E);
  j = await (await worker.fetch(post('/feedback/mes', { ids: [{ id: a.id, cle: a.cle }] }), E)).json();
  assert.equal(j.items[0].statut, 'corrige'); assert.ok(j.items[0].maj);
  assert.ok(!('msg' in j.items[0]));
  j = await (await worker.fetch(post('/feedback/mes', { ids: [{ id: a.id, cle: 'pas-la-bonne-cle-xx' }] }), E)).json();
  assert.equal(j.items[0].statut, 'efface');
  await worker.fetch(post('/feedback/admin', { code: 'code-admin-tres-long', action: 'effacer', id: a.id }), E);
  j = await (await worker.fetch(post('/feedback/mes', { ids: [{ id: a.id, cle: a.cle }] }), E)).json();
  assert.equal(j.items[0].statut, 'efface');
});

test('Version en test : le code administrateur est vérifié par le serveur, sans donner les retours', async () => {
  const E = env();
  let r = await worker.fetch(post('/feedback/admin', { code: 'mauvais-code-long', action: 'verifier' }), E);
  assert.equal(r.status, 403);
  r = await worker.fetch(post('/feedback/admin', { code: 'code-admin-tres-long', action: 'verifier' }), E);
  assert.deepEqual(await r.json(), { ok: true });
});
