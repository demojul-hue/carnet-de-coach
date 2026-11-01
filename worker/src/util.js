// Outils partagés par les connecteurs.

export class HttpError extends Error {
  constructor(status, message, detail) { super(message); this.status = status; this.detail = detail; }
}

const MEM = new Map(); // stockage en mémoire quand l'espace KV n'est pas lié (tests, essais)
export async function kvGet(env, k) {
  if (env.KV) { const v = await env.KV.get(k); return v ? JSON.parse(v) : null; }
  const e = MEM.get(k); if (!e) return null; if (e.exp && e.exp < Date.now()) { MEM.delete(k); return null; } return e.v;
}
// Offre gratuite Cloudflare : 1000 écritures KV par jour. Quand la limite est atteinte, une copie de cache (avec durée de vie)
// est simplement sautée ; une vraie donnée renvoie une erreur 503 lisible (les données restent sur le téléphone).
export const QUOTA_MSG = 'Le serveur a atteint sa limite d’écritures du jour (offre gratuite Cloudflare) : réessaie demain. Tes données restent sur ton téléphone.';
export const isQuota = (e) => /limit exceeded|too many requests|429/i.test(String(e && e.message));
export async function kvPut(env, k, v, ttlSeconds) {
  if (env.KV) {
    try { return await env.KV.put(k, JSON.stringify(v), ttlSeconds ? { expirationTtl: Math.max(60, Math.round(ttlSeconds)) } : undefined); }
    catch (e) { if (!isQuota(e)) throw e; console.warn(JSON.stringify({ evt: 'kv-quota', cache: !!ttlSeconds })); if (ttlSeconds && !/^(u:[^:]+:)?(login:|link:|coros_pkce_|wa:|sess:|garmin_token|recovh:)/.test(k)) return; throw new HttpError(503, QUOTA_MSG); }
  }
  MEM.set(k, { v, exp: ttlSeconds ? Date.now() + ttlSeconds * 1000 : 0 });
}
export async function kvDel(env, k) { if (env.KV) return env.KV.delete(k); MEM.delete(k); }
export function _resetMemory() { MEM.clear(); }

export const enc = new TextEncoder();
export const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const rand = (n = 32) => b64url(crypto.getRandomValues(new Uint8Array(n)));
export async function sha256b64url(text) { return b64url(await crypto.subtle.digest('SHA-256', enc.encode(text))); }

/** Lit la date d'expiration (ms) d'un jeton JWT, sans vérifier la signature. */
export function jwtExp(token) {
  try {
    const part = String(token).split('.')[1]; if (!part) return null;
    const json = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '=')));
    return json.exp ? json.exp * 1000 : null;
  } catch (e) { return null; }
}

/** Comparaison à durée constante (code d'accès). */
export function safeEqual(a, b) {
  a = String(a || ''); b = String(b || ''); let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}

/* ---------- dates */
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const DAY = 86400000;
export const iso = (t) => new Date(t).toISOString().slice(0, 10);
export const compact = (d) => String(d).replace(/-/g, '');
/** Découpe [oldest, newest] (AAAA-MM-JJ) en fenêtres d'au plus `days` jours. */
export function chunks(oldest, newest, days) {
  const out = []; let a = Date.parse(oldest + 'T00:00:00Z'); const end = Date.parse(newest + 'T00:00:00Z');
  while (a <= end) { const b = Math.min(end, a + (days - 1) * DAY); out.push([iso(a), iso(b)]); a = b + DAY; }
  return out;
}

/* ---------- objets aux formes incertaines */
export const dig = (o, path) => path.split('.').reduce((x, k) => (x == null ? undefined : x[k]), o);
export const pick = (o, re) => { if (!o || typeof o !== 'object') return null; for (const [k, v] of Object.entries(o)) if (re.test(k) && v != null && v !== '') return v; return null; };
/** Premier tableau d'objets trouvé dans une réponse (profondeur limitée). */
export function findArray(o, depth = 0) {
  if (!o || depth > 5) return null;
  if (Array.isArray(o)) return o.length && typeof o[0] === 'object' ? o : (o.length ? null : o);
  if (typeof o !== 'object') return null;
  for (const v of Object.values(o)) { const a = findArray(v, depth + 1); if (a && a.length) return a; }
  for (const v of Object.values(o)) { const a = findArray(v, depth + 1); if (a) return a; }
  return null;
}
/** Convertit secondes, millisecondes, AAAAMMJJ, AAAAMMJJhhmmss ou texte ISO en millisecondes. */
export function toMs(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'string' && /^\d{14}$/.test(v)) return Date.UTC(+v.slice(0, 4), +v.slice(4, 6) - 1, +v.slice(6, 8), +v.slice(8, 10), +v.slice(10, 12), +v.slice(12, 14));
  if (typeof v === 'string' && /^\d{8}$/.test(v)) return Date.UTC(+v.slice(0, 4), +v.slice(4, 6) - 1, +v.slice(6, 8));
  if (typeof v === 'string' && !/^\d+(\.\d+)?$/.test(v)) { const t = Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(v) ? v : v.replace(' ', 'T') + 'Z'); return isNaN(t) ? null : t; }
  const n = +v; if (!isFinite(n)) return null;
  if (n > 1e12) return n; if (n > 1e9) return n * 1000; if (n > 19000000 && n < 30000000) return toMs(String(Math.round(n)));
  return null;
}
/** Bornes plausibles par sport : vitesse (m/s), vitesse typique, distance (m), durée (s). */
const PLAUSIBLE = {
  run: { v: [1.5, 7], ref: 3.3, d: [400, 120000], t: [120, 36000] },
  bike: { v: [2, 20], ref: 8, d: [1000, 400000], t: [300, 72000] },
  swim: { v: [0.3, 2.5], ref: 0.9, d: [100, 25000], t: [120, 36000] },
  hike: { v: [0.15, 2.5], ref: 1.1, d: [500, 80000], t: [600, 86400] },
};
/** Choisit les unités qui donnent une vitesse plausible pour le sport (course : 1,5 à 7 m/s). */
export function plausible(dist, dur, sport = 'run') {
  if (!dist || !dur) return null; let best = null; const B = PLAUSIBLE[sport] || PLAUSIBLE.run;
  for (const dm of [1, 1000, 0.01, 0.1, 0.001]) for (const tm of [1, 0.001, 0.01, 60]) {
    const d = dist * dm, t = dur * tm, v = d / t;
    if (v > B.v[0] && v < B.v[1] && d >= B.d[0] && d <= B.d[1] && t >= B.t[0] && t <= B.t[1]) {
      const score = Math.abs(Math.log(v / B.ref)) + (dm === 1 ? 0 : 0.05) + (tm === 1 ? 0 : 0.05);
      if (!best || score < best.score) best = { d, t, score };
    }
  }
  return best && { d: best.d, t: best.t };
}
/** Vélo, natation ou randonnée d'après un code ou un nom d'activité (Garmin, COROS, intervals.icu) ; null sinon.
 *  La marche simple reste écartée. */
export function otherSport(name, code = null) {
  if (code === 104 || code === 105) return 'hike'; // COROS : randonnée, alpinisme
  if (code != null && code >= 200 && code < 300) return 'bike';
  if (code != null && code >= 300 && code < 400) return 'swim';
  const s = String(name || '');
  if (/hik|randonn|mountaineer|alpinis|caminhada|wandel/i.test(s)) return 'hike';
  if (/swim|natation|nage|piscine|pool|open.?water|eau libre|natação|zwem/i.test(s)) return 'swim';
  if (/cycl|bik|ride|v[ée]lo|gravel|mtb|vtt|spinning|fiets|ciclismo|bicicleta/i.test(s)) return 'bike';
  return null;
}
/** "1:02:03", "62:03" ou "45 min" → secondes. */
export function hmsToSec(s) {
  if (s == null) return null; s = String(s).trim();
  let m = s.match(/^(\d+):(\d{2}):(\d{2})$/); if (m) return +m[1] * 3600 + +m[2] * 60 + +m[3];
  m = s.match(/^(\d+):(\d{2})$/); if (m) return +m[1] * 60 + +m[2];
  m = s.match(/(\d+)\s*h\s*(\d+)?\s*(?:min)?/i); if (m) return +m[1] * 3600 + (+m[2] || 0) * 60;
  m = s.match(/(\d+(?:\.\d+)?)\s*min/i); if (m) return Math.round(+m[1] * 60);
  return null;
}

/* ---------- zip : premier fichier .fit d'une archive (méthodes « stocké » et « deflate ») */
export async function unzipFirstFit(bytes) {
  const u8 = new Uint8Array(bytes); const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (!(u8[0] === 0x50 && u8[1] === 0x4b)) return u8;
  let eocd = -1; for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) { if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; } }
  if (eocd < 0) throw new HttpError(502, 'Archive zip illisible');
  const count = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true); let found = null;
  for (let n = 0; n < count; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
    const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nlen));
    if (!found || /\.fit$/i.test(name)) found = { method, csize, off, name };
    if (/\.fit$/i.test(name)) break;
    p += 46 + nlen + xlen + clen;
  }
  if (!found) throw new HttpError(502, 'Archive zip vide');
  const lh = found.off; const start = lh + 30 + dv.getUint16(lh + 26, true) + dv.getUint16(lh + 28, true);
  const data = u8.subarray(start, start + found.csize);
  if (found.method === 0) return data;
  if (found.method !== 8) throw new HttpError(502, 'Compression zip non prise en charge');
  const ds = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(ds).arrayBuffer());
}

/** Tient à jour une série journalière fusionnée : { 'AAAA-MM-JJ': {…} }. */
export function mergeDay(map, date, values) {
  if (!date) return; const d = String(date).slice(0, 10); const cur = map[d] || (map[d] = { date: d });
  for (const [k, v] of Object.entries(values)) if (v != null && v !== '' && !(typeof v === 'number' && !isFinite(v))) cur[k] = v;
}
