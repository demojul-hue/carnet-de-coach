// Parcours balisés autour d'un point (course, vélo, randonnée), tirés d'OpenStreetMap par l'API Overpass, et export GPX
// pour la montre (à importer dans l'appli COROS ou Garmin Connect). Données © les contributeurs d'OpenStreetMap, ODbL.
import { HttpError, kvGet, kvPut } from './util.js';

const OVERPASS = 'https://overpass-api.de/api/interpreter';
const NOMINATIM = 'https://nominatim.openstreetmap.org/search';
const UA = 'Tempo (appli de coaching sportif ; https://github.com/demojul-hue)';
/** Types de parcours OSM par sport : les coureurs empruntent aussi les sentiers de randonnée. */
export const ROUTE_TYPES = { run: '^(running|fitness_trail|hiking|foot)$', hike: '^(hiking|foot)$', bike: '^(bicycle|mtb)$' };
const R = 6371;
const rad = (d) => (d * Math.PI) / 180;
export const haversine = (a, b) => { const dLat = rad(b[0] - a[0]), dLon = rad(b[1] - a[1]); const x = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };

export function listQuery(lat, lon, km, sport) {
  const r = Math.round(Math.max(1, Math.min(50, km)) * 1000);
  return `[out:json][timeout:25];relation["type"="route"]["route"~"${ROUTE_TYPES[sport] || ROUTE_TYPES.run}"](around:${r},${lat},${lon});out tags bb 80;`;
}
/** Liste lisible, triée par distance au centre ; les très longs itinéraires (GR, EuroVelo) passent après. */
export function parseList(j, lat, lon) {
  const out = [];
  for (const e of (j && j.elements) || []) {
    if (e.type !== 'relation' || !e.tags) continue;
    const t = e.tags; const b = e.bounds;
    const c = b ? [(b.minlat + b.maxlat) / 2, (b.minlon + b.maxlon) / 2] : null;
    const span = b ? haversine([b.minlat, b.minlon], [b.maxlat, b.maxlon]) : null;
    const dist = t.distance ? parseFloat(String(t.distance).replace(',', '.')) : null;
    out.push({
      id: e.id, name: t.name || t.ref || t['name:fr'] || `Parcours ${e.id}`, route: t.route, network: t.network || null, ref: t.ref || null,
      km: Number.isFinite(dist) ? dist : null, from: c ? Math.round(haversine([lat, lon], c) * 10) / 10 : null, span: span != null ? Math.round(span) : null,
      roundtrip: t.roundtrip === 'yes', symbol: t['osmc:symbol'] || null,
    });
  }
  const long = (x) => (x.span != null && x.span > 60) || (x.km != null && x.km > 120);
  return out.sort((a, b) => Number(long(a)) - Number(long(b)) || (a.from ?? 1e9) - (b.from ?? 1e9)).slice(0, 60);
}
export const geomQuery = (id) => `[out:json][timeout:25];relation(${parseInt(id, 10)});way(r);out geom;`;
/** Remet bout à bout les chemins d'un parcours (chacun dans le bon sens) ; un trou de plus de 50 m ouvre un nouveau segment. */
export function chainWays(ways) {
  const left = ways.map((w) => (w.geometry || []).map((p) => [p.lat, p.lon])).filter((l) => l.length >= 2);
  if (!left.length) return [];
  const segs = []; let cur = left.shift().slice();
  while (left.length) {
    const s = cur[0], e = cur[cur.length - 1]; let best = 0, mode = 0, d = Infinity;
    left.forEach((l, i) => {
      const a = l[0], b = l[l.length - 1];
      [[haversine(e, a), 0], [haversine(e, b), 1], [haversine(s, b), 2], [haversine(s, a), 3]].forEach(([x, m]) => { if (x < d) { d = x; best = i; mode = m; } });
    });
    const l = left.splice(best, 1)[0];
    if (d > 0.05) { segs.push(cur); cur = l.slice(); continue; }
    if (mode === 0) cur.push(...l.slice(1)); else if (mode === 1) cur.push(...l.slice().reverse().slice(1));
    else if (mode === 2) cur = [...l.slice(0, -1), ...cur]; else cur = [...l.slice().reverse().slice(0, -1), ...cur];
  }
  segs.push(cur);
  return segs.sort((a, b) => b.length - a.length);
}
export const lengthKm = (segs) => segs.reduce((s, seg) => s + seg.reduce((x, p, i) => (i ? x + haversine(seg[i - 1], p) : 0), 0), 0);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);
export function toGpx(name, segs, id) {
  const trk = segs.map((s) => `<trkseg>${s.map(([la, lo]) => `<trkpt lat="${la.toFixed(6)}" lon="${lo.toFixed(6)}"/>`).join('')}</trkseg>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Tempo" xmlns="http://www.topografix.com/GPX/1/1"><metadata><name>${esc(name)}</name><copyright author="OpenStreetMap contributors"><license>https://opendatacommons.org/licenses/odbl/</license></copyright><link href="https://www.openstreetmap.org/relation/${id}"><text>OpenStreetMap</text></link></metadata><trk><name>${esc(name)}</name>${trk}</trk></gpx>\n`;
}
/** Simplifie une trace pour l'aperçu (un point tous les ~ 20 m au plus). */
export function thin(segs, step = 0.02) { return segs.map((s) => s.filter((p, i) => i === 0 || i === s.length - 1 || haversine(s[i - 1], p) >= step || i % 5 === 0)); }

async function overpass(env, q) {
  const r = await fetch(env.OVERPASS_URL || OVERPASS, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA }, body: 'data=' + encodeURIComponent(q) });
  if (r.status === 429 || r.status === 504) throw new HttpError(503, 'Le service des parcours (OpenStreetMap) est très demandé : réessaie dans une minute.');
  if (!r.ok) throw new HttpError(502, `Le service des parcours répond ${r.status}.`);
  return r.json();
}
export async function routesNear(env, lat, lon, km, sport) {
  if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) throw new HttpError(400, 'Position invalide.');
  // position arrondie à ≈ 1 km : rien de plus précis n'est envoyé ni gardé
  const la = Math.round(lat * 100) / 100, lo = Math.round(lon * 100) / 100; const key = `routes:${sport}:${la}:${lo}:${km}`;
  const c = env.KV ? await kvGet(env, key) : null; if (c) return c;
  const list = parseList(await overpass(env, listQuery(la, lo, km, sport)), la, lo);
  if (env.KV) await kvPut(env, key, list, 86400);
  return list;
}
export async function routeGeometry(env, id) {
  const key = `route:${parseInt(id, 10)}`; const c = env.KV ? await kvGet(env, key) : null; if (c) return c;
  const j = await overpass(env, geomQuery(id));
  const ways = (j.elements || []).filter((e) => e.type === 'way');
  if (!ways.length) throw new HttpError(404, 'Parcours introuvable.');
  const segs = chainWays(ways); const out = { id: parseInt(id, 10), segs, km: Math.round(lengthKm(segs) * 10) / 10 };
  if (env.KV) await kvPut(env, key, out, 7 * 86400);
  return out;
}
/** Recherche d'un lieu (ville, parc, montagne) : premier résultat seulement. */
export async function geocode(env, q) {
  const u = new URL(env.NOMINATIM_URL || NOMINATIM); u.searchParams.set('q', String(q).slice(0, 120)); u.searchParams.set('format', 'json'); u.searchParams.set('limit', '1');
  const r = await fetch(u, { headers: { 'User-Agent': UA, 'Accept-Language': 'fr,en' } });
  if (!r.ok) throw new HttpError(502, `La recherche de lieu répond ${r.status}.`);
  const j = await r.json(); if (!j.length) throw new HttpError(404, 'Lieu introuvable : essaie avec le nom d’une ville.');
  return { lat: +j[0].lat, lon: +j[0].lon, name: j[0].display_name };
}
