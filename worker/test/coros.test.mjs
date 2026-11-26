import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeKV, mockFetch, json, sse, makeZip } from './helpers.mjs';
import * as C from '../src/coros.js';

const G = 'https://mcp.coros.com', EU = 'https://mcpeu.coros.com';
const today = () => new Date().toISOString().slice(0, 10).replace(/-/g, '');

/** Faux serveur COROS : OAuth + MCP (réponses en SSE, redirection régionale, liste d'outils paginée). */
function corosServer(opts = {}) {
  const st = { tokenCalls: [], toolCalls: [], refreshCount: 0 };
  const tools = [
    { name: 'querySportRecords', inputSchema: { type: 'object', properties: { startDate: { type: 'string' }, endDate: { type: 'string' }, sportTypeCodes: { type: 'array', items: { type: 'integer' } }, limit: { type: 'integer', maximum: 100 } } } },
    { name: 'queryActivityFitFileDownloadUrls', inputSchema: { type: 'object', properties: { labelId: { type: 'string' }, sportType: { type: 'integer' }, startDate: { type: 'string' } } } },
    { name: 'querySleepHrv', inputSchema: { type: 'object', properties: { startDate: { type: 'string' }, endDate: { type: 'string' }, days: { type: 'integer', maximum: 7 } } } },
    { name: 'queryRestingHeartRate', inputSchema: { type: 'object', properties: { days: { type: 'integer' } } } },
    { name: 'querySleepOverview', inputSchema: { type: 'object', properties: { startDate: { type: 'string' }, endDate: { type: 'string' } } } },
    { name: 'queryUserInfo', inputSchema: { type: 'object', properties: {} } },
    { name: 'createScheduledWorkout', inputSchema: opts.workoutSchema || { type: 'object', required: ['date', 'course'], properties: {
      date: { type: 'string', description: 'yyyyMMdd' },
      course: { type: 'object', required: ['name', 'sportType', 'sections'], properties: {
        name: { type: 'string' }, sportType: { type: 'integer', enum: [1, 2, 5] }, description: { type: 'string' },
        sections: { type: 'array', minItems: 1, items: { type: 'object', required: ['sectionType'], properties: {
          sectionType: { type: 'string', enum: ['warmup', 'training', 'rest', 'cooldown'] }, repeat: { type: 'integer', minimum: 1 },
          durationSeconds: { type: 'integer' }, distanceMeters: { type: 'integer' },
          paceLow: { type: 'integer', description: 'seconds per km' }, paceHigh: { type: 'integer', description: 'seconds per km' },
          targetValue: { type: 'integer' } } } } } } } } },
  ];
  const results = {
    querySportRecords: opts.recordsText
      ? { content: [{ type: 'text', text: `Sport Records — 2026-09-19 to 2026-10-18 (2 records)\n\n1. Run — 2026-10-03 07:15\n   Label ID: 480A11\n   Sport Type: 100\n   Duration: 1:02:38 | Distance: 12.03 km\n   Average Pace: 5:12 /km\n   Average Heart Rate: 151 bpm\n2. Sport(9807) — 2026-10-04\n   Duration: 2:12:38 | Distance: 12.03 km\n` }] }
      : { structuredContent: { records: [
          { labelId: '480A11', sportType: 100, name: 'Footing', startTime: 1791011700, distance: 1203000, totalTime: 375800, avgHr: 151 },
          { labelId: '480A12', sportType: 200, name: 'Vélo', startTime: 1791011700, distance: 3000000, totalTime: 360000 },
          { labelId: '480A13', sportType: 102, name: 'Trail', startTime: '20261005073000', distance: 21000, totalTime: 9000, avgHr: 140 }] } },
    queryActivityFitFileDownloadUrls: { content: [{ type: 'text', text: 'File 480A11.fit: https://oss.coros.com/fit/480A11.zip?sig=abc' }] },
    querySleepHrv: { content: [{ type: 'text', text: '2026-10-14\nAverage HRV: 58 ms\nNormal Range: 50-66 ms\n\n2026-10-15\nAverage HRV: 61 ms\nNormal Range: 50-66 ms' }] },
    queryRestingHeartRate: { content: [{ type: 'text', text: 'Resting Heart Rate\n2026-10-14: 45 bpm\n2026-10-15: 44 bpm' }] },
    querySleepOverview: { content: [{ type: 'text', text: 'Sleep Overview\n\n2026-10-15\nSleep Score: 91\nDaily Sleep: 7h 57min (incl. naps)' }] },
    queryUserInfo: { content: [{ type: 'text', text: 'Height: 178 cm\nWeight: 64.0 kg\nBirthday: 1996-03-02\nGender: Male' }] },
    createScheduledWorkout: { content: [{ type: 'text', text: 'Workout scheduled.' }] },
  };
  const mcp = (req, url, body) => {
    const tok = req.headers.get('Authorization');
    if (tok !== 'Bearer at-' + (st.refreshCount)) return new Response('', { status: 401 });
    const m = JSON.parse(body);
    if (m.method === 'tools/list') {
      const page = m.params && m.params.cursor ? 1 : 0;
      return sse({ jsonrpc: '2.0', id: m.id, result: { tools: page ? tools.slice(4) : tools.slice(0, 4), ...(page ? {} : { nextCursor: 'p2' }) } });
    }
    if (m.method === 'tools/call') { st.toolCalls.push(m.params); return sse({ jsonrpc: '2.0', id: m.id, result: results[m.params.name] || { isError: true, content: [{ type: 'text', text: 'inconnu' }] } }); }
    return json({ jsonrpc: '2.0', id: m.id, result: {} });
  };
  return { st, routes: [
    ['GET', G + '/.well-known/openid-configuration', () => json({ issuer: G, authorization_endpoint: G + '/oauth2/authorize', token_endpoint: G + '/oauth2/token' })],
    ['POST', G + '/connect/register', (req, url, body) => { const b = JSON.parse(body); assert.equal(b.token_endpoint_auth_method, 'none'); assert.match(b.scope, /mcp\.tools/); return json({ client_id: 'cid-1' }, 201); }],
    ['POST', G + '/oauth2/token', (req, url, body) => {
      const f = new URLSearchParams(body); st.tokenCalls.push(Object.fromEntries(f));
      if (f.get('grant_type') === 'refresh_token') { st.refreshCount++; return json({ access_token: 'at-' + st.refreshCount, expires_in: 3600 }); }
      return json({ access_token: 'at-0', refresh_token: 'rt-1', expires_in: opts.shortToken ? 1 : 3600 });
    }],
    ['POST', G + '/mcp', () => new Response(null, { status: 307, headers: { Location: EU + '/mcp' } })],
    ['POST', EU + '/mcp', mcp],
    ['GET', 'https://oss.coros.com/fit/', async () => new Response(await makeZip('480A11.fit', Buffer.from('FITDATA'.repeat(30))))],
  ] };
}
async function connect(env) {
  const url = new URL(await C.corosLoginUrl(env, 'https://sync.example.dev/coros/callback'));
  const state = url.searchParams.get('state'); await C.corosCallback(env, state, 'code-xyz'); return url;
}

test('COROS : autorisation comme le client officiel (PKCE, resource = adresse MCP)', async () => {
  const env = { KV: fakeKV() }; const s = corosServer(); const f = mockFetch(s.routes);
  try {
    const url = await connect(env);
    assert.equal(url.origin + url.pathname, G + '/oauth2/authorize');
    assert.equal(url.searchParams.get('resource'), G + '/mcp');
    assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
    assert.equal(url.searchParams.get('client_id'), 'cid-1');
    assert.match(url.searchParams.get('scope'), /offline_access/);
    const tc = s.st.tokenCalls[0];
    assert.equal(tc.grant_type, 'authorization_code'); assert.equal(tc.code, 'code-xyz'); assert.ok(tc.code_verifier.length > 40); assert.equal(tc.client_id, 'cid-1');
    assert.equal(await C.corosConnected(env), true);
    await assert.rejects(C.corosCallback(env, 'etat-inconnu', 'x'), /expiré/);
  } finally { f.restore(); }
});

test('COROS : sorties (réponse structurée), redirection régionale mémorisée, outils paginés', async () => {
  const env = { KV: fakeKV() }; const s = corosServer(); const f = mockFetch(s.routes);
  try {
    await connect(env);
    const list = await C.corosActivities(env, '2026-09-01', '2026-10-31');
    assert.deepEqual(list.map((a) => a.id).sort(), ['coros:480A11', 'coros:480A13']);
    const run = list.find((a) => a.id === 'coros:480A11');
    assert.equal(run.distance, 12030); assert.equal(Math.round(run.moving_time), 3758); assert.equal(run.average_heartrate, 151); assert.equal(run.fit, true);
    const args = s.st.toolCalls[0].arguments;
    assert.match(args.startDate, /^\d{8}$/); assert.equal(args.limit, 100);
    assert.equal(JSON.parse(env.KV.m.get('coros_mcp_url')), EU + '/mcp');
    const tools = JSON.parse(env.KV.m.get('coros_tools'));
    assert.ok(tools.createScheduledWorkout, 'deuxième page de la liste d’outils lue');
  } finally { f.restore(); }
});

test('COROS : vélo et natation gardés à part sur demande (charge, triathlon), sans fichier .fit', async () => {
  const env = { KV: fakeKV() }; const s = corosServer(); const f = mockFetch(s.routes);
  try {
    await connect(env);
    const list = await C.corosActivities(env, '2026-09-01', '2026-10-31', { other: true });
    const bike = list.find((a) => a.id === 'coros:480A12');
    assert.ok(bike, 'vélo présent'); assert.equal(bike.type, 'Ride'); assert.equal(bike.sport, 'bike'); assert.equal(bike.fit, false);
    assert.equal(Math.round(bike.distance), 30000); assert.equal(Math.round(bike.moving_time), 3600);
    assert.equal(list.filter((a) => a.type === 'Run').length, 2);
  } finally { f.restore(); }
  const sw = C.normalizeRecord({ labelId: '9', sportType: 300, name: 'Piscine', startTime: 1791011700, distance: 1500, totalTime: 1800 }, true);
  assert.equal(sw.type, 'Swim'); assert.equal(sw.distance, 1500); assert.equal(sw.moving_time, 1800);
  assert.equal(C.normalizeRecord({ labelId: '9', sportType: 300, startTime: 1791011700, distance: 1500, totalTime: 1800 }), null, 'sans l’option : course seulement');
  const [t] = C.parseRecordsText('1. Road Bike — 2026-10-25\n   Time Window: startTimestamp=1792914053 | endTimestamp=1792918530\n   Duration: 1:30:00 | Distance: 45.2 km\n   LabelId: 481284580435853420 | SportType: 200').map((r) => C.normalizeRecord(r, true));
  assert.equal(t.sport, 'bike'); assert.equal(Math.round(t.distance), 45200); assert.equal(t.moving_time, 5400);
  const h = C.normalizeRecord({ labelId: '7', sportType: 104, name: 'Randonnée', startTime: 1791011700, distance: 14200, totalTime: 16200 }, true);
  assert.equal(h.type, 'Hike'); assert.equal(h.sport, 'hike'); assert.equal(h.distance, 14200); assert.equal(h.moving_time, 16200);
});

test('COROS : lecture du format texte documenté', async () => {
  const env = { KV: fakeKV() }; const s = corosServer({ recordsText: true }); const f = mockFetch(s.routes);
  try {
    await connect(env);
    const list = await C.corosActivities(env, '2026-10-01', '2026-10-10');
    assert.equal(list.length, 1, 'le sport 9807 (non course) est écarté');
    assert.equal(list[0].id, 'coros:480A11'); assert.equal(list[0].start_date, '2026-10-03T07:15:00.000Z');
    assert.equal(list[0].moving_time, 3758); assert.equal(list[0].average_heartrate, 151);
  } finally { f.restore(); }
});

test('COROS : fichier .fit par lien de téléchargement, quota de 50 par 24 h', async () => {
  const env = { KV: fakeKV() }; const s = corosServer(); const f = mockFetch(s.routes);
  try {
    await connect(env); await C.corosActivities(env, '2026-10-01', '2026-10-10');
    const fit = await C.corosFit(env, '480A11');
    assert.equal(Buffer.from(fit).toString(), 'FITDATA'.repeat(30));
    const call = s.st.toolCalls.find((c) => c.name === 'queryActivityFitFileDownloadUrls');
    assert.deepEqual(call.arguments, { labelId: '480A11', sportType: 100 });
    await env.KV.put('coros_fit_quota', JSON.stringify({ start: Date.now(), n: 50 }));
    await assert.rejects(C.corosFit(env, '480A11'), (e) => e.status === 429);
  } finally { f.restore(); }
});

test('COROS : jeton expiré → rafraîchissement automatique', async () => {
  const env = { KV: fakeKV() }; const s = corosServer({ shortToken: true }); const f = mockFetch(s.routes);
  try {
    await connect(env);
    const t = JSON.parse(env.KV.m.get('coros_tokens')); t.exp = 0; await env.KV.put('coros_tokens', JSON.stringify(t));
    await C.corosActivities(env, '2026-10-01', '2026-10-10');
    assert.equal(s.st.refreshCount, 1);
    assert.equal(s.st.tokenCalls[1].refresh_token, 'rt-1');
  } finally { f.restore(); }
});

test('COROS : VFC, FC de repos, sommeil et profil lus dans les réponses texte', async () => {
  const env = { KV: fakeKV() }; const s = corosServer(); const f = mockFetch(s.routes);
  try {
    await connect(env);
    const w = await C.corosWellness(env, '2026-10-01', '2026-10-15');
    const d15 = w.days.find((d) => d.date === '2026-10-15');
    assert.deepEqual(d15, { date: '2026-10-15', hrv: 61, hrvLow: 50, hrvHigh: 66, restingHr: 44, sleepScore: 91, sleepH: 8 });
    assert.equal(w.errors.length, 0);
    const p = await C.corosProfile(env);
    assert.deepEqual(p, { source: 'coros', heightCm: 178, weightKg: 64, birthDate: '1996-03-02', sex: 'M' });
  } finally { f.restore(); }
});

const SESSION = (date) => ({ date, name: 'Seuil 4 × 8 min', description: '3 km d’échauffement…', steps: [
  { kind: 'warmup', label: 'Échauffement', durationS: 900 },
  { kind: 'active', label: 'Seuil', durationS: 480, reps: 4, paceLow: 240, paceHigh: 248 },
  { kind: 'cooldown', label: 'Retour au calme', durationS: 600 }] });

test('COROS : séance construite depuis le schéma de l’outil, aperçu sans rien créer', async () => {
  const env = { KV: fakeKV() }; const s = corosServer(); const f = mockFetch(s.routes);
  try {
    await connect(env);
    const d = new Date(Date.now() + 2 * 86400e3).toISOString().slice(0, 10);
    const r = await C.corosPushWorkouts(env, [SESSION(d), SESSION('2020-01-01')], true);
    assert.equal(r.results[0].ok, true, JSON.stringify(r.results[0].issues));
    const c = r.results[0].args.course;
    assert.equal(r.results[0].args.date, d.replace(/-/g, ''));
    assert.equal(c.sportType, 1); assert.equal(c.sections.length, 3);
    assert.equal(c.sections[1].sectionType, 'training'); assert.equal(c.sections[1].repeat, 4);
    assert.equal(c.sections[1].paceLow, 240); assert.equal(c.sections[1].paceHigh, 248);
    assert.equal(r.results[1].ok, false, 'date passée refusée');
    assert.equal(s.st.toolCalls.filter((x) => x.name === 'createScheduledWorkout').length, 0, 'aperçu : aucun envoi');
  } finally { f.restore(); }
});

test('COROS : un champ obligatoire inconnu bloque l’envoi et renvoie le schéma pour diagnostic', async () => {
  const env = { KV: fakeKV() };
  const s = corosServer({ workoutSchema: { type: 'object', required: ['date', 'course'], properties: { date: { type: 'string' },
    course: { type: 'object', required: ['name', 'trainingZoneSystem'], properties: { name: { type: 'string' }, trainingZoneSystem: { type: 'integer', enum: [1, 2, 3] } } } } } });
  const f = mockFetch(s.routes);
  try {
    await connect(env);
    const d = new Date(Date.now() + 86400e3).toISOString().slice(0, 10);
    const r = await C.corosPushWorkouts(env, [SESSION(d)], false);
    assert.equal(r.results[0].ok, false);
    assert.match(r.results[0].issues.join(' '), /trainingZoneSystem/);
    assert.ok(r.schema);
    assert.equal(s.st.toolCalls.filter((x) => x.name === 'createScheduledWorkout').length, 0);
  } finally { f.restore(); }
});

test('COROS : envoi réel quand tout est valide', async () => {
  const env = { KV: fakeKV() }; const s = corosServer(); const f = mockFetch(s.routes);
  try {
    await connect(env);
    const d = new Date(Date.now() + 3 * 86400e3).toISOString().slice(0, 10);
    const r = await C.corosPushWorkouts(env, [SESSION(d)], false);
    assert.equal(r.results[0].ok, true); assert.match(r.results[0].message, /scheduled/);
    assert.equal(s.st.toolCalls.filter((x) => x.name === 'createScheduledWorkout').length, 1);
  } finally { f.restore(); }
});

const REPEAT_SESSION = { date: '2026-11-03', name: 'Côtes', steps: [
  { kind: 'warmup', label: 'Footing', distanceM: 8000 },
  { kind: 'repeat', label: 'Côte', reps: 3, steps: [{ kind: 'active', label: 'Côte', durationS: 20 }, { kind: 'recovery', label: 'Retour', durationS: 90 }] }] };

test('COROS : bloc répété déroulé à plat quand le schéma n’a pas de sous-liste', () => {
  const schema = { type: 'object', properties: { date: { type: 'string' }, course: { type: 'object', properties: { name: { type: 'string' },
    sections: { type: 'array', items: { type: 'object', properties: { sectionType: { type: 'string', enum: ['warmup', 'training', 'rest'] }, durationSeconds: { type: 'integer' }, distanceMeters: { type: 'integer' }, repeat: { type: 'integer' } } } } } } } };
  const { args, issues } = C.buildWorkoutArgs(schema, REPEAT_SESSION);
  assert.deepEqual(issues, []);
  const sec = args.course.sections;
  assert.equal(sec.length, 1 + 3 * 2);
  assert.deepEqual(sec.slice(1, 3).map((x) => [x.sectionType, x.durationSeconds, x.repeat]), [['training', 20, 1], ['rest', 90, 1]]);
});

test('COROS : bloc répété imbriqué quand le schéma le permet', () => {
  const step = { type: 'object', properties: { stepType: { type: 'string', enum: ['warmup', 'active', 'recovery'] }, durationSeconds: { type: 'integer' }, distanceMeters: { type: 'integer' }, repeatTimes: { type: 'integer' } } };
  const schema = { type: 'object', properties: { date: { type: 'string' }, course: { type: 'object', properties: { name: { type: 'string' },
    steps: { type: 'array', items: { ...step, properties: { ...step.properties, steps: { type: 'array', items: step } } } } } } } };
  const { args } = C.buildWorkoutArgs(schema, REPEAT_SESSION);
  const st = args.course.steps;
  assert.equal(st.length, 2);
  assert.equal(st[1].repeatTimes, 3);
  assert.deepEqual(st[1].steps.map((x) => [x.stepType, x.durationSeconds]), [['active', 20], ['recovery', 90]]);
  assert.equal(st[0].steps, undefined);
});

test('COROS : format réel de querySportRecords (texte ré-encodé en chaîne JSON, LabelId à 18 chiffres, Avg HR, startTimestamp)', async () => {
  const text = 'Sport Records — 2026-09-28 to 2026-10-29 (2 records)\n========================\n\n'
    + '1. Outdoor Run — 2026-10-25\n   Location: Ville Course\n   Start Coordinates: 50.6, 3.0\n   Time Window: startTimestamp=1792914053 | endTimestamp=1792918530\n'
    + '   Duration: 1:14:36 | Distance: 21.26 km\n   Average Pace: 3:31 /km | Avg HR: 178 bpm | Calories: 1181 kcal\n   LabelId: 481284580435853419 | SportType: 100\n\n'
    + '2. Track Run — 2026-10-20\n   Location: Piste\n   Time Window: startTimestamp=1792514844 | endTimestamp=1792517328\n'
    + '   Duration: 41:23 | Distance: 7.42 km\n   Average Pace: 5:35 /km | Avg HR: 150 bpm | Calories: 406 kcal\n   LabelId: 481179989660696777 | SportType: 103';
  const { payload, payloadText } = await import('../src/mcp.js');
  const res = { content: [{ type: 'text', text: JSON.stringify(text) }] }; // tel que reçu : texte entre guillemets
  assert.equal(payloadText(res), text, 'le texte est décodé');
  assert.equal(payload(res)._text, text);
  const recs = C.parseRecordsText(payloadText(res)).map(C.normalizeRecord);
  assert.equal(recs.length, 2);
  const [a, b] = recs;
  assert.equal(a.id, 'coros:481284580435853419', 'identifiant intact, sans arrondi');
  assert.equal(a.start_date, new Date(1792914053000).toISOString());
  assert.equal(Math.round(a.distance), 21260); assert.equal(a.moving_time, 4476); assert.equal(a.average_heartrate, 178);
  assert.equal(b.id, 'coros:481179989660696777'); assert.equal(b.average_heartrate, 150);
});

test('COROS : région du compte choisie (Europe → mcpeu), nouvelle inscription d’appli à chaque connexion', async () => {
  const env = { KV: fakeKV() }; const E2 = 'https://mcpeu.coros.com'; let reg = 0;
  const f = mockFetch([
    ['GET', E2 + '/.well-known/openid-configuration', () => json({ issuer: E2, authorization_endpoint: E2 + '/oauth2/authorize', token_endpoint: E2 + '/oauth2/token', registration_endpoint: E2 + '/connect/register' })],
    ['POST', E2 + '/connect/register', () => { reg++; return json({ client_id: 'cid-eu-' + reg }, 201); }],
  ]);
  try {
    const u1 = new URL(await C.corosLoginUrl(env, 'https://sync.example.dev/coros/callback', 'eu'));
    assert.equal(u1.origin, E2); assert.equal(u1.searchParams.get('resource'), E2 + '/mcp'); assert.equal(u1.searchParams.get('client_id'), 'cid-eu-1');
    const u2 = new URL(await C.corosLoginUrl(env, 'https://sync.example.dev/coros/callback'));
    assert.equal(u2.origin, E2, 'région gardée'); assert.equal(u2.searchParams.get('client_id'), 'cid-eu-2', 'appli réinscrite');
    await assert.rejects(C.corosLoginUrl(env, 'https://sync.example.dev/coros/callback', ''), () => true); // automatique : passerelle mcp.coros.com (non simulée ici)
  } finally { f.restore(); }
});
