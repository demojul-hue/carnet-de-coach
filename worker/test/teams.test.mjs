import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeKV, jwt, mockFetch, json } from './helpers.mjs';
import worker from '../src/index.js';
import { GARMIN_BASE } from '../src/garmin.js';
import * as T from '../src/teams.js';

const DAY = 86400e3;
const SRV = 'https://carnet-sync.example.workers.dev';
const call = (e, path, { method = 'GET', token, body } = {}) => worker.fetch(new Request(SRV + path, {
  method, headers: { Origin: SRV, ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
  body: body ? JSON.stringify(body) : undefined }), e);
const eff = (daysAgo, v, now = Date.now()) => ({ id: 'x' + daysAgo + '-' + v, t: now - daysAgo * DAY, v, d: 10000 });

test('Score : VDOT de Daniels et Gilbert, filtres de fiabilité', () => {
  assert.ok(Math.abs(T.vdot(5000, 19 * 60 + 57) - 50) < 0.6, '5 km en 19:57 ≈ VDOT 50 (tables de Daniels)');
  assert.ok(Math.abs(T.vdot(42195, 3 * 3600 + 10 * 60 + 49) - 50) < 0.8, 'marathon en 3:10:49 ≈ VDOT 50');
  const base = { start_date: new Date().toISOString(), distance: 10000, moving_time: 2700, type: 'Run' };
  const e = T.effortsFrom([
    { ...base, id: 'ok' }, { ...base, id: 'court', distance: 2000, moving_time: 480 }, { ...base, id: 'trail', sport: 'trail_running' },
    { ...base, id: 'tapis', sport: 'treadmill' }, { ...base, id: 'gps', moving_time: 1000 }, { ...base, id: 'marche', moving_time: 7200 }]);
  assert.deepEqual(e.map((x) => x.id), ['ok']);
});

test('Score : progression brute en %, 3 premiers mois contre 3 derniers, 2 sorties minimum par fenêtre', () => {
  const now = Date.UTC(2026, 9, 28);
  const list = [eff(350, 40, now), eff(340, 42, now), eff(330, 30, now), eff(60, 44, now), eff(20, 46, now), eff(10, 41, now)];
  const r = T.progression(list, now - 365 * DAY, now);
  assert.equal(r.start, 41); assert.equal(r.end, 45); assert.equal(r.pct, +((4 / 41) * 100).toFixed(2)); assert.equal(r.eligible, true);
  const one = T.progression([eff(350, 40, now), eff(20, 46, now), eff(10, 45, now)], now - 365 * DAY, now);
  assert.equal(one.eligible, false); assert.equal(one.pct, null); assert.equal(one.nStart, 1);
  const s = T.scoresFor(list, now);
  assert.ok(s.rolling.eligible);
  assert.ok(s.seasons[2026] && !s.seasons[2026].final, 'saison en cours');
  assert.ok(s.seasons[2025] && s.seasons[2025].final, 'saison précédente terminée');
});

test('Score : une sortie vue par COROS et par Garmin ne compte qu’une fois', () => {
  const now = Date.now(); const a = { id: 'coros:1', t: now - DAY, v: 45, d: 10000 }; const b = { id: 'garmin:9', t: now - DAY + 60e3, v: 45.2, d: 10050 };
  assert.equal(T.mergeEfforts([a], [b], now).length, 1);
  assert.equal(T.mergeEfforts([], [a, { ...a, id: 'coros:2', t: now - 2 * DAY }], now).length, 2);
});

/** Faux Garmin : une clé = un coureur ; ses sorties s'accélèrent de « gain » % sur 15 mois. */
function garminRunners(gains) {
  return [
    ['POST', GARMIN_BASE + '/personalapitoken-service', (req) => { const k = req.headers.get('Authorization').replace('ApiKey ', ''); return k in gains ? new Response(jwt(Math.floor(Date.now() / 1000) + 86400) + '.' + k) : new Response('', { status: 401 }); }],
    ['GET', GARMIN_BASE + '/activitylist-service/activities/search/activities', (req, url) => {
      const key = req.headers.get('Authorization').split('.').pop(); const g = gains[key];
      if (+url.searchParams.get('start') > 0) return json([]);
      const a = Date.parse(url.searchParams.get('startDate')), b = Date.parse(url.searchParams.get('endDate')); const list = [];
      for (let d = 455; d >= 1; d -= 4) {
        const t = Date.now() - d * DAY; if (t < a || t > b + DAY) continue;
        const pace = 300 / (1 + g / 100 * (1 - d / 455)); // plus rapide au fil du temps
        list.push({ activityId: key + d, activityType: { typeKey: 'running' }, startTimeGMT: new Date(t).toISOString().slice(0, 19).replace('T', ' '), distance: 10000, movingDuration: pace * 10, averageHR: 150 });
      }
      return json(list);
    }],
  ];
}
// compte de test : session par la clé Garmin, puis compte créé directement (les passkeys sont testées dans accounts.test.mjs)
let nUser = 0;
const signup = async (e, key, name) => {
  const token = (await (await call(e, '/garmin/connect', { method: 'POST', body: { key } })).json()).token;
  const id = (await (await call(e, '/me', { token })).json()).id; const username = name || 'coureur' + (++nUser);
  await e.KV.put('acct:' + id, JSON.stringify({ username, created: Date.now() })); await e.KV.put('uname:' + username.toLowerCase(), JSON.stringify(id));
  await e.KV.put('prof:' + id, JSON.stringify({ name: username, photo: null }));
  return token;
};

test('Équipes : profil, création, invitation par code, classement calculé par le serveur', async () => {
  const e = { KV: fakeKV() }; const f = mockFetch(garminRunners({ 'cle-coureur-a-123456': 10, 'cle-coureur-b-123456': 4, 'cle-coureur-c-123456': 0 }));
  try {
    const [a, b, c] = [await signup(e, 'cle-coureur-a-123456', 'Julien'), await signup(e, 'cle-coureur-b-123456', 'Sarah'), await signup(e, 'cle-coureur-c-123456', 'Coureur')];
    const photo = 'data:image/jpeg;base64,' + Buffer.from('jpeg').toString('base64');
    await call(e, '/me/profile', { method: 'POST', token: a, body: { photo } });
    const team = await (await call(e, '/teams', { method: 'POST', token: a, body: { name: 'Les Liégeois' } })).json();
    assert.equal((await call(e, '/teams/' + team.id, { token: b })).status, 404, 'non-membre : rien à voir');
    const pv = await (await call(e, '/teams/preview?code=' + team.id, { token: b })).json(); assert.equal(pv.name, 'Les Liégeois'); assert.equal(pv.member, false);
    await call(e, '/teams/join', { method: 'POST', token: b, body: { code: team.id } });
    await call(e, '/teams/join', { method: 'POST', token: c, body: { code: team.id } });
    assert.equal((await call(e, '/teams/join', { method: 'POST', token: c, body: { code: 'inconnu-123' } })).status, 404);
    for (const t of [a, b, c]) await call(e, '/me/score/refresh', { method: 'POST', token: t });
    const bd = await (await call(e, '/teams/' + team.id, { token: b })).json();
    assert.equal(bd.members.length, 3);
    const byId = Object.fromEntries(bd.members.map((m) => [m.id, m]));
    const names = bd.order.rolling.map((id) => byId[id].name);
    assert.deepEqual(names, ['Julien', 'Sarah', 'Coureur'], 'classé par progression : 10 % > 4 % > 0 %');
    const ju = byId[bd.order.rolling[0]];
    assert.ok(ju.rolling.pct > 6 && ju.rolling.pct < 11, 'progression de Julien : ' + ju.rolling.pct);
    assert.equal(ju.photo, photo); assert.equal(byId[bd.order.rolling[1]].me, true, 'Sarah se voit comme « moi »');
    assert.ok(!JSON.stringify(bd).includes('cle-coureur'), 'aucune clé ni sortie dans le classement');
    const me = await (await call(e, '/me', { token: a })).json(); assert.equal(me.teams[0].owner, true); assert.equal(me.account.username, 'Julien');
    // départ du créateur : l'équipe passe au membre suivant
    await call(e, '/teams/leave', { method: 'POST', token: a, body: { id: team.id } });
    const bd2 = await (await call(e, '/teams/' + team.id, { token: b })).json(); assert.equal(bd2.members.length, 2); assert.equal(bd2.owner, true);
    assert.equal((await call(e, '/teams/' + team.id, { token: a })).status, 404);
  } finally { f.restore(); }
});

test('Équipes : la tâche planifiée met à jour les coureurs inscrits, les plus anciens d’abord', async () => {
  const e = { KV: fakeKV() }; const f = mockFetch(garminRunners({ 'cle-coureur-a-123456': 5, 'cle-coureur-b-123456': 5, 'cle-coureur-c-123456': 5 }));
  try {
    const toks = [await signup(e, 'cle-coureur-a-123456'), await signup(e, 'cle-coureur-b-123456'), await signup(e, 'cle-coureur-c-123456')];
    const team = await (await call(e, '/teams', { method: 'POST', token: toks[0], body: { name: 'Club' } })).json();
    for (const t of toks.slice(1)) await call(e, '/teams/join', { method: 'POST', token: t, body: { code: team.id } });
    let waits = []; await worker.scheduled({}, e, { waitUntil: (p) => waits.push(p) }); await Promise.all(waits);
    let bd = await (await call(e, '/teams/' + team.id, { token: toks[0] })).json();
    assert.equal(bd.members.filter((m) => m.at).length, 2, 'deux coureurs par passage');
    waits = []; await worker.scheduled({}, e, { waitUntil: (p) => waits.push(p) }); await Promise.all(waits);
    bd = await (await call(e, '/teams/' + team.id, { token: toks[0] })).json();
    assert.equal(bd.members.filter((m) => m.at).length, 3, 'le troisième au passage suivant');
  } finally { f.restore(); }
});

test('Équipes : la saison terminée est archivée et figée', async () => {
  const e = { KV: fakeKV() };
  const now = Date.UTC(2027, 0, 5); const uid = 'u1';
  const team = { id: 'equipe-test-1', name: 'Club', owner: uid, created: Date.UTC(2026, 2, 1), members: [uid], archives: {} };
  await e.KV.put('team:' + team.id, JSON.stringify(team));
  await e.KV.put('prof:u1', JSON.stringify({ name: 'Julien', photo: null }));
  const list = [eff(360, 40, now), eff(350, 41, now), eff(40, 44, now), eff(30, 44.5, now)];
  await e.KV.put('u:u1:score', JSON.stringify({ ...T.scoresFor(list, now), at: now }));
  const bd = await T.board(e, uid, team.id, now);
  assert.ok(bd.archives[2026], 'saison 2026 archivée');
  assert.equal(bd.archives[2026].podium[0].name, 'Julien');
  const frozen = bd.archives[2026].frozen;
  const again = await T.board(e, uid, team.id, now + 10 * DAY); assert.equal(again.archives[2026].frozen, frozen, 'pas recalculée ensuite');
});
