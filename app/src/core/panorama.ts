// Panorama des sommets (façon PeakFinder) : ligne d'horizon calculée sur le modèle d'altitude (tuiles Terrarium), crêtes en
// plans successifs, sommets nommés d'OpenStreetMap (couche « pois » de Protomaps, kind = peak / volcano) visibles ou
// cachés, course du soleil du jour. Module pur, testé dans app/test/panorama.test.ts.
// Optique : courbure de la Terre et réfraction atmosphérique standard (coefficient k = 0,13), comme les calculs de
// visibilité des géomètres. Hauteur des yeux : 1,7 m au-dessus du sol.
import { VectorTile } from '@mapbox/vector-tile';
import Pbf from 'pbf';
import { pixel, type Grille } from './relief.ts';

export const R = 6371008.8, K_REFRACTION = 0.13, YEUX = 1.7;
const rad = Math.PI / 180, deg = 180 / Math.PI;
export type LL = [number, number];

export function distance(a: LL, b: LL) { const h = Math.sin((b[1] - a[1]) * rad / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin((b[0] - a[0]) * rad / 2) ** 2; return 2 * R * Math.asin(Math.min(1, Math.sqrt(h))); }
export function azimut(a: LL, b: LL) { const y = Math.sin((b[0] - a[0]) * rad) * Math.cos(b[1] * rad); const x = Math.cos(a[1] * rad) * Math.sin(b[1] * rad) - Math.sin(a[1] * rad) * Math.cos(b[1] * rad) * Math.cos((b[0] - a[0]) * rad); return (Math.atan2(y, x) * deg + 360) % 360; }
export function destination(a: LL, az: number, d: number): LL {
  const p1 = a[1] * rad, l1 = a[0] * rad, t = az * rad, dr = d / R;
  const p2 = Math.asin(Math.sin(p1) * Math.cos(dr) + Math.cos(p1) * Math.sin(dr) * Math.cos(t));
  const l2 = l1 + Math.atan2(Math.sin(t) * Math.sin(dr) * Math.cos(p1), Math.cos(dr) - Math.sin(p1) * Math.sin(p2));
  return [((l2 * deg + 540) % 360) - 180, p2 * deg];
}
/** Angle (degrés) sous lequel on voit un point d'altitude h à la distance d, courbure et réfraction comprises. */
export const angle = (alt: number, h: number, d: number) => Math.atan2(h - alt - (d * d * (1 - K_REFRACTION)) / (2 * R), d) * deg;

/* ---------------------------------------------------------------- altitudes */
/** Zoom des tuiles d'altitude selon la distance : fin près de soi, grossier au loin (même précision à l'œil). */
export const zoomPour = (d: number) => d < 6000 ? 12 : d < 30000 ? 10 : 9;
export const ZOOMS_RELIEF = [12, 10, 9];
const tuile = (lon: number, lat: number, z: number) => { const [px, py] = pixel(lon, lat, z); return [Math.floor(px / 256), Math.floor(py / 256)]; };
/** Tuiles d'altitude à charger pour un panorama de rayon `rayon` (m) autour de `o`. */
export function tuilesRelief(o: LL, rayon: number): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (const [z, r] of [[12, Math.min(rayon, 6000)], [10, Math.min(rayon, 30000)], [9, rayon]] as const) {
    if (r <= 0) continue; const n = destination(o, 0, r), s = destination(o, 180, r), e = destination(o, 90, r), w = destination(o, 270, r);
    const [x0, y0] = tuile(w[0], n[1], z), [x1, y1] = tuile(e[0], s[1], z);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) out.push([z, x, y]);
  }
  return out;
}
export type Altitude = (lon: number, lat: number, d: number) => number | null;
/** Lecture d'altitude (bilinéaire) dans des tuiles déjà chargées ; à défaut du bon zoom, un zoom plus grossier. */
export function echantillonneur(grilles: Map<string, Grille | null>): Altitude {
  const lit = (lon: number, lat: number, z: number) => {
    const [px, py] = pixel(lon, lat, z); const x = px - 0.5, y = py - 0.5; const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const v = [0, 0, 0, 0]; let i = 0;
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const X = x0 + dx, Y = y0 + dy; const g = grilles.get(`${z}/${Math.floor(X / 256)}/${Math.floor(Y / 256)}`); if (!g) return null;
      v[i++] = g[(((Y % 256) + 256) % 256) * 256 + (((X % 256) + 256) % 256)];
    }
    return v[0] * (1 - fx) * (1 - fy) + v[1] * fx * (1 - fy) + v[2] * (1 - fx) * fy + v[3] * fx * fy;
  };
  return (lon, lat, d) => { const z0 = zoomPour(d); for (const z of ZOOMS_RELIEF) if (z <= z0) { const h = lit(lon, lat, z); if (h != null) return h; } return null; };
}

/* ---------------------------------------------------------------- horizon */
/** Distances où l'on dessine une crête : chaque plan est le profil vu jusqu'à cette distance (le plus proche en plus foncé). */
export const PLANS = [1500, 4000, 9000, 18000, 35000, 70000, 140000];
export interface Horizon { pas: number; n: number; rayon: number; angles: Float32Array; dist: Float32Array; plans: Float32Array[] }
const pasDe = (d: number) => Math.max(25, d * 0.006);
/** Ligne d'horizon tous les `pas` degrés : angle le plus haut vu dans chaque direction, sa distance, et les plans de crêtes. */
export function horizon(h: Altitude, o: LL, alt: number, rayon: number, pas = 0.5): Horizon {
  const n = Math.round(360 / pas); const angles = new Float32Array(n).fill(-90), dist = new Float32Array(n);
  const plans = PLANS.filter((p) => p < rayon * 1.01).concat(rayon).filter((p, i, a) => a.indexOf(p) === i).map(() => new Float32Array(n).fill(NaN));
  const bornes = PLANS.filter((p) => p < rayon * 1.01).concat(rayon).filter((p, i, a) => a.indexOf(p) === i);
  for (let i = 0; i < n; i++) {
    const az = i * pas; let max = -90, dm = 0, b = 0;
    for (let d = 40; d <= rayon; d += pasDe(d)) {
      while (b < bornes.length && d > bornes[b]) { plans[b][i] = max; b++; }
      const p = destination(o, az, d); const z = h(p[0], p[1], d); if (z == null) continue;
      const a = angle(alt, z, d); if (a > max) { max = a; dm = d; }
    }
    while (b < bornes.length) { plans[b][i] = max; b++; }
    angles[i] = max; dist[i] = dm;
  }
  return { pas, n, rayon, angles, dist, plans };
}

/* ---------------------------------------------------------------- sommets */
export interface Sommet { nom: string; lon: number; lat: number; ele: number | null }
export const ZOOMS_SOMMETS: [number, number][] = [[12, 12000], [11, 35000], [10, Infinity]]; // zoom, jusqu'à quelle distance
/** Tuiles vectorielles à lire pour les sommets : fines près de soi, plus grossières au loin (seuls les grands sommets y sont). */
export function tuilesSommets(o: LL, rayon: number, max = 160): [number, number, number][] {
  const out: [number, number, number][] = []; let r0 = 0;
  for (const [z, lim] of ZOOMS_SOMMETS) {
    const r = Math.min(rayon, lim); if (r <= r0) continue;
    const n = destination(o, 0, r), s = destination(o, 180, r), e = destination(o, 90, r), w = destination(o, 270, r);
    const [x0, y0] = tuile(w[0], n[1], z), [x1, y1] = tuile(e[0], s[1], z);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) out.push([z, x, y]); r0 = r;
  }
  return out.slice(0, max);
}
const num = (v: unknown) => { const x = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(x) ? x : null; };
/** Sommets nommés d'une tuile Protomaps (couche pois). */
export function sommetsDe(data: ArrayBuffer | Uint8Array, z: number, x: number, y: number): Sommet[] {
  let L; try { L = new VectorTile(new Pbf(data instanceof Uint8Array ? data : new Uint8Array(data))).layers.pois; } catch { return []; }
  if (!L) return []; const out: Sommet[] = [];
  for (let i = 0; i < L.length; i++) {
    const f = L.feature(i); const p = f.properties; if (p.kind !== 'peak' && p.kind !== 'volcano') continue;
    const nom = String(p['name:fr'] ?? p.name ?? '').trim(); if (!nom) continue;
    const g = f.toGeoJSON(x, y, z).geometry; if (g.type !== 'Point') continue;
    out.push({ nom, lon: g.coordinates[0], lat: g.coordinates[1], ele: num(p.elevation ?? p.ele) });
  }
  return out;
}
export function dedoublonne(s: Sommet[]): Sommet[] { const vu = new Map<string, Sommet>(); for (const x of s) { const k = `${x.nom}|${x.lon.toFixed(3)}|${x.lat.toFixed(3)}`; if (!vu.has(k)) vu.set(k, x); } return [...vu.values()]; }

export interface Vu extends Sommet { az: number; d: number; ang: number; h: number; visible: boolean }
/** Où l'on voit chaque sommet (azimut, angle, distance) et s'il est caché par le relief devant lui. */
export function vise(h: Altitude, o: LL, alt: number, s: Sommet[], rayon: number): Vu[] {
  const out: Vu[] = [];
  for (const x of s) {
    const d = distance(o, [x.lon, x.lat]); if (d < 150 || d > rayon) continue;
    const hz = x.ele ?? h(x.lon, x.lat, d); if (hz == null) continue;
    const az = azimut(o, [x.lon, x.lat]), a = angle(alt, hz, d);
    // caché si un relief devant passe nettement au-dessus de la ligne de visée (plus de 15 m + 0,3 % de la distance) et
    // qu'un col le sépare du sommet (au moins 40 m plus bas) : le flanc du sommet lui-même ne le cache pas à l'œil
    const ta = Math.tan(a * rad); const T: number[] = [], Z: number[] = [], E: number[] = [];
    for (let t = 40; t < d; t += pasDe(t)) { const p = destination(o, az, t); const z = h(p[0], p[1], t); if (z == null) continue; T.push(t); Z.push(z); E.push((Math.tan(angle(alt, z, t) * rad) - ta) * t); }
    let minApres = hz, exces = -Infinity;
    for (let i = T.length - 1; i >= 0; i--) { if (E[i] > 15 + d * 0.003 && minApres < Z[i] - 40) exces = Math.max(exces, E[i]); minApres = Math.min(minApres, Z[i]); }
    out.push({ ...x, az, d, ang: a, h: hz, visible: exces < 15 + d * 0.003 });
  }
  return out.sort((a, b) => b.h - a.h);
}

/* ---------------------------------------------------------------- soleil */
/** Position du soleil (azimut depuis le nord, hauteur en degrés), formules de la NOAA (précision de l'ordre du dixième de degré). */
export function soleil(t: number, lat: number, lon: number): { az: number; el: number } {
  const jd = t / 86400000 + 2440587.5, n = jd - 2451545.0;
  const L = (280.46 + 0.9856474 * n) % 360, g = ((357.528 + 0.9856003 * n) % 360) * rad;
  const lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad, eps = (23.439 - 0.0000004 * n) * rad;
  const dec = Math.asin(Math.sin(eps) * Math.sin(lam)), ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam));
  const gmst = (280.46061837 + 360.98564736629 * n) % 360; const H = ((gmst + lon) * rad - ra);
  const p = lat * rad; const el = Math.asin(Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(p) - Math.sin(p) * Math.cos(H));
  return { az: (az * deg + 360) % 360, el: el * deg };
}
/** Course du soleil du jour (toutes les 20 min, au-dessus de −3°) ; `t0` = minuit UTC du jour. */
export function courseSoleil(t0: number, lat: number, lon: number): { t: number; az: number; el: number }[] {
  const out: { t: number; az: number; el: number }[] = []; const debut = t0 - (lon / 15) * 3600e3; // minuit solaire local environ
  for (let k = 0; k <= 72; k++) { const t = debut + k * 20 * 60e3; const s = soleil(t, lat, lon); if (s.el > -3) out.push({ t, ...s }); }
  return out;
}
/* ---------------------------------------------------------------- orientation du téléphone */
/** Où vise l'arrière du téléphone (la caméra) : cap (0 = nord, sens horaire) et hauteur au-dessus de l'horizon (degrés),
 *  d'après l'orientation absolue W3C (alpha, beta, gamma). Vecteur arrière de l'appareil (0, 0, −1) tourné par
 *  Rz(alpha)·Rx(beta)·Ry(gamma), dans le repère Est, Nord, Haut : juste quel que soit l'angle auquel on tient le téléphone. */
export function visee(alpha: number, beta: number, gamma: number): { cap: number; haut: number } {
  const a = alpha * rad, b = beta * rad, g = gamma * rad;
  const est = -Math.cos(a) * Math.sin(g) - Math.sin(a) * Math.sin(b) * Math.cos(g);
  const nord = -Math.sin(a) * Math.sin(g) + Math.cos(a) * Math.sin(b) * Math.cos(g);
  const haut = -Math.cos(b) * Math.cos(g);
  return { cap: (Math.atan2(est, nord) * deg + 360) % 360, haut: Math.asin(Math.max(-1, Math.min(1, haut))) * deg };
}
/** Même chose à partir d'un quaternion [x, y, z, w] appareil → Terre (Est, Nord, Haut), tel que le donne le capteur
 *  AbsoluteOrientationSensor d'Android (Generic Sensor API) quand l'événement deviceorientationabsolute ne vient pas. */
export function viseeQuat(q: [number, number, number, number]): { cap: number; haut: number } {
  const [x, y, z, w] = q;
  // troisième colonne de la matrice de rotation, changée de signe : vecteur arrière (0, 0, −1) dans le repère de la Terre
  const est = -(2 * (x * z + w * y)), nord = -(2 * (y * z - w * x)), haut = -(1 - 2 * (x * x + y * y));
  return { cap: (Math.atan2(est, nord) * deg + 360) % 360, haut: Math.asin(Math.max(-1, Math.min(1, haut))) * deg };
}
/** Échelle verticale du panorama : les angles visibles (du plus bas au plus haut) tiennent dans la hauteur disponible,
 *  avec une exagération de 1,7 au plus (relief lisible) ; `haut` réservé en haut pour l'échelle des directions. */
export function echelleVerticale(minA: number, maxA: number, kHoriz: number, h: number, haut = 46, bas = 14): { pxv: number; base: number } {
  const span = Math.max(3, maxA - Math.min(0, minA) + 1.5);
  const pxv = Math.max(0.5, Math.min(kHoriz * 1.7, (h - haut - bas) / span));
  return { pxv, base: haut + (maxA + 0.8) * pxv };
}
/** Hauteur visée seule (iPhone : le cap vient de webkitCompassHeading, alpha n'y est pas absolu). */
export const hauteurVisee = (beta: number, gamma: number) => Math.asin(Math.max(-1, Math.min(1, -Math.cos(beta * rad) * Math.cos(gamma * rad)))) * deg;
/** Moyenne glissante sur un cercle (pour lisser le cap sans sauter de 359° à 0°). */
export const lisseCap = (avant: number | null, mesure: number, k = 0.2) => avant == null ? mesure : ((avant + (((mesure - avant) % 360 + 540) % 360 - 180) * k) + 360) % 360;
/** Sommet visé : le plus proche du centre de l'écran, à moins de `tol` degrés. */
export function vise1(vus: Vu[], cap: number, tol: number, caches = false): Vu | null {
  let best: Vu | null = null, e = tol;
  for (const v of vus) { if (!v.visible && !caches) continue; const d = Math.abs(((v.az - cap) % 360 + 540) % 360 - 180); if (d <= e) { e = d; best = v; } }
  return best;
}
/** Points cardinaux et intermédiaires (pour l'échelle du panorama). */
export const CARDINAUX: [number, string][] = [[0, 'N'], [45, 'NE'], [90, 'E'], [135, 'SE'], [180, 'S'], [225, 'SO'], [270, 'O'], [315, 'NO']];
