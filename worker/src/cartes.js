// Cartes hors ligne « n'importe où » : le téléphone choisit une zone (autour de lui ou la zone affichée) et copie seulement
// les morceaux utiles de la carte du monde de Protomaps (données OpenStreetMap, ODbL). Le serveur sert de relais pour les
// plages d'octets (une sous-requête par appel : dans les limites de l'offre gratuite Cloudflare), et pour le relief
// (Terrain Tiles, AWS Open Data). Rien n'est stocké côté serveur.
//   GET /cartes/source            → { build } : dernière carte du monde disponible (sonde des 8 derniers jours, gardée 6 h)
//   GET /cartes/planete/<build>   → plage d'octets demandée (en-tête Range obligatoire, 32 Mio au plus)
//   GET /cartes/relief/<z>/<x>/<y>.png → tuile d'altitude (Terrarium), z ≤ 14
import { HttpError } from './util.js';

const UA = 'Tempo (appli de coaching sportif ; https://github.com/demojul-hue)';
const MAX = 32 * 1024 * 1024;
let derniere = null; // { build, t }

/** Adresse de la carte du monde pour une version. `essai` : variable PLANET_URL (parcours e2e). */
export function planeteUrl(env, build) {
  if (env.PLANET_URL) return env.PLANET_URL.replace('{build}', build);
  if (build === 'v4') return 'https://data.source.coop/protomaps/openstreetmap/v4.pmtiles';
  if (!/^\d{8}$/.test(build)) throw new HttpError(400, 'Version de carte invalide.');
  return `https://build.protomaps.com/${build}.pmtiles`;
}

export async function source(env, now = Date.now()) {
  if (env.PLANET_URL) return { build: 'essai' };
  if (derniere && now - derniere.t < 6 * 3600e3) return { build: derniere.build };
  for (let i = 0; i < 8; i++) {
    const d = new Date(now - i * 864e5).toISOString().slice(0, 10).replace(/-/g, '');
    const r = await fetch(planeteUrl(env, d), { method: 'HEAD', headers: { 'User-Agent': UA } }).catch(() => null);
    if (r && r.ok) { derniere = { build: d, t: now }; return { build: d }; }
  }
  derniere = { build: 'v4', t: now }; return { build: 'v4' }; // copie stable de Source Cooperative, un peu plus ancienne
}
export function _oublie() { derniere = null; }

/** Relais d'une plage d'octets (bytes=a-b). */
export async function planete(env, build, range) {
  const m = /^bytes=(\d+)-(\d+)$/.exec(range || '');
  if (!m) throw new HttpError(416, 'Plage d’octets attendue.');
  const a = +m[1], b = +m[2]; if (b < a || b - a + 1 > MAX) throw new HttpError(416, 'Plage trop grande.');
  const r = await fetch(planeteUrl(env, build), { headers: { Range: `bytes=${a}-${b}`, 'User-Agent': UA } });
  if (r.status === 404 || r.status === 403) throw new HttpError(410, 'Cette version de la carte n’est plus disponible : relance le téléchargement.');
  if (r.status !== 206 && r.status !== 200) throw new HttpError(502, `Carte du monde indisponible (${r.status}).`);
  const h = { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'public, max-age=86400' };
  for (const k of ['Content-Range', 'ETag', 'Content-Length']) { const v = r.headers.get(k); if (v) h[k] = v; }
  return { status: r.status, body: r.body, headers: h };
}

export async function relief(env, z, x, y) {
  if (!(z >= 0 && z <= 14) || !(x >= 0 && x < 2 ** z) || !(y >= 0 && y < 2 ** z)) throw new HttpError(400, 'Tuile invalide.');
  const base = env.RELIEF_URL || 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
  const r = await fetch(`${base}/${z}/${x}/${y}.png`, { headers: { 'User-Agent': UA } });
  if (!r.ok) throw new HttpError(r.status === 404 ? 404 : 502, 'Relief indisponible.');
  return { body: r.body, headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=2592000' } };
}
