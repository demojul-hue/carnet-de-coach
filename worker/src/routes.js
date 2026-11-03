// Parcours balisés autour d'un point (course, vélo, randonnée), tirés d'OpenStreetMap par l'API de Waymarked Trails
// (≈ 1 s par requête ; l'API Overpass, essayée d'abord, était saturée : 30 s ou plus, ou refus), altitudes Open-Meteo,
// et export GPX pour la montre (à importer dans l'appli COROS ou Garmin Connect). Données © les contributeurs d'OpenStreetMap, ODbL.
import { HttpError, kvGet, kvPut } from './util.js';

const ELEVATION = 'https://api.open-meteo.com/v1/elevation';
const NOMINATIM = 'https://nominatim.openstreetmap.org/search';
const UA = 'Tempo (appli de coaching sportif ; https://github.com/demojul-hue)';
const R = 6371;
const rad = (d) => (d * Math.PI) / 180;
export const haversine = (a, b) => { const dLat = rad(b[0] - a[0]), dLon = rad(b[1] - a[1]); const x = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };

/** Rectangle autour du point : la recherche par rectangle est indexée, bien plus rapide que « autour de ». */
export function bbox(lat, lon, km) {
  const dLat = km / 111.2, dLon = km / (111.2 * Math.max(0.2, Math.cos(rad(lat))));
  return [lat - dLat, lon - dLon, lat + dLat, lon + dLon].map((x) => Math.round(x * 1000) / 1000);
}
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

/* ------------------------------------------------------------------ Waymarked Trails */
const RM = 6378137;
/** Degrés → Web Mercator (EPSG:3857), le système de coordonnées de l'API Waymarked Trails, et retour. */
export const toMerc = (lat, lon) => [(lon * Math.PI * RM) / 180, Math.log(Math.tan(Math.PI / 4 + rad(lat) / 2)) * RM];
export const fromMerc = (x, y) => [((2 * Math.atan(Math.exp(y / RM)) - Math.PI / 2) * 180) / Math.PI, (x / RM) * (180 / Math.PI)];
/** Sites Waymarked par sport : la course emprunte les sentiers de randonnée, le vélo les itinéraires route et VTT. */
export const WMT_SITES = { run: ['hiking'], hike: ['hiking'], bike: ['cycling', 'mtb'] };
const wmtBase = (env, site) => (env.WMT_BASE ? `${env.WMT_BASE}/${site}` : `https://${site}.waymarkedtrails.org`);
async function wmt(env, site, path, ms = 15000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(wmtBase(env, site) + path, { signal: ctl.signal, headers: { 'User-Agent': UA, Accept: 'application/json' } });
    if (r.status === 404) throw new HttpError(404, 'Parcours introuvable.');
    if (!r.ok) throw new HttpError(502, `Le service des parcours répond ${r.status}.`);
    return await r.json();
  } catch (e) { if (e instanceof HttpError) throw e; throw new HttpError(503, 'Le service des parcours ne répond pas : réessaie dans une minute.'); }
  finally { clearTimeout(t); }
}
const ROUTE_OF = { hiking: 'hiking', cycling: 'bicycle', mtb: 'mtb' };
const GROUP_NET = { LOC: 'lwn', REG: 'rwn', NAT: 'nwn', INT: 'iwn' };
/** Liste Waymarked → parcours de l'appli ; les itinéraires locaux et régionaux d'abord, les nationaux et européens après. */
export function fromWmtList(j, site) {
  const rank = { LOC: 0, REG: 1, NAT: 2, INT: 3 };
  return ((j && j.results) || []).filter((r) => r.type === 'relation').map((r) => ({
    id: r.id, name: r.name || r.ref || `Parcours ${r.id}`, route: ROUTE_OF[site] || 'hiking', network: GROUP_NET[r.group] || null, ref: r.ref || null,
    km: null, from: null, span: null, roundtrip: false, group: r.group || null, site, rank: rank[r.group] ?? 1,
  }));
}
export async function routesNear(env, lat, lon, km, sport) {
  if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) throw new HttpError(400, 'Position invalide.');
  // position arrondie à ≈ 1 km : rien de plus précis n'est envoyé ni gardé
  const la = Math.round(lat * 100) / 100, lo = Math.round(lon * 100) / 100; const key = `routes3:${sport}:${la}:${lo}:${km}`;
  const c = env.KV ? await kvGet(env, key) : null; if (c) return c;
  const b = bbox(la, lo, Math.max(1, Math.min(50, km))); const [x1, y1] = toMerc(b[0], b[1]); const [x2, y2] = toMerc(b[2], b[3]);
  const q = `/api/v1/list/by_area?bbox=${Math.round(x1)},${Math.round(y1)},${Math.round(x2)},${Math.round(y2)}&limit=100`;
  const sites = WMT_SITES[sport] || WMT_SITES.run; const seen = new Set(); const list = [];
  const all = await Promise.allSettled(sites.map((site) => wmt(env, site, q).then((j) => fromWmtList(j, site))));
  if (all.every((r) => r.status !== 'fulfilled')) throw new HttpError(503, 'Le service des parcours ne répond pas : réessaie dans une minute.');
  for (const r of all) if (r.status === 'fulfilled') for (const x of r.value) if (!seen.has(x.id)) { seen.add(x.id); list.push(x); }
  list.sort((a, b) => a.rank - b.rank);
  if (env.KV) await kvPut(env, key, list, 86400);
  return list;
}
/** Tracé complet d'un parcours Waymarked (chemins principaux et variantes), en degrés. */
async function wmtTrace(env, site, id) {
  const d = await wmt(env, site, `/api/v1/details/relation/${parseInt(id, 10)}`, 20000);
  const parts = [...((d.route && d.route.main) || [])];
  const ways = [];
  const walk = (o) => { if (!o) return; if (o.geometry && o.geometry.type === 'LineString') ways.push({ geometry: o.geometry.coordinates.map(([x, y]) => { const [lat, lon] = fromMerc(x, y); return { lat, lon }; }) }); for (const w of o.ways || []) walk(w); for (const m of o.main || []) walk(m); };
  parts.forEach(walk);
  const segs = chainWays(ways);
  const len = d.route && d.route.length ? d.route.length / 1000 : lengthKm(segs);
  let bb = null; if (Array.isArray(d.bbox) && d.bbox.length === 4) { const [a, b] = fromMerc(d.bbox[0], d.bbox[1]); const [c2, e] = fromMerc(d.bbox[2], d.bbox[3]); bb = [a, b, c2, e]; }
  return { id: parseInt(id, 10), name: d.name || d.ref || null, segs, km: Math.round(len * 10) / 10, bbox: bb };
}
export async function routeGeometry(env, id, sport = 'run') {
  const key = `route3:${parseInt(id, 10)}`; const c = env.KV ? await kvGet(env, key) : null; if (c) return c;
  let out = null; let lastErr = null;
  for (const site of WMT_SITES[sport] || WMT_SITES.run) { try { out = await wmtTrace(env, site, id); break; } catch (e) { lastErr = e; } }
  if (!out || !out.segs.length) throw lastErr || new HttpError(404, 'Parcours introuvable.');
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

/* ------------------------------------------------------------------ longueur, dénivelé, difficulté */
/** Points répartis régulièrement le long du tracé (au plus n), pour demander l'altitude. */
export function echantillon(segs, n = 100) {
  const pts = segs.flat(); if (pts.length <= n) return pts;
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + haversine(pts[i - 1], pts[i]));
  const L = cum[cum.length - 1]; const out = []; let j = 0;
  for (let k = 0; k < n; k++) { const d = (L * k) / (n - 1); while (j < pts.length - 1 && cum[j] < d) j++; out.push(pts[j]); }
  return out;
}
/** Dénivelés positif et négatif, avec un seuil de 3 m pour ne pas compter le bruit du relief. */
export function denivele(alts) {
  let up = 0, down = 0, ref = alts.find((x) => Number.isFinite(x));
  if (ref == null) return { up: null, down: null };
  for (const a of alts) { if (!Number.isFinite(a)) continue; const d = a - ref; if (d >= 3) { up += d; ref = a; } else if (d <= -3) { down -= d; ref = a; } }
  return { up: Math.round(up), down: Math.round(down) };
}
/** Difficulté (règle de terrain du « kilomètre-effort ») : km + D+/100 à pied, km + D+/45 à vélo. */
export const NIVEAUX = ['Facile', 'Moyen', 'Difficile', 'Très difficile'];
export function difficulte(km, dplus, sport) {
  if (!Number.isFinite(km)) return null;
  const e = sport === 'bike' ? km + (dplus || 0) / 45 : km + (dplus || 0) / 100;
  const s = sport === 'bike' ? [30, 60, 100] : [8, 15, 25];
  return { effort: Math.round(e * 10) / 10, niveau: e < s[0] ? 0 : e < s[1] ? 1 : e < s[2] ? 2 : 3 };
}
async function altitudes(env, pts) {
  if (!pts.length) return [];
  const u = new URL(env.ELEVATION_URL || ELEVATION);
  u.searchParams.set('latitude', pts.map((p) => p[0].toFixed(5)).join(',')); u.searchParams.set('longitude', pts.map((p) => p[1].toFixed(5)).join(','));
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 10000);
  try { const r = await fetch(u, { signal: ctl.signal }); if (!r.ok) return []; const j = await r.json(); return Array.isArray(j.elevation) ? j.elevation : []; }
  catch { return []; } finally { clearTimeout(t); }
}
/** Détails de quelques parcours (au plus 8 par appel : 1 requête Waymarked + 1 requête d'altitude chacun), en parallèle. */
export async function routeDetails(env, ids, sport, centre = null) {
  const want = [...new Set(ids.map((i) => parseInt(i, 10)).filter((i) => i > 0))].slice(0, 8);
  const one = async (id) => {
    let d = env.KV ? await kvGet(env, `routed3:${id}`) : null;
    if (!d) {
      const g = await routeGeometry(env, id, sport);
      const alts = await altitudes(env, echantillon(g.segs, 100)); const dn = denivele(alts);
      const pts = g.segs.flat(); const boucle = g.km >= 1 && pts.length > 2 && g.segs.length === 1 && haversine(pts[0], pts[pts.length - 1]) < Math.min(0.3, g.km * 0.05);
      d = { id, km: g.km, dplus: dn.up, dminus: dn.down, alt: alts.filter((_, i) => i % 2 === 0).map((a) => Math.round(a)), segs: thin(g.segs), bbox: g.bbox, boucle };
      if (env.KV) await kvPut(env, `routed3:${id}`, d, 30 * 86400);
    }
    const c = d.bbox ? [(d.bbox[0] + d.bbox[2]) / 2, (d.bbox[1] + d.bbox[3]) / 2] : null;
    return { ...d, from: centre && c ? Math.round(haversine(centre, c) * 10) / 10 : null, diff: difficulte(d.km, d.dplus, sport) };
  };
  const res = await Promise.allSettled(want.map(one));
  return res.filter((r) => r.status === 'fulfilled').map((r) => r.value);
}

/* ------------------------------------------------------------------ boucles sur mesure (BRouter) */
// Boucle d'environ `km` depuis un départ : trois points de passage (triangle orienté par `cap`) reliés par BRouter
// (calcul d'itinéraire libre sur OpenStreetMap, brouter.de). Un second calcul corrige la taille si la longueur obtenue
// s'écarte de plus de 12 %. Rien n'est gardé : le départ peut être chez toi.
const BROUTER = 'https://brouter.de/brouter';
const PROFIL = { run: 'hiking-mountain', hike: 'hiking-mountain', bike: 'trekking' };
const R6 = 6371;
function dest(lat, lon, cap, km) {
  const d = km / R6, b = rad(cap), p1 = rad(lat), l1 = rad(lon);
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
  const l2 = l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
  return [(p2 * 180) / Math.PI, ((((l2 * 180) / Math.PI) + 540) % 360) - 180];
}
async function brouter(env, pts, sport) {
  const lonlats = pts.map(([la, lo]) => `${lo.toFixed(5)},${la.toFixed(5)}`).join('|');
  const u = `${env.BROUTER_URL || BROUTER}?lonlats=${lonlats}&profile=${PROFIL[sport] || PROFIL.run}&alternativeidx=0&format=geojson`;
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 20000);
  try {
    const r = await fetch(u, { headers: { 'User-Agent': UA }, signal: ctl.signal });
    if (!r.ok) { const txt = (await r.text()).slice(0, 200); throw new HttpError(r.status === 400 ? 422 : 503, /not found|no route|position not mapped/i.test(txt) ? 'Pas de chemin trouvé depuis ce point : essaie un autre départ ou une autre distance.' : 'Le calcul de boucle ne répond pas : réessaie dans un instant.'); }
    const j = await r.json(); const f = j.features && j.features[0];
    if (!f) throw new HttpError(422, 'Pas de chemin trouvé depuis ce point.');
    const pts2 = f.geometry.coordinates.map(([lo, la, el]) => [Math.round(la * 1e6) / 1e6, Math.round(lo * 1e6) / 1e6, el != null ? Math.round(el) : null]);
    return { pts: pts2, km: (+f.properties['track-length'] || 0) / 1000, dplus: Math.round(+f.properties['filtered ascend'] || 0) };
  } catch (e) { if (e.name === 'AbortError') throw new HttpError(503, 'Le calcul de boucle ne répond pas : réessaie dans un instant.'); throw e; }
  finally { clearTimeout(t); }
}
export async function loopRoute(env, lat, lon, km, sport, cap) {
  if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) throw new HttpError(400, 'Position invalide.');
  km = Math.max(2, Math.min(sport === 'bike' ? 150 : 50, km)); cap = ((cap % 360) + 360) % 360;
  const tri = (f) => { const c = Math.max(0.3, km / (3 * f)); return [[lat, lon], dest(lat, lon, cap, c), dest(lat, lon, cap + 60, c), [lat, lon]]; };
  let f = 1.4; let r = await brouter(env, tri(f), sport);
  if (r.km > 0 && Math.abs(r.km - km) / km > 0.12) { f = f * (r.km / km); const r2 = await brouter(env, tri(f), sport); if (Math.abs(r2.km - km) < Math.abs(r.km - km)) r = r2; }
  const alts = r.pts.map((p) => p[2]).filter((a) => a != null);
  const pas = Math.max(1, Math.floor(alts.length / 100));
  return { km: Math.round(r.km * 10) / 10, dplus: r.dplus, cap, pts: r.pts, alt: alts.filter((_, i) => i % pas === 0), diff: difficulte(r.km, r.dplus, sport), boucle: true };
}

/** Itinéraire d'un point à un autre (BRouter), avec altitudes ; 120 km au plus à vol d'oiseau. */
export async function toRoute(env, lat, lon, lat2, lon2, sport) {
  if (![lat, lat2].every((x) => Math.abs(x) <= 90) || ![lon, lon2].every((x) => Math.abs(x) <= 180) || [lat, lon, lat2, lon2].some((x) => !Number.isFinite(x))) throw new HttpError(400, 'Position invalide.');
  if (haversine([lat, lon], [lat2, lon2]) > 120) throw new HttpError(400, 'Trop loin : 120 km au plus à vol d’oiseau.');
  const r = await brouter(env, [[lat, lon], [lat2, lon2]], sport);
  const alts = r.pts.map((p) => p[2]).filter((a) => a != null); const pas = Math.max(1, Math.floor(alts.length / 100));
  return { km: Math.round(r.km * 10) / 10, dplus: r.dplus, pts: r.pts, alt: alts.filter((_, i) => i % pas === 0), diff: difficulte(r.km, r.dplus, sport) };
}
