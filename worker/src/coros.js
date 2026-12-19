// Connecteur COROS : serveur MCP officiel (https://github.com/coroslab/COROS-MCP), OAuth 2.0 + PKCE.
// Le flux d'autorisation reprend celui du client officiel « coros-mcp » : découverte de l'émetteur,
// enregistrement dynamique (/connect/register), /oauth2/authorize avec resource = adresse MCP, /oauth2/token.
import { HttpError, kvGet, kvPut, kvDel, rand, sha256b64url, chunks, compact, pick, findArray, toMs, plausible, hmsToSec, otherSport, mergeDay, unzipFirstFit, DAY, iso } from './util.js';
import { mcpClient, payload, payloadText } from './mcp.js';

export const COROS_SCOPE = 'openid offline_access mcp.tools';
const REGIONS = { '': 'https://mcp.coros.com', eu: 'https://mcpeu.coros.com', us: 'https://mcpus.coros.com', cn: 'https://mcpcn.coros.com' };
const RUN_CODES = new Set([100, 101, 102, 103]); // course, tapis, trail, piste
const RUN_NAME = /\b(run|running|course|trail|track|treadmill|corrida|laufen)\b/i;
const FIT_QUOTA = 50; // fichiers .fit par 24 h et par utilisateur (documentation COROS)

const gateway = (env) => (env.COROS_MCP_BASE || REGIONS[(env.COROS_REGION || '').toLowerCase()] || REGIONS['']).replace(/\/+$/, '');

/* ------------------------------------------------------------------ OAuth */
export const REGION_IDS = ['eu', 'us', 'cn'];
export async function corosMeta(env) {
  const c = await kvGet(env, 'coros_meta'); if (c) return c;
  // région du compte choisie à la connexion (eu, us, cn) : la passerelle mcp.coros.com choisit sinon selon l'adresse du serveur,
  // qui n'est pas celle de la personne (un compte européen envoyé sur mcpus.coros.com reçoit une erreur 400)
  const reg = await kvGet(env, 'coros_region');
  let issuer = reg && REGIONS[reg] && !env.COROS_MCP_BASE ? REGIONS[reg] : gateway(env);
  try {
    const r = await fetch(issuer + '/.well-known/openid-configuration');
    if (r.ok) { const j = await r.json(); if (typeof j.issuer === 'string' && j.issuer.startsWith('https://')) issuer = j.issuer.replace(/\/+$/, ''); var oidc = j; }
  } catch (e) { /* on garde la passerelle */ }
  const m = {
    issuer, mcp: issuer + '/mcp',
    registration_endpoint: (oidc && oidc.registration_endpoint) || issuer + '/connect/register',
    authorization_endpoint: (oidc && oidc.authorization_endpoint) || issuer + '/oauth2/authorize',
    token_endpoint: (oidc && oidc.token_endpoint) || issuer + '/oauth2/token',
  };
  await kvPut(env, 'coros_meta', m, 7 * 86400); return m;
}
// une appli enregistrée à chaque connexion, comme le client officiel de COROS : une ancienne inscription peut avoir été effacée
async function corosClientId(env, redirect) {
  const meta = await corosMeta(env);
  const r = await fetch(meta.registration_endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({
    client_name: 'Tempo', redirect_uris: [redirect], grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], scope: COROS_SCOPE, token_endpoint_auth_method: 'none' }) });
  if (r.status !== 200 && r.status !== 201) throw new HttpError(502, `COROS refuse l’enregistrement de l’appli (${r.status}).`);
  const j = await r.json(); if (!j.client_id) throw new HttpError(502, 'COROS n’a pas renvoyé d’identifiant d’appli.');
  const out = { id: j.client_id, redirect }; await kvPut(env, 'coros_client', out); return out;
}
export async function corosLoginUrl(env, redirect, region) {
  if (region !== undefined) { if (REGION_IDS.includes(region)) await kvPut(env, 'coros_region', region); else await kvDel(env, 'coros_region'); }
  await kvDel(env, 'coros_meta');
  const meta = await corosMeta(env); const c = await corosClientId(env, redirect);
  const verifier = rand(48), state = rand(24);
  await kvPut(env, 'coros_pkce_' + state, { verifier, redirect, client: c.id }, 900);
  const q = new URLSearchParams({ response_type: 'code', client_id: c.id, redirect_uri: redirect, scope: COROS_SCOPE,
    code_challenge: await sha256b64url(verifier), code_challenge_method: 'S256', resource: meta.mcp, state });
  return meta.authorization_endpoint + '?' + q.toString();
}
async function tokenRequest(env, form) {
  const meta = await corosMeta(env);
  const r = await fetch(meta.token_endpoint, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body: new URLSearchParams(form) });
  let j = {}; try { j = await r.json(); } catch (e) { /* vide */ }
  if (r.status !== 200 || !j.access_token) {
    if (form.grant_type === 'refresh_token') await kvDel(env, 'coros_tokens');
    throw new HttpError(409, 'COROS refuse le jeton : reconnecte COROS depuis l’appli.');
  }
  const prev = (await kvGet(env, 'coros_tokens')) || {};
  const t = { access: j.access_token, refresh: j.refresh_token || prev.refresh, client: form.client_id, exp: Date.now() + (+j.expires_in || 3600) * 1000 };
  await kvPut(env, 'coros_tokens', t); return t;
}
export async function corosCallback(env, state, code) {
  const p = await kvGet(env, 'coros_pkce_' + state); if (!p || !code) throw new HttpError(400, 'Lien expiré : relance la connexion depuis l’appli.');
  await kvDel(env, 'coros_pkce_' + state); await client.reset(env);
  await tokenRequest(env, { grant_type: 'authorization_code', client_id: p.client, code, redirect_uri: p.redirect, code_verifier: p.verifier });
}
async function accessToken(env, force) {
  const t = await kvGet(env, 'coros_tokens');
  if (!t) throw new HttpError(409, 'COROS n’est pas encore connecté : utilise le bouton « Connecter COROS » dans l’appli.');
  if (!force && t.exp > Date.now() + 60e3) return t.access;
  if (!t.refresh) throw new HttpError(409, 'Session COROS expirée : reconnecte COROS.');
  return (await tokenRequest(env, { grant_type: 'refresh_token', client_id: t.client || ((await kvGet(env, 'coros_client')) || {}).id, refresh_token: t.refresh })).access;
}
export async function corosConnected(env) { const t = await kvGet(env, 'coros_tokens'); return !!(t && (t.refresh || t.exp > Date.now())); }
export async function corosDisconnect(env) { for (const k of ['coros_tokens', 'coros_client', 'coros_meta']) await kvDel(env, k); await client.reset(env); }

export const client = mcpClient({
  name: 'coros', label: 'COROS',
  url: async (env) => (await corosMeta(env)).mcp,
  token: accessToken,
  onAuthFail: async (env) => { const t = await kvGet(env, 'coros_tokens'); if (t) { t.exp = 0; await kvPut(env, 'coros_tokens', t); } },
});

/* ------------------------------------------------------------------ arguments selon le schéma publié par l'outil */
function argsFor(schema, values) {
  const props = (schema && schema.properties) || {}; const out = {};
  for (const [k, v] of Object.entries(values)) if (v != null && (k in props || !Object.keys(props).length)) {
    const p = props[k] || {};
    // au-delà de 15 chiffres, un nombre JavaScript s'arrondit : les identifiants COROS (18 chiffres) restent en texte
    out[k] = p.type === 'integer' && typeof v === 'string' && /^\d{1,15}$/.test(v) ? +v : p.type === 'string' && typeof v === 'number' ? String(v) : v;
  }
  return out;
}
async function toolSchema(env, name) {
  const t = await client.tools(env); if (t[name]) return t[name].schema;
  const fresh = await client.tools(env, true); return fresh[name] ? fresh[name].schema : null;
}
async function findTool(env, re) { const t = await client.tools(env); return Object.keys(t).find((n) => re.test(n)) || null; }

/* ------------------------------------------------------------------ sorties */
/** Une sortie COROS au format commun. `other` : garder aussi le vélo et la natation (type Ride / Swim). */
export function normalizeRecord(rec, other = false) {
  const id = pick(rec, /^(labelId|label_id|activityId|activity_id|recordId|id)$/i);
  const sport = pick(rec, /^(sportType|sport_type|sportCode|sport)$/i);
  const sportName = String(pick(rec, /sport.*name|type.*name|^mode$|^sportTitle$/i) || '');
  const code = typeof sport === 'number' || /^\d+$/.test(String(sport ?? '')) ? +sport : null;
  const isRun = code != null ? RUN_CODES.has(code) || RUN_NAME.test(sportName) : RUN_NAME.test(String(sport || '') + ' ' + sportName);
  const os = isRun ? null : otherSport(String(sport || '') + ' ' + sportName, code);
  if (!isRun && !(other && os)) return null;
  const start = toMs(pick(rec, /^(startTime|start_time|startTimestamp|beginTime|startDate|date|time|happenDay)$/i) ?? pick(rec, /start/i));
  const durRaw = pick(rec, /^(totalTime|duration|workoutTime|movingTime|elapsedTime|time_s|totalDuration)$/i);
  const pd = plausible(+(pick(rec, /^(distance|totalDistance|dist)$/i) ?? 0), typeof durRaw === 'string' && /:/.test(durRaw) ? hmsToSec(durRaw) : +(durRaw ?? 0), os || 'run');
  if (!start || !pd) return null;
  const hr = pick(rec, /^(avgHr|avgHeartRate|averageHeartRate|avg_hr|heartRateAvg)$/i), hm = pick(rec, /^(maxHr|maxHeartRate|max_hr|heartRateMax)$/i);
  if (os) return {
    id: 'coros:' + (id ?? 'd' + start), source: 'coros', type: ({ bike: 'Ride', swim: 'Swim', hike: 'Hike' })[os], sport: os, name: String(pick(rec, /^(name|title|activityName)$/i) || ''),
    start_date: new Date(start).toISOString(), distance: pd.d, moving_time: pd.t, elapsed_time: pd.t,
    average_heartrate: hr != null ? +hr : null, max_heartrate: hm != null ? +hm : null, total_elevation_gain: +(pick(rec, /^(ascent|elevationGain|totalAscent|elevGain)$/i) ?? 0),
    average_watts: num(pick(rec, /^(avgPower|averagePower|avg_power|powerAvg)$/i)), weighted_average_watts: num(pick(rec, /^(np|normPower|normalizedPower|normalized_power)$/i)),
    _labelId: null, _sport: code,
  };
  return {
    id: 'coros:' + (id ?? 'd' + start), source: 'coros', type: 'Run', sport: ({ 100: 'running', 101: 'treadmill', 102: 'trail_running', 103: 'track_running' })[code] || (/trail/i.test(sportName) ? 'trail_running' : /treadmill|indoor|tapis/i.test(sportName) ? 'treadmill' : 'running'), name: String(pick(rec, /^(name|title|activityName)$/i) || ''),
    start_date: new Date(start).toISOString(), distance: pd.d, moving_time: pd.t, elapsed_time: pd.t,
    average_heartrate: hr != null ? +hr : null, max_heartrate: hm != null ? +hm : null,
    total_elevation_gain: +(pick(rec, /^(ascent|elevationGain|totalAscent|elevGain)$/i) ?? 0),
    cadence: pick(rec, /^(avgCadence|cadence)$/i), _labelId: id != null ? String(id) : null, _sport: code,
  };
}
/** Lecture de la réponse texte de querySportRecords (format documenté par COROS). */
export function parseRecordsText(text) {
  const out = []; const blocks = String(text || '').split(/\n(?=\s*\d+\.\s)/);
  for (const b of blocks) {
    if (!/^\s*\d+\.\s/.test(b)) continue;
    const head = b.split('\n')[0];
    const code = (head.match(/Sport\((\d+)\)/i) || [])[1];
    const name = head.replace(/^\s*\d+\.\s*/, '').split(/\s+[—-]\s+/)[0].trim();
    const date = (b.match(/(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}(?::\d{2})?))?/) || []);
    const dur = (b.match(/Duration:\s*([\d:]+|\d+\s*h\s*\d*\s*min|\d+\s*min)/i) || [])[1];
    const dist = (b.match(/Distance:\s*([\d.,]+)\s*(km|m)\b/i) || []);
    const id = (b.match(/(?:label\s*id|activity\s*id|record\s*id|\bid)\s*[:=]\s*([A-Za-z0-9_-]{4,})/i) || [])[1];
    const sportType = (b.match(/sport\s*type\s*[:=]\s*(\d+)/i) || [])[1] || code;
    const hr = (b.match(/(?:Average|Avg)\.?\s*(?:Heart\s*Rate|HR):\s*(\d+)/i) || [])[1];
    const ts = (b.match(/start\s*Timestamp\s*[:=]\s*(\d{9,13})/i) || [])[1]; // secondes ou millisecondes
    if ((!date[1] && !ts) || !dur || !dist[1]) continue;
    const km = parseFloat(dist[1].replace(',', '.')) * (/^m$/i.test(dist[2]) ? 0.001 : 1);
    out.push({ labelId: id || null, sportType: sportType != null ? +sportType : null, sportName: name, name, startTime: ts ? (ts.length > 11 ? +ts : +ts * 1000) : date[1] + (date[2] ? 'T' + date[2] : 'T00:00:00'), distance: km * 1000, totalTime: hmsToSec(dur), avgHr: hr ? +hr : null });
  }
  return out;
}
export async function corosActivities(env, oldest, newest, { other = false } = {}) {
  const schema = await toolSchema(env, 'querySportRecords');
  if (!schema) throw new HttpError(502, 'L’outil COROS querySportRecords est introuvable.');
  const maxLimit = (schema.properties && schema.properties.limit && schema.properties.limit.maximum) || 100;
  const out = []; const seen = new Set(); const sports = (await kvGet(env, 'coros_sport')) || {};
  // Fenêtres de 30 jours : la réponse est plafonnée par « limit », jamais par la période.
  for (const [a, b] of chunks(oldest, newest, 30).reverse()) {
    const res = await client.tool(env, 'querySportRecords', argsFor(schema, { startDate: compact(a), endDate: compact(b), limit: maxLimit }));
    const data = payload(res); let arr = findArray(data);
    if (!arr || !arr.length) arr = parseRecordsText(data._text || payloadText(res));
    for (const rec of arr || []) {
      const n = normalizeRecord(rec, other); if (!n || seen.has(n.id)) continue;
      seen.add(n.id); if (n._labelId && n._sport != null) sports[n._labelId] = n._sport;
      n.fit = !!n._labelId; delete n._labelId; delete n._sport; out.push(n);
    }
  }
  await kvPut(env, 'coros_sport', sports, 400 * 86400);
  return out;
}

/** Diagnostic : réponse brute de COROS (début) et ce que le carnet en comprend. */
export async function corosRawSample(env, days = 30) {
  const schema = await toolSchema(env, 'querySportRecords');
  if (!schema) return { error: 'outil querySportRecords absent' };
  const res = await client.tool(env, 'querySportRecords', argsFor(schema, { startDate: compact(iso(Date.now() - days * DAY)), endDate: compact(iso(Date.now() + DAY)), limit: 5 }));
  const data = payload(res); let arr = findArray(data); const viaText = !arr || !arr.length;
  if (viaText) arr = parseRecordsText(data._text || payloadText(res));
  const parsed = (arr || []).map((r) => normalizeRecord(r));
  return { schema: schema.properties ? Object.keys(schema.properties) : null, structured: !!res.structuredContent, viaText,
    raw: (res.structuredContent ? JSON.stringify(res.structuredContent) : payloadText(res)).slice(0, 2500),
    found: (arr || []).length, kept: parsed.filter(Boolean).length, first: parsed.find(Boolean) || (arr || [])[0] || null };
}

/** Diagnostic : début des réponses santé et ce que le carnet en tire sur 7 jours. */
export async function corosRawHealth(env) {
  const out = {}; const t = await client.tools(env);
  const a = compact(iso(Date.now() - 6 * DAY)), b = compact(iso(Date.now()));
  for (const [name, args] of [['querySleepHrv', { startDate: a, endDate: b, days: 7 }], ['queryRestingHeartRate', { days: 7 }], ['querySleepOverview', { startDate: a, endDate: b }], ['queryDailyHealthData', { startDate: a, endDate: b }]]) {
    if (!t[name]) continue;
    try { const res = await client.tool(env, name, argsFor(t[name].schema, args)); out[name] = { schema: Object.keys((t[name].schema || {}).properties || {}), raw: (res.structuredContent ? JSON.stringify(res.structuredContent) : payloadText(res)).slice(0, 900) }; }
    catch (e) { out[name] = { error: e.message }; }
  }
  try { const w = await corosWellness(env, iso(Date.now() - 6 * DAY), iso(Date.now())); out.parsed = w.days; out.parseErrors = w.errors; } catch (e) { out.parsed = e.message; }
  return out;
}

/* ------------------------------------------------------------------ fichiers .fit (quota de 50 par 24 h) */
export async function corosQuota(env) {
  const q = (await kvGet(env, 'coros_fit_quota')) || { start: Date.now(), n: 0 };
  if (Date.now() - q.start > DAY) { q.start = Date.now(); q.n = 0; }
  return q;
}
export async function corosFit(env, labelId) {
  const q = await corosQuota(env);
  if (q.n >= FIT_QUOTA) throw new HttpError(429, `Quota COROS atteint (${FIT_QUOTA} fichiers détaillés par 24 h) : la suite arrivera à la prochaine synchro.`);
  const sportType = ((await kvGet(env, 'coros_sport')) || {})[labelId];
  if (sportType == null) throw new HttpError(404, 'Séance COROS inconnue : synchronise d’abord la liste des sorties.');
  const urlsOf = (o) => (JSON.stringify(o).match(/https?:\/\/[^"'\\\s]+/g) || []).map((u) => u.replace(/\\u0026/g, '&'));
  let bytes = null;
  const tools = await client.tools(env);
  if (tools.queryActivityFitFileDownloadUrls) {
    const res = await client.tool(env, 'queryActivityFitFileDownloadUrls', argsFor(tools.queryActivityFitFileDownloadUrls.schema, { labelId, sportType }));
    const url = urlsOf(payload(res)).concat(urlsOf(payloadText(res)))[0];
    if (url) { const f = await fetch(url); if (f.ok) bytes = new Uint8Array(await f.arrayBuffer()); }
  }
  if (!bytes && tools.downloadActivityFitFiles) {
    const res = await client.tool(env, 'downloadActivityFitFiles', argsFor(tools.downloadActivityFitFiles.schema, { labelId, sportType }));
    for (const c of res.content || []) {
      const blob = c.blob || (c.resource && c.resource.blob) || null;
      if (blob) { bytes = Uint8Array.from(atob(blob.replace(/\s/g, '')), (ch) => ch.charCodeAt(0)); break; }
      const uri = (c.resource && c.resource.uri) || (c.type === 'resource_link' && c.uri);
      if (uri && /^https?:/.test(uri)) { const f = await fetch(uri); if (f.ok) { bytes = new Uint8Array(await f.arrayBuffer()); break; } }
    }
  }
  if (!bytes) throw new HttpError(404, 'Fichier .fit COROS introuvable pour cette séance.');
  q.n++; await kvPut(env, 'coros_fit_quota', q, 2 * 86400);
  return unzipFirstFit(bytes);
}

/* ------------------------------------------------------------------ santé : VFC, FC de repos, sommeil */
const DATE_IN = /(\d{4})-?(\d{2})-?(\d{2})/;
/** Extrait des valeurs par jour d'une réponse COROS (structurée ou texte). */
export function perDay(data, text, fields) {
  const out = {};
  const arr = findArray(data) || [];
  for (const it of arr) {
    const d = String(pick(it, /^(date|day|happenDay|calendarDate|wakeUpDate|dateStr)$/i) || '').match(DATE_IN); if (!d) continue;
    const vals = {}; for (const [k, re] of Object.entries(fields)) { const v = pick(it, re.key); if (v != null && isFinite(+v)) vals[k] = +v; }
    mergeDay(out, `${d[1]}-${d[2]}-${d[3]}`, vals);
  }
  if (!Object.keys(out).length && text) {
    const parts = String(text).split(/(?=\b\d{4}-\d{2}-\d{2}\b)/);
    for (const p of parts) {
      const d = p.match(/^(\d{4})-(\d{2})-(\d{2})/); if (!d) continue;
      const vals = {}; for (const [k, re] of Object.entries(fields)) { const m = p.match(re.text); if (m) vals[k] = re.parse ? re.parse(m) : +m[1]; }
      mergeDay(out, `${d[1]}-${d[2]}-${d[3]}`, vals);
    }
  }
  return out;
}
export async function corosWellness(env, oldest, newest) {
  const days = {}; const errors = [];
  const end = newest; const start = iso(Math.max(Date.parse(oldest), Date.parse(newest) - 55 * DAY)); // 8 semaines suffisent pour la tendance
  const safe = async (part, fn) => { try { await fn(); } catch (e) { errors.push({ source: 'coros', part, message: e.message }); } };
  const tools = await client.tools(env);
  const merge = (o) => { for (const v of Object.values(o)) mergeDay(days, v.date, v); };
  if (tools.querySleepHrv) await safe('hrv', async () => {
    for (const [a, b] of chunks(start, end, 7)) {
      const res = await client.tool(env, 'querySleepHrv', argsFor(tools.querySleepHrv.schema, { startDate: compact(a), endDate: compact(b) }));
      merge(perDay(payload(res), payloadText(res), {
        hrv: { key: /^(avgHrv|averageHrv|hrvAvg|dailyAvg|avg|value|hrv)$/i, text: /(?:average|avg)[^\n]*?hrv[^\d\n]*(\d+(?:\.\d+)?)\s*ms|hrv[^\d\n]*(\d+(?:\.\d+)?)\s*ms/i, parse: (m) => +(m[1] || m[2]) },
        hrvLow: { key: /^(normalLow|baselineLow|rangeLow|low)$/i, text: /normal\s*range[^\d\n]*(\d+(?:\.\d+)?)/i },
        hrvHigh: { key: /^(normalHigh|baselineHigh|rangeHigh|high)$/i, text: /normal\s*range[^\d\n]*\d+(?:\.\d+)?\s*[-–~to]+\s*(\d+(?:\.\d+)?)/i },
      }));
    }
  });
  const rhrTool = tools.queryRestingHeartRate ? 'queryRestingHeartRate' : null;
  if (rhrTool) await safe('restingHr', async () => {
    const res = await client.tool(env, rhrTool, argsFor(tools[rhrTool].schema, { days: 56 }));
    merge(perDay(payload(res), payloadText(res), { restingHr: { key: /^(restingHr|restingHeartRate|rhr|value|hr)$/i, text: /(\d{2,3})\s*bpm/i } }));
  });
  const sleepTool = Object.keys(tools).find((n) => /^querySleep(Overview|Data)$/.test(n));
  if (sleepTool) await safe('sleep', async () => {
    for (const [a, b] of chunks(start, end, 14)) {
      const res = await client.tool(env, sleepTool, argsFor(tools[sleepTool].schema, { startDate: compact(a), endDate: compact(b) }));
      merge(perDay(payload(res), payloadText(res), {
        sleepScore: { key: /^(sleepScore|score)$/i, text: /sleep\s*score:\s*(\d+)/i },
        sleepH: { key: /^(sleepHours)$/i, text: /(?:daily|main)\s*sleep[^:\n]*:\s*(\d+)\s*h\s*(\d+)?/i, parse: (m) => Math.round((+m[1] + (+m[2] || 0) / 60) * 10) / 10 },
      }));
    }
  });
  return { days: Object.values(days).filter((d) => d.date >= start && d.date <= end).sort((x, y) => x.date.localeCompare(y.date)), errors };
}

export async function corosProfile(env) {
  const out = { source: 'coros' };
  try {
    const res = await client.tool(env, 'queryUserInfo', {}); const d = payload(res); const t = payloadText(res);
    const num = (re, tre) => { const v = pick(d, re); if (v != null && isFinite(+v)) return +v; const m = t.match(tre); return m ? parseFloat(m[1].replace(',', '.')) : null; };
    const h = num(/^(height|stature)$/i, /height[^\d\n]*(\d+(?:[.,]\d+)?)/i); if (h) out.heightCm = Math.round(h < 3 ? h * 100 : h);
    const w = num(/^(weight)$/i, /weight[^\d\n]*(\d+(?:[.,]\d+)?)/i); if (w) out.weightKg = Math.round((w > 400 ? w / 1000 : w) * 10) / 10;
    const b = pick(d, /^(birthday|birthDate|birth)$/i) || (t.match(/birth[^\d\n]*(\d{4}-?\d{2}-?\d{2})/i) || [])[1];
    if (b) { const m = String(b).match(DATE_IN); if (m) out.birthDate = `${m[1]}-${m[2]}-${m[3]}`; }
    const g = String(pick(d, /^(gender|sex)$/i) ?? (t.match(/gender[:\s]*(\w+)/i) || [])[1] ?? '');
    if (g) out.sex = /^(f|female|woman|1)$/i.test(g) ? 'F' : 'M';
  } catch (e) { out.profileError = e.message; }
  return out;
}
const num = (x) => (x != null && Number.isFinite(+x) && +x > 0 ? +x : null);
/** Cherche une clé (expression régulière) à n'importe quelle profondeur d'une réponse (profondeur 6 au plus). */
function deep(o, re, depth = 0) {
  if (!o || typeof o !== 'object' || depth > 6) return null;
  const v = pick(o, re); if (v != null && typeof v !== 'object') return v;
  for (const x of Object.values(o)) { const r = deep(x, re, depth + 1); if (r != null) return r; }
  return null;
}
const allureSec = (v) => { if (v == null) return null; if (typeof v === 'number') return v >= 120 && v <= 720 ? v : null;
  const m = String(v).match(/(\d{1,2})\s*[:'’]\s*(\d{2})/); if (m) return +m[1] * 60 + +m[2]; const n = parseFloat(String(v).replace(',', '.')); return n >= 120 && n <= 720 ? n : null; };
/** Niveau calculé par COROS (EvoLab, section « overview ») : VO2max, allure et FC au seuil. Champs lus par leur nom ou dans le
 *  texte, le format exact n'étant pas publié ; une valeur hors des bornes plausibles est ignorée. */
export function lireNiveauCoros(data, text) {
  const t = String(text || '');
  const num = (re, tre, lo, hi) => { let v = deep(data, re); if (v == null) { const m = t.match(tre); v = m ? m[1] : null; } const n = v == null ? NaN : parseFloat(String(v).replace(',', '.')); return n >= lo && n <= hi ? n : null; };
  const vo2max = num(/^vo2_?max$/i, /VO[₂2]\s*max[^\d\n]{0,30}(\d{2}(?:[.,]\d+)?)/i, 20, 95);
  let allure = allureSec(deep(data, /threshold.*pace|^lt.*pace$|^ltsp$/i));
  if (allure == null) { const m = t.match(/threshold\s*pace[^\d\n]{0,30}(\d{1,2}\s*[:'’]\s*\d{2})/i); allure = m ? allureSec(m[1]) : null; }
  const fc = num(/threshold.*(hr|heart)|^lthr$/i, /threshold\s*(?:heart\s*rate|hr)[^\d\n]{0,30}(\d{2,3})/i, 90, 220);
  return { vo2max, seuilAllure: allure, seuilFc: fc };
}
/** EvoLab (nouveau nom) ou l'ancien outil d'évaluation ; erreur lisible si aucun des deux n'existe. */
export async function corosNiveau(env) {
  const tools = await client.tools(env);
  const name = tools.queryEvoLab ? 'queryEvoLab' : tools.queryFitnessAssessmentOverview ? 'queryFitnessAssessmentOverview' : null;
  if (!name) return { source: 'coros', error: 'COROS ne propose pas l’outil d’évaluation de forme' };
  const res = await client.tool(env, name, name === 'queryEvoLab' ? argsFor(tools[name].schema, { section: 'overview' }) : {});
  return { source: 'coros', at: Date.now(), ...lireNiveauCoros(payload(res), payloadText(res)) };
}
export async function corosAssessment(env) {
  const res = await client.tool(env, 'queryFitnessAssessmentOverview', {});
  return { source: 'coros', data: payload(res), text: payloadText(res) };
}

/* ------------------------------------------------------------------ séances vers le calendrier COROS (expérimental) */
// La structure d'une séance (« course ») n'est publiée que dans le schéma de l'outil. On la construit à partir
// de ce schéma, puis on la valide avant tout envoi : rien n'est créé si un champ obligatoire reste inconnu.
const K = {
  name: /^(name|title|courseName|workoutName)$/i, desc: /desc|note|remark|overview|content$/i, sport: /sport/i,
  list: /section|step|exercise|segment|program|interval|course(List)?$|lap|block|detail/i,
  kind: /type|kind|intensity|phase|category/i, time: /time|duration|second/i, dist: /distance|meter|metre/i,
  reps: /repeat|times|rounds?|sets?|count/i, pace: /pace/i, hr: /heart|^hr/i, low: /low|min|from|start/i, high: /high|max|to|end/i,
};
const KIND_RE = { warmup: /warm|échauf/i, active: /active|train|work|main|interval|run|effort/i, recovery: /recover|rest|easy|jog/i, cooldown: /cool|retour/i };
function enumPick(p, re, fallback) { const e = p && p.enum; if (!e) return fallback; return e.find((x) => re.test(String(x))) ?? e.find((x) => String(x) === String(fallback)) ?? e[0]; }
function hasNestedList(item) {
  return !!(item && item.properties && Object.entries(item.properties).some(([k, sp]) => K.list.test(k) && sp && (sp.type === 'array' || sp.items)));
}
function buildValue(p, ctx, key, depth = 0) {
  if (!p || depth > 6) return undefined;
  const t = Array.isArray(p.type) ? p.type[0] : p.type || (p.properties ? 'object' : p.items ? 'array' : undefined);
  if (t === 'object') {
    const o = {};
    for (const [k, sp] of Object.entries(p.properties || {})) { const v = buildValue(sp, ctx, k, depth + 1); if (v !== undefined) o[k] = v; }
    return o;
  }
  if (t === 'array') {
    if (K.list.test(key) && ctx.steps) {
      // Bloc répété (travail + récupération × N) : imbriqué si le schéma le permet, sinon déroulé à plat.
      const nested = hasNestedList(p.items); const out = [];
      for (const s of ctx.steps) {
        if (s.kind === 'repeat' && Array.isArray(s.steps)) {
          if (nested) out.push(buildValue(p.items, { ...ctx, step: { ...s, kind: 'active' }, steps: s.steps }, 'item', depth + 1));
          else for (let i = 0; i < Math.min(s.reps || 1, 30); i++) for (const c of s.steps) out.push(buildValue(p.items, { ...ctx, step: c, steps: null }, 'item', depth + 1));
        } else out.push(buildValue(p.items, { ...ctx, step: s, steps: null }, 'item', depth + 1));
      }
      return out;
    }
    return undefined;
  }
  const s = ctx.step;
  if (K.name.test(key)) return s ? s.label : ctx.name;
  if (K.sport.test(key)) return t === 'string' ? enumPick(p, /run/i, 'running') : enumPick(p, /^1$/, 1);
  if (/date/i.test(key)) return ctx.date && (t === 'integer' ? +ctx.date : ctx.date);
  if (K.desc.test(key) && !s) return ctx.description;
  if (s) {
    const unit = ((p.description || '') + ' ' + key).toLowerCase();
    if (K.kind.test(key)) return t === 'string' ? enumPick(p, KIND_RE[s.kind] || /active/i, s.kind) : enumPick(p, /^1$/, { warmup: 1, active: 2, recovery: 3, cooldown: 4 }[s.kind] || 2);
    if (K.reps.test(key)) return s.reps || 1;
    if (K.pace.test(key) && s.paceLow) { const v = K.high.test(key) ? s.paceHigh : s.paceLow; return /min/.test(unit) && !/sec/.test(unit) ? Math.round(v / 6) / 10 : v; }
    if (K.hr.test(key) && s.hrHigh) return K.low.test(key) ? s.hrLow : s.hrHigh;
    if (K.dist.test(key) && s.distanceM) return /km|kilom/.test(unit) ? s.distanceM / 1000 : /cm|centi/.test(unit) ? s.distanceM * 100 : s.distanceM;
    if (K.time.test(key) && s.durationS) return /milli|\bms\b/.test(unit) ? s.durationS * 1000 : /minute/.test(unit) ? Math.round(s.durationS / 6) / 10 : s.durationS;
  }
  return undefined;
}
export function validate(value, p, path = 'course', issues = []) {
  if (!p) return issues;
  const t = Array.isArray(p.type) ? p.type : p.type ? [p.type] : null;
  if (value === undefined) return issues;
  const actual = Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value === 'number' ? (Number.isInteger(value) ? 'integer' : 'number') : typeof value;
  if (t && !t.includes(actual) && !(actual === 'integer' && t.includes('number'))) issues.push(`${path} : type ${actual} au lieu de ${t.join('/')}`);
  if (p.enum && !p.enum.some((e) => e === value)) issues.push(`${path} : valeur ${JSON.stringify(value)} hors liste`);
  if (typeof value === 'number') { if (p.minimum != null && value < p.minimum) issues.push(`${path} < ${p.minimum}`); if (p.maximum != null && value > p.maximum) issues.push(`${path} > ${p.maximum}`); }
  if (actual === 'object') {
    for (const r of p.required || []) if (value[r] === undefined) issues.push(`${path}.${r} : obligatoire, valeur inconnue`);
    for (const [k, sp] of Object.entries(p.properties || {})) validate(value[k], sp, `${path}.${k}`, issues);
  }
  if (actual === 'array') { if (p.minItems && value.length < p.minItems) issues.push(`${path} : au moins ${p.minItems} éléments`); value.forEach((v, i) => validate(v, p.items, `${path}[${i}]`, issues)); }
  return issues;
}
export function buildWorkoutArgs(schema, session) {
  const props = (schema && schema.properties) || {};
  const ctx = { name: session.name, description: session.description, date: compact(session.date), steps: session.steps };
  const args = {};
  for (const [k, p] of Object.entries(props)) { const v = /^date$/i.test(k) ? (p.type === 'integer' ? +ctx.date : ctx.date) : buildValue(p, ctx, k); if (v !== undefined) args[k] = v; }
  const issues = validate(args, { ...schema, type: 'object' }, 'arguments');
  return { args, issues };
}
export async function corosPushWorkouts(env, sessions, dryRun) {
  const schema = await toolSchema(env, 'createScheduledWorkout');
  if (!schema) throw new HttpError(501, 'Ton compte COROS ne propose pas encore l’outil createScheduledWorkout.');
  const today = iso(Date.now()), max = iso(Date.now() + 90 * DAY);
  const results = [];
  for (const s of sessions.slice(0, 21)) {
    if (!s || !s.date || s.date < today || s.date > max) { results.push({ date: s && s.date, ok: false, error: 'Date hors de la fenêtre COROS (aujourd’hui à J+90).' }); continue; }
    const { args, issues } = buildWorkoutArgs(schema, s);
    if (issues.length) { results.push({ date: s.date, ok: false, issues, args }); continue; }
    if (dryRun) { results.push({ date: s.date, ok: true, dryRun: true, args }); continue; }
    try { const res = await client.tool(env, 'createScheduledWorkout', args); results.push({ date: s.date, ok: true, message: payloadText(res).slice(0, 300) }); }
    catch (e) { results.push({ date: s.date, ok: false, error: e.message }); }
  }
  return { results, schema: results.some((r) => r.issues) ? schema : undefined };
}
