// Faux Garmin (API personnelle) et faux COROS (OAuth + MCP) pour tester tout le circuit en local.
// Usage : node scripts/e2e/mock-upstream.mjs [port]   → Garmin sur /garmin, COROS sur /coros
import http from 'node:http';
import zlib from 'node:zlib';
import { encodeFit, syntheticRun } from './fit.mjs';

const PORT = +(process.argv[2] || 8790); const BASE = `http://127.0.0.1:${PORT}`;
const DAY = 86400000; const today = Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate());
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const jwt = () => { const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'); return `${b({ alg: 'none' })}.${b({ exp: Math.floor(Date.now() / 1000) + 86400 })}.x`; };
function zip(name, data) {
  const raw = zlib.deflateRawSync(data); const nb = Buffer.from(name);
  const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(raw.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(nb.length, 26);
  const cd = Buffer.alloc(46); cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(8, 10); cd.writeUInt32LE(raw.length, 20); cd.writeUInt32LE(data.length, 24); cd.writeUInt16LE(nb.length, 28);
  const eocd = Buffer.alloc(22); eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(1, 8); eocd.writeUInt16LE(1, 10); eocd.writeUInt32LE(46 + nb.length, 12); eocd.writeUInt32LE(30 + nb.length + raw.length, 16);
  return Buffer.concat([lh, nb, raw, cd, nb, eocd]);
}
// 90 jours de sorties : footings, une séance et une sortie longue par semaine.
// 400 jours : 90 derniers jours partagés entre Garmin et COROS, avant cela COROS seulement (concours sur 12 mois).
const RUNS = []; for (let k = 400; k >= 1; k -= 1) {
  const t = today - k * DAY + 6.5 * 3600e3; const dow = new Date(t).getUTCDay();
  if (dow === 2 || dow === 5) continue;
  const km = dow === 0 ? 18 + (k % 3) * 2 : dow === 3 ? 12 : 8 + (k % 4); const pace = dow === 3 ? 270 : dow === 0 ? 315 : 320 - (k % 5) * 3;
  RUNS.push({ id: 7000000 + k, k, t, km, pace, dow, coros: k > 90 || k % 2 === 0 });
}
// vélo (mardi, Garmin et COROS : même séance vue deux fois) et natation (vendredi, COROS) sur les 60 derniers jours
const OTHERS = []; for (let k = 60; k >= 1; k -= 1) {
  const t = today - k * DAY + 17 * 3600e3; const dow = new Date(t).getUTCDay();
  if (dow === 2) OTHERS.push({ id: 8000000 + k, t, sport: 'bike', km: 42, sec: 5400, hr: 128 });
  if (dow === 5) OTHERS.push({ id: 8000000 + k, t, sport: 'swim', km: 2, sec: 2700, hr: null });
  if (dow === 6 && k % 14 < 7) OTHERS.push({ id: 8100000 + k, t: t - 9 * 3600e3, sport: 'hike', km: 14, sec: 16200, hr: 108 });
}
const LABEL = (r) => '48128458043' + String(r.id).padStart(7, '0'); // 18 chiffres, comme les vrais identifiants COROS
const runOf = (id) => RUNS.find((r) => String(r.id) === String(id) || 'C' + r.id === String(id) || LABEL(r) === String(id));
const fitZip = (r) => zip(`${r.id}_ACTIVITY.fit`, encodeFit(syntheticRun(r.t, r.km, r.pace, r.id)));
const send = (res, status, body, type = 'application/json') => { res.writeHead(status, { 'Content-Type': type }); res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)); };
const readBody = (req) => new Promise((ok) => { const c = []; req.on('data', (d) => c.push(d)); req.on('end', () => ok(Buffer.concat(c).toString())); });

const COROS_TOOLS = [
  { name: 'querySportRecords', inputSchema: { type: 'object', properties: { startDate: { type: 'string' }, endDate: { type: 'string' }, limit: { type: 'integer', maximum: 100 } } } },
  { name: 'queryActivityFitFileDownloadUrls', inputSchema: { type: 'object', properties: { labelId: { type: 'string' }, sportType: { type: 'integer' } } } },
  { name: 'querySleepHrv', inputSchema: { type: 'object', properties: { startDate: { type: 'string' }, endDate: { type: 'string' } } } },
  { name: 'queryRestingHeartRate', inputSchema: { type: 'object', properties: { days: { type: 'integer' } } } },
  { name: 'queryUserInfo', inputSchema: { type: 'object', properties: {} } },
  { name: 'queryFitnessAssessmentOverview', inputSchema: { type: 'object', properties: {} } },
  { name: 'createScheduledWorkout', inputSchema: { type: 'object', required: ['date', 'course'], properties: { date: { type: 'string' }, course: { type: 'object', required: ['name', 'sportType', 'sections'], properties: {
    name: { type: 'string' }, sportType: { type: 'integer', enum: [1, 2, 5] }, description: { type: 'string' },
    sections: { type: 'array', minItems: 1, items: { type: 'object', required: ['sectionType'], properties: { sectionType: { type: 'string', enum: ['warmup', 'training', 'rest', 'cooldown'] }, repeat: { type: 'integer' }, durationSeconds: { type: 'integer' }, distanceMeters: { type: 'integer' }, paceLow: { type: 'integer' }, paceHigh: { type: 'integer' } } } } } } } } },
];
const created = [];
// progression propre à chaque coureur : 1er connecté +10 %, 2e +4 %, 3e +7 %…
const GAIN = [0.10, 0.04, 0.07];
const paceFor = (r, who) => r.pace / (1 + GAIN[(who - 1) % GAIN.length] * (1 - r.k / 400));
let AUTHS = 0;
function corosTool(name, args, who = 1) {
  const ymd = (s) => `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
  if (name === 'querySportRecords') {
    const a = Date.parse(ymd(args.startDate) + 'T00:00:00Z'), b = Date.parse(ymd(args.endDate) + 'T23:59:59Z');
    // format réel constaté sur un compte COROS (28/10/2026) : texte ré-encodé en chaîne JSON, LabelId à 18 chiffres
    const list = [...RUNS.filter((r) => r.coros && r.t >= a && r.t <= b), ...OTHERS.filter((o) => o.t >= a && o.t <= b)].sort((x, y) => y.t - x.t).slice(0, args.limit || 20);
    const hms = (sec) => { const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s2 = Math.round(sec % 60); return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s2).padStart(2, '0'); };
    const pc = (r) => paceFor(r, who);
    const text = `Sport Records — ${iso(a)} to ${iso(b)} (${list.length} records)\n========================\n\n` + list.map((r, i) => r.sport ? `${i + 1}. ${({ bike: 'Road Bike', swim: 'Pool Swim', hike: 'Hike' })[r.sport]} — ${iso(r.t)}\n   Time Window: startTimestamp=${Math.round(r.t / 1000)} | endTimestamp=${Math.round(r.t / 1000 + r.sec)}\n   Duration: ${hms(r.sec)} | Distance: ${r.sport === 'swim' ? r.km * 1000 + ' m' : r.km.toFixed(2) + ' km'}${r.hr ? `\n   Avg HR: ${r.hr} bpm` : ''}\n   LabelId: ${'58128458043' + String(r.id).padStart(7, '0')} | SportType: ${({ bike: 200, swim: 300, hike: 104 })[r.sport]}` : `${i + 1}. Outdoor Run — ${iso(r.t)}\n   Location: Bruxelles Course\n   Start Coordinates: 50.847000, 4.422000\n   Time Window: startTimestamp=${Math.round(r.t / 1000)} | endTimestamp=${Math.round(r.t / 1000 + r.km * pc(r))}\n   Duration: ${hms(r.km * pc(r))} | Distance: ${r.km.toFixed(2)} km\n   Average Pace: ${hms(pc(r))} /km | Avg HR: 148 bpm | Calories: 600 kcal\n   LabelId: ${LABEL(r)} | SportType: 100`).join('\n\n');
    return { content: [{ type: 'text', text: JSON.stringify(text) }] };
  }
  if (name === 'queryActivityFitFileDownloadUrls') return { content: [{ type: 'text', text: `File: ${BASE}/coros/fit/${args.labelId}.zip` }] };
  if (name === 'querySleepHrv') { const a = Date.parse(ymd(args.startDate) + 'T00:00:00Z'), b = Date.parse(ymd(args.endDate) + 'T00:00:00Z'); let t = ''; for (let x = a; x <= b; x += DAY) t += `${iso(x)}\nAverage HRV: ${x > today - 6 * DAY ? 44 + (x / DAY) % 3 : 56 + (x / DAY) % 7} ms\nNormal Range: 50-64 ms\n\n`; return { content: [{ type: 'text', text: t }] }; }
  if (name === 'queryRestingHeartRate') { let t = 'Resting Heart Rate\n'; for (let i = args.days || 7; i >= 0; i--) t += `${iso(today - i * DAY)}: ${i < 6 ? 49 : 45} bpm\n`; return { content: [{ type: 'text', text: t }] }; }
  if (name === 'queryUserInfo') return { content: [{ type: 'text', text: 'Height: 178 cm\nWeight: 64.0 kg\nBirthday: 1996-03-02\nGender: Male' }] };
  if (name === 'queryFitnessAssessmentOverview') return { content: [{ type: 'text', text: 'Fitness Assessment\nVO2max: 63\nRunning Performance: 101%\nThreshold Pace: 3:38 /km\nRace Predictor\n5K: 16:20\n10K: 34:05\nHalf Marathon: 1:15:40\nMarathon: 2:39:50' }] };
  if (name === 'createScheduledWorkout') { created.push(args); return { content: [{ type: 'text', text: `Workout scheduled on ${args.date}.` }] }; }
  return { isError: true, content: [{ type: 'text', text: 'unknown tool' }] };
}

import fs from 'node:fs';
const PLANETE = fs.readFileSync(new URL('../../app/test/fixtures/sart-tilman.pmtiles', import.meta.url)); let PLAGES = 0;
// PNG Terrarium : altitude = R×256 + G + B/256 − 32768 ; colline de 300 m centrée sur Sart-Tilman
function crc32(b) { let c, t = crc32.t; if (!t) { t = crc32.t = new Int32Array(256); for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } } c = -1; for (const x of b) c = t[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }
function chunk(type, data) { const l = Buffer.alloc(4); l.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(td)); return Buffer.concat([l, td, c]); }
function reliefPng(z, x, y) {
  const raw = Buffer.alloc(256 * (256 * 3 + 1)); const n = 256 * 2 ** z; const cx = ((5.58 + 180) / 360) * n, la = 50.578 * Math.PI / 180, cy = (0.5 - Math.log(Math.tan(Math.PI / 4 + la / 2)) / (2 * Math.PI)) * n; const sg = 6e-5 * n; // écart-type ≈ 1,5 km : une vraie colline (ombrage et courbes visibles)
  for (let j = 0; j < 256; j++) { raw[j * 769] = 0; for (let i = 0; i < 256; i++) { const X = x * 256 + i, Y = y * 256 + j; const h = 150 + 300 * Math.exp(-(((X - cx) ** 2 + (Y - cy) ** 2) / (2 * sg ** 2))) + 32768; const o = j * 769 + 1 + i * 3; raw[o] = Math.floor(h / 256); raw[o + 1] = Math.floor(h) % 256; raw[o + 2] = Math.floor((h % 1) * 256); } }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(256, 0); ihdr.writeUInt32BE(256, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
http.createServer(async (req, res) => {
  const u = new URL(req.url, BASE); const p = u.pathname; const body = req.method === 'POST' ? await readBody(req) : '';
  try {
    // ---------- Garmin
    if (p === '/garmin/personalapitoken-service/personal-api/personal-api-key/token') return req.headers.authorization === 'ApiKey test-garmin-key-0123' ? send(res, 200, jwt(), 'text/plain') : send(res, 401, '');
    if (p.startsWith('/garmin/') && !/^Bearer /.test(req.headers.authorization || '')) return send(res, 401, '');
    if (p === '/garmin/activitylist-service/activities/search/activities') {
      const a = Date.parse(u.searchParams.get('startDate') + 'T00:00:00Z'), b = Date.parse(u.searchParams.get('endDate') + 'T23:59:59Z'); const s = +u.searchParams.get('start'), l = +u.searchParams.get('limit');
      const runs = RUNS.filter((r) => !r.coros && r.t >= a && r.t <= b).map((r) => ({ t: r.t, j: ({ activityId: r.id, activityName: r.dow === 0 ? 'Sortie longue' : r.dow === 3 ? 'Seuil' : 'Footing', activityType: { typeKey: 'running' },
        startTimeGMT: new Date(r.t).toISOString().slice(0, 19).replace('T', ' '), distance: r.km * 1000, duration: r.km * r.pace, movingDuration: r.km * r.pace, averageHR: 147, maxHR: 168, elevationGain: 35, startLatitude: 50.6326, startLongitude: 5.5797 }) }));
      const oth = OTHERS.filter((o) => o.sport === 'bike' && o.t >= a && o.t <= b).map((o) => ({ t: o.t, j: { activityId: o.id, activityName: 'Vélo', activityType: { typeKey: 'road_biking' }, startTimeGMT: new Date(o.t).toISOString().slice(0, 19).replace('T', ' '), distance: o.km * 1000, duration: o.sec, movingDuration: o.sec, averageHR: o.hr, maxHR: 150 } }));
      const list = [...runs, ...oth].sort((x, y) => y.t - x.t).slice(s, s + l).map((x) => x.j);
      
      return send(res, 200, list);
    }
    let m = p.match(/^\/garmin\/download-service\/files\/activity\/(\d+)$/); if (m) { const r = runOf(m[1]); return r ? send(res, 200, fitZip(r), 'application/zip') : send(res, 404, ''); }
    m = p.match(/^\/garmin\/hrv-service\/hrv\/daily\/([\d-]+)\/([\d-]+)$/);
    if (m) { const out = []; for (let x = Date.parse(m[1]); x <= Date.parse(m[2]); x += DAY) out.push({ calendarDate: iso(x), lastNightAvg: 57 + (x / DAY) % 6, weeklyAvg: 58, status: 'BALANCED', baseline: { balancedLow: 50, balancedUpper: 65 } }); return send(res, 200, { hrvSummaries: out }); }
    if (p === '/garmin/usersummary-service/v2/dailysummaries') { const out = []; for (let x = Date.parse(u.searchParams.get('startDate')); x <= Date.parse(u.searchParams.get('endDate')); x += DAY) out.push({ calendarDate: iso(x), heartRate: { restingValue: 45 + (x / DAY) % 2 } }); return send(res, 200, out); }
    if (p === '/garmin/sleep-service/sleep/dailySleepSummariesByDate') { const out = []; for (let x = Date.parse(u.searchParams.get('startDate')); x <= Date.parse(u.searchParams.get('endDate')); x += DAY) out.push({ calendarDate: iso(x), sleepTimeSeconds: 27000 + (x / DAY % 4) * 900, sleepScores: { overall: { value: 78 } } }); return send(res, 200, out); }
    if (p === '/garmin/userprofile-service/userprofile/settings') return send(res, 200, { userData: { gender: 'MALE', weight: 64000, height: 178, birthDate: '1996-03-02' } });
    if (p === '/garmin/biometric-service/heartRateZones/v2') return send(res, 200, [{ sport: 'RUNNING', maxHeartRateUsed: 195, restingHeartRateUsed: 45 }]);
    // ---------- COROS
    if (p === '/coros/.well-known/openid-configuration') return send(res, 200, { issuer: BASE + '/coros' });
    if (p === '/coros/connect/register') return send(res, 201, { client_id: 'mock-client' });
    if (p === '/coros/oauth2/authorize') { const r = new URL(u.searchParams.get('redirect_uri')); r.searchParams.set('code', 'mock-code'); r.searchParams.set('state', u.searchParams.get('state')); res.writeHead(302, { Location: r.toString() }); return res.end(); }
    if (p === '/coros/oauth2/token') { const f = new URLSearchParams(body); const n = f.get('grant_type') === 'refresh_token' ? f.get('refresh_token').split('-').pop() : ++AUTHS; return send(res, 200, { access_token: 'mock-access-' + n, refresh_token: 'mock-refresh-' + n, expires_in: 3600 }); }
    if (p === '/coros/mcp') {
      const who = +((req.headers.authorization || '').match(/^Bearer mock-access-(\d+)$/) || [])[1]; if (!who) return send(res, 401, '');
      const msg = JSON.parse(body);
      let result = msg.method === 'tools/list' ? { tools: COROS_TOOLS } : msg.method === 'tools/call' ? corosTool(msg.params.name, msg.params.arguments || {}, who) : {};
      // comme le vrai serveur : chaque texte est ré-encodé en chaîne JSON
      if (result.content) result = { ...result, content: result.content.map((c) => c.type === 'text' && !/^"/.test(c.text) ? { ...c, text: JSON.stringify(c.text) } : c) };
      return send(res, 200, `event: message\ndata: ${JSON.stringify({ jsonrpc: '2.0', id: msg.id, result })}\n\n`, 'text/event-stream');
    }
    m = p.match(/^\/coros\/fit\/(\d{18}|C\d+)\.zip$/); if (m) { const r = runOf(m[1]); return r ? send(res, 200, fitZip(r), 'application/zip') : send(res, 404, ''); }
    // ---------- OpenStreetMap : Overpass (parcours) et Nominatim (lieux)
    if (p === '/overpass') {
      const q = decodeURIComponent(new URLSearchParams(body).get('data') || '');
      if (/out tags bb/.test(q)) {
        const bike = /bicycle/.test(q);
        return send(res, 200, { elements: [
          { type: 'relation', id: bike ? 9001 : 7001, tags: { type: 'route', route: bike ? 'bicycle' : 'hiking', name: bike ? 'Boucle cyclable des Fagnes' : 'Promenade du Bois de Kinkempois', network: 'lwn', distance: '7.4', roundtrip: 'yes' }, bounds: { minlat: 50.60, minlon: 5.56, maxlat: 50.62, maxlon: 5.59 } },
          { type: 'relation', id: 7002, tags: { type: 'route', route: 'hiking', name: 'GR 5', network: 'iwn' }, bounds: { minlat: 45, minlon: 5, maxlat: 52, maxlon: 7 } },
        ] });
      }
      // tracé : trois chemins dans le désordre, dont un à l'envers
      const way = (pts) => ({ type: 'way', geometry: pts.map(([lat, lon]) => ({ lat, lon })) });
      const ways3 = [way([[50.61, 5.57], [50.615, 5.575]]), way([[50.62, 5.58], [50.615, 5.575]]), way([[50.605, 5.565], [50.61, 5.57]])];
      const many = q.match(/relation\(id:([\d,]+)\)/);
      if (many) return send(res, 200, { elements: many[1].split(',').map((id) => ({ type: 'relation', id: +id, members: ways3.map((w) => ({ type: 'way', ...w })) })) });
      return send(res, 200, { elements: [way([[50.61, 5.57], [50.615, 5.575]]), way([[50.62, 5.58], [50.615, 5.575]]), way([[50.605, 5.565], [50.61, 5.57]])] });
    }
    // ---------- Waymarked Trails (liste par zone en Web Mercator, détails avec tracé)
    m = p.match(/^\/wmt\/(hiking|cycling|mtb)\/api\/v1\/list\/by_area$/);
    if (m) {
      const site = m[1]; if (site === 'mtb') return send(res, 200, { results: [] });
      // autour de Spa : une trentaine de parcours (boucles une fois sur deux, longueurs variées), pour éprouver les filtres
      const bb = (u.searchParams.get('bbox') || '').split(',').map(Number);
      if (site === 'hiking' && bb[0] > 625000) return send(res, 200, { results: Array.from({ length: 30 }, (_, i) => ({ type: 'relation', id: 8000 + i, name: `Promenade de Spa ${i + 1}`, group: i % 7 === 0 ? 'REG' : 'LOC' })) });
      return send(res, 200, { results: site === 'cycling' ? [{ type: 'relation', id: 9001, name: 'Boucle cyclable des Fagnes', group: 'LOC' }] : [{ type: 'relation', id: 7002, ref: 'GR 5', name: 'GR 5', group: 'INT' }, { type: 'relation', id: 7001, name: 'Promenade du Bois de Kinkempois', group: 'LOC' }] });
    }
    m = p.match(/^\/wmt\/(hiking|cycling|mtb)\/api\/v1\/details\/relation\/(\d+)$/);
    if (m) {
      const R = 6378137; const merc = ([lat, lon]) => [lon * Math.PI * R / 180, Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) * R];
      const line = (pts) => ({ geometry: { type: 'LineString', coordinates: pts.map(merc) } });
      const id = +m[2];
      if (id >= 8000 && id < 8100) {
        // boucle (id pair) ou aller simple, de 0,3 à 40 km ; réponse un peu lente comme le vrai service
        const i = id - 8000; const km = i === 5 ? 0.3 : 1 + ((i * 7) % 40); const r = km / 6.3 / 111; const c = [50.49 + (i % 5) * 0.01, 5.86 + (i % 6) * 0.01];
        const pts = Array.from({ length: 13 }, (_, k) => { const a = (k / 12) * (i % 2 === 0 ? 2 * Math.PI : Math.PI); return [c[0] + r * Math.sin(a), c[1] + (r / 0.64) * Math.cos(a)]; });
        await new Promise((ok) => setTimeout(ok, 150 + (i % 4) * 100));
        return send(res, 200, { type: 'relation', id, name: `Promenade de Spa ${i + 1}`, route: { length: km * 1000, main: [{ ways: [line(pts)] }] } });
      }
      const ways = [line([[50.61, 5.57], [50.615, 5.575]]), line([[50.62, 5.58], [50.615, 5.575]]), line([[50.605, 5.565], [50.61, 5.57]])];
      return send(res, 200, { type: 'relation', id: +m[2], name: 'Parcours', bbox: [...merc([50.605, 5.565]), ...merc([50.62, 5.58])], route: { length: 2010, main: [{ ways }] } });
    }
    // BRouter : relie les points de passage en ligne droite (8 points par côté), longueur = 1,35 × vol d'oiseau
    if (p === '/brouter') {
      const ll = (u.searchParams.get('lonlats') || '').split('|').map((x) => x.split(',').map(Number));
      const hv = (a, b) => { const r = Math.PI / 180, dp = (b[1] - a[1]) * r, dl = (b[0] - a[0]) * r; const h = Math.sin(dp / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dl / 2) ** 2; return 2 * 6371 * Math.asin(Math.sqrt(h)); };
      let km = 0; const co = [];
      for (let i = 1; i < ll.length; i++) { km += hv(ll[i - 1], ll[i]); for (let k = 0; k < 8; k++) { const f = k / 8; co.push([ll[i - 1][0] + (ll[i][0] - ll[i - 1][0]) * f, ll[i - 1][1] + (ll[i][1] - ll[i - 1][1]) * f, 300 + 20 * Math.sin(co.length / 3)]); } }
      co.push([...ll[ll.length - 1], 300]);
      return send(res, 200, { type: 'FeatureCollection', features: [{ type: 'Feature', properties: { 'track-length': String(Math.round(km * 1.35 * 1000)), 'filtered ascend': '85' }, geometry: { type: 'LineString', coordinates: co } }] });
    }
    if (p === '/elevation') { const n = (u.searchParams.get('latitude') || '').split(',').length; return send(res, 200, { elevation: Array.from({ length: n }, (_, i) => 200 + Math.round(60 * Math.sin((i / Math.max(1, n - 1)) * Math.PI))) }); }
    if (p === '/nominatim') return send(res, 200, /introuvable/i.test(u.searchParams.get('q') || '') ? [] : /^spa$/i.test(u.searchParams.get('q') || '') ? [{ lat: '50.4920', lon: '5.8640', display_name: 'Spa, Liège, Belgique' }] : [{ lat: '50.6326', lon: '5.5797', display_name: 'Liège, Wallonie, Belgique' }]);
    // carte du monde (l'échantillon de Sart-Tilman) lue par plages d'octets, et relief synthétique (colline de 300 m)
    if (p.startsWith('/planete/')) {
      const m2 = /^bytes=(\d+)-(\d+)$/.exec(req.headers.range || ''); if (!m2) return send(res, 416, '');
      const a = +m2[1], b = Math.min(+m2[2], PLANETE.length - 1); PLAGES++;
      res.writeHead(206, { 'Content-Type': 'application/octet-stream', 'Content-Range': `bytes ${a}-${b}/${PLANETE.length}`, 'Content-Length': b - a + 1 }); return res.end(PLANETE.subarray(a, b + 1));
    }
    m = p.match(/^\/relief\/(\d+)\/(\d+)\/(\d+)\.png$/);
    if (m) return send(res, 200, reliefPng(+m[1], +m[2], +m[3]), 'image/png');
    if (p === '/_plages') return send(res, 200, { n: PLAGES });
    if (p === '/_created') return send(res, 200, created);
    send(res, 404, 'mock: ' + p, 'text/plain');
  } catch (e) { send(res, 500, String(e), 'text/plain'); }
}).listen(PORT, '127.0.0.1', () => console.log(`mock upstream ${BASE} · ${RUNS.length} sorties`));
