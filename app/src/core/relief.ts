// Relief hors ligne : tuiles d'altitude « Terrain Tiles » (format Terrarium, AWS Open Data ; SRTM, ETOPO1, données
// nationales ; environ 30 m de résolution) copiées avec la zone. Altitude d'un point, profil et dénivelé d'un tracé,
// ombrage de la carte. Module pur, testé dans app/test/relief.test.ts.
// Terrarium : altitude = (R × 256 + G + B ÷ 256) − 32768 mètres.

import type { LonLat } from './routage';

export const Z_RELIEF = 12; // ≈ 38 m par pixel à l'équateur (×cos latitude)
export type Grille = Float32Array; // 256 × 256 altitudes

export function decodeTerrarium(rgba: ArrayLike<number>): Grille {
  const g = new Float32Array(256 * 256);
  for (let i = 0; i < g.length; i++) g[i] = rgba[i * 4] * 256 + rgba[i * 4 + 1] + rgba[i * 4 + 2] / 256 - 32768;
  return g;
}

/** Position en pixels du monde (zoom z, tuiles de 256 px). */
export function pixel(lon: number, lat: number, z: number): [number, number] {
  const n = 256 * 2 ** z; const l = Math.max(-85.0511, Math.min(85.0511, lat)) * Math.PI / 180;
  return [((lon + 180) / 360) * n, (0.5 - Math.log(Math.tan(Math.PI / 4 + l / 2)) / (2 * Math.PI)) * n];
}

export type Lire = (z: number, x: number, y: number) => Promise<Grille | null> | Grille | null;

/** Altitude d'un point (interpolation bilinéaire), null si la tuile manque. */
export async function altitude(lire: Lire, lon: number, lat: number, z = Z_RELIEF): Promise<number | null> {
  const [px, py] = pixel(lon, lat, z); const x = px - 0.5, y = py - 0.5;
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0; let s = 0;
  const v: number[] = [];
  for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const X = x0 + dx, Y = y0 + dy; const g = await lire(z, Math.floor(X / 256), Math.floor(Y / 256)); if (!g) return null;
    v.push(g[(((Y % 256) + 256) % 256) * 256 + (((X % 256) + 256) % 256)]);
  }
  s = v[0] * (1 - fx) * (1 - fy) + v[1] * fx * (1 - fy) + v[2] * (1 - fx) * fy + v[3] * fx * fy; return s;
}

const R = 6371008.8;
const dist = (a: LonLat, b: LonLat) => { const r = Math.PI / 180; const h = Math.sin((b[1] - a[1]) * r / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin((b[0] - a[0]) * r / 2) ** 2; return 2 * R * Math.asin(Math.min(1, Math.sqrt(h))); };

export interface Profil { d: number[]; h: number[]; dplus: number; dmoins: number; min: number; max: number }
/** Profil d'un tracé : un point tous les `pas` mètres ; dénivelé compté avec une hystérésis de 3 m (bruit du modèle). */
export async function profil(lire: Lire, pts: LonLat[], pas = 30): Promise<Profil | null> {
  if (pts.length < 2) return null; const d: number[] = [], h: number[] = []; let cum = 0;
  const ajoute = async (p: LonLat, at: number) => { const a = await altitude(lire, p[0], p[1]); if (a == null) return false; d.push(at); h.push(a); return true; };
  if (!(await ajoute(pts[0], 0))) return null;
  for (let i = 1; i < pts.length; i++) {
    const L = dist(pts[i - 1], pts[i]); const n = Math.floor(L / pas);
    for (let k = 1; k <= n; k++) { const t = (k * pas) / L; if (!(await ajoute([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t], cum + k * pas))) return null; }
    cum += L; if (cum - d[d.length - 1] > 1 && !(await ajoute(pts[i], cum))) return null;
  }
  return profilDe(d, h);
}

/** Profil lissé et dénivelé d'altitudes déjà connues (relief, BRouter ou GPX) le long d'un tracé (d en mètres). */
export function profilDe(d: number[], h0: number[]): Profil {
  const h = lisse(d, h0); const { plus, moins } = denivele(h, SEUIL);
  return { d, h, dplus: plus, dmoins: moins, min: Math.min(...h), max: Math.max(...h) };
}

/**
 * Lissage d'un profil tiré d'un modèle de relief (≈ 30 à 90 m par pixel). Le long d'un versant raide, quelques mètres
 * d'écart à l'horizontale donnent des dizaines de mètres d'écart d'altitude : le D+ et le D− se gonflent à chaque
 * « marche » du modèle, et un pont au-dessus d'une gorge fait plonger le profil au fond du ravin. On applique donc
 * une médiane glissante sur ± 60 m (retire les creux et pics étroits) puis une moyenne glissante sur ± 30 m, avant de compter
 * le dénivelé avec un seuil de 8 m. Essais : versant bruité de ± 25 m, 828 m de montée réelle → 2178 m brut, 867 m lissé ;
 * vraies ondulations de 30 m gardées à 56 % (tous les 300 m) jusqu'à 83 % (tous les 1000 m). Fenêtre et seuil sont des règles de terrain (cite('reliefDem')), pas une norme.
 */
export function lisse(d: ArrayLike<number>, h: ArrayLike<number>, demiMed = LISSAGE[0], demiMoy = LISSAGE[1]): number[] {
  const n = h.length; if (n < 3) return Array.from(h);
  const fen = (f: (a: number[]) => number, src: ArrayLike<number>, demi: number) => {
    const out: number[] = new Array(n); let a = 0, b = 0;
    for (let i = 0; i < n; i++) {
      while (d[i] - d[a] > demi) a++; while (b + 1 < n && d[b + 1] - d[i] <= demi) b++;
      const w: number[] = []; for (let j = a; j <= b; j++) w.push(src[j]); out[i] = f(w);
    }
    return out;
  };
  const med = (w: number[]) => { const t = w.slice().sort((x, y) => x - y); const m = t.length >> 1; return t.length % 2 ? t[m] : (t[m - 1] + t[m]) / 2; };
  const moy = (w: number[]) => w.reduce((x, y) => x + y, 0) / w.length;
  return fen(moy, fen(med, h, demiMed), demiMoy);
}
export const LISSAGE: [number, number] = [60, 30]; // ± 60 m de médiane (5 points à 30 m), ± 30 m de moyenne
export const SEUIL = 8; // hystérésis après lissage

/** D+ et D− d'une suite d'altitudes, avec hystérésis (un mouvement est compté une fois franchis `seuil` mètres). */
export function denivele(h: ArrayLike<number | null>, seuil = 3) {
  let plus = 0, moins = 0, ref: number | null = null;
  for (let i = 0; i < h.length; i++) { const a = h[i]; if (a == null || !isFinite(a)) continue; if (ref == null) { ref = a; continue; }
    if (a - ref >= seuil) { plus += a - ref; ref = a; } else if (ref - a >= seuil) { moins += ref - a; ref = a; } }
  return { plus: Math.round(plus), moins: Math.round(moins) };
}

/** Ombrage (lumière du nord-ouest, 45°) d'une grille w × h dont chaque pixel mesure `m` mètres : valeurs 0–255 (128 = plat). */
export function ombrage(g: ArrayLike<number>, w: number, hgt: number, m: number, exag = 1.6): Uint8ClampedArray {
  const out = new Uint8ClampedArray(w * hgt); const az = (135 * Math.PI) / 180, alt = (45 * Math.PI) / 180;
  const at = (x: number, y: number) => g[Math.min(hgt - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
  for (let y = 0; y < hgt; y++) for (let x = 0; x < w; x++) {
    const dzdx = ((at(x + 1, y) - at(x - 1, y)) / (2 * m)) * exag, dzdy = ((at(x, y + 1) - at(x, y - 1)) / (2 * m)) * exag;
    const pente = Math.atan(Math.hypot(dzdx, dzdy)); const aspect = Math.atan2(dzdy, -dzdx);
    const v = Math.sin(alt) * Math.cos(pente) + Math.cos(alt) * Math.sin(pente) * Math.cos(az - aspect); // az : 135° « mathématique » = nord-ouest
    out[y * w + x] = Math.round(Math.max(0, Math.min(1, v)) * 255);
  }
  return out;
}
/** Taille d'un pixel (m) au zoom z et à la latitude lat. */
export const metresParPixel = (z: number, lat: number) => (2 * Math.PI * R * Math.cos(lat * Math.PI / 180)) / (256 * 2 ** z);
