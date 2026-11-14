// Calculs de l'onglet Parcours : itinéraire par points et boucle, sur le téléphone quand la zone est téléchargée
// (core/routage.ts), sinon en ligne par BRouter ; profil d'altitude par le relief (local d'abord, réseau sinon).
import { itineraire, boucle, decale, dist, type LonLat } from '../../core/routage';
import { profil, profilDe } from '../../core/relief';
import { cartePour, grapheZone, lireRelief } from '../cartes';
import { srvBase, authH } from '../sync';
import type { Sport } from './etat.svelte';

export interface Prof { d: number[]; h: number[] }
export interface Calc { pts: LonLat[]; km: number; dplus: number | null; dmoins: number | null; prof: Prof | null; local: boolean }

async function get(path: string, ms = 50000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try { const r = await fetch(srvBase() + path, { headers: authH({}), cache: 'no-store', signal: ctl.signal }); if (!r.ok) throw new Error((await r.text().catch(() => '')) || `Erreur ${r.status}`); return await r.json(); }
  catch (e) { if ((e as Error).name === 'AbortError') throw new Error('Le service d’itinéraires ne répond pas : réessaie dans un instant.'); throw e; }
  finally { clearTimeout(t); }
}
/** Zone de calcul autour de points (lon, lat), marge en mètres. */
export function zoneDe(pts: LonLat[], marge: number): [number, number, number, number] {
  const lo = pts.map((p) => p[0]), la = pts.map((p) => p[1]); const a = decale([Math.min(...lo), Math.min(...la)], marge * 1.42, 225), b = decale([Math.max(...lo), Math.max(...la)], marge * 1.42, 45);
  return [a[0], a[1], b[0], b[1]];
}
const r3 = (x: number) => Math.round(x * 1000) / 1000; // 100 m : le départ (souvent le domicile) n'est envoyé qu'arrondi

async function segment(a: LonLat, b: LonLat, sport: Sport): Promise<{ pts: LonLat[]; alt: (number | null)[] | null; local: boolean }> {
  const c = await cartePour(a, b);
  if (c) {
    const g = await grapheZone(c, zoneDe([a, b], Math.max(1500, dist(a, b) * 0.35)), sport).catch(() => { throw new Error('Étape trop longue pour un calcul sur le téléphone : ajoute un point au milieu.'); });
    const t = itineraire(g, a, b); if (!t) throw new Error('Pas de chemin trouvé entre deux points sur la carte hors ligne : déplace un point sur un chemin.');
    return { pts: t.pts, alt: null, local: true };
  }
  if (!navigator.onLine) throw new Error('Hors connexion et zone non téléchargée : télécharge d’abord la carte de cette zone (rubrique « Cartes »).');
  const j = await get(`/routes/to?lat=${r3(a[1])}&lon=${r3(a[0])}&lat2=${b[1].toFixed(5)}&lon2=${b[0].toFixed(5)}&sport=${sport}`);
  return { pts: j.pts.map((p: number[]) => [p[1], p[0]] as LonLat), alt: j.pts.map((p: number[]) => p[2] ?? null), local: false };
}

/** Itinéraire passant par tous les points, dans l'ordre. */
export async function parPoints(points: LonLat[], sport: Sport): Promise<Calc> {
  const pts: LonLat[] = []; const alt: (number | null)[] = []; let local = true, altOk = true;
  for (let i = 1; i < points.length; i++) {
    const s = await segment(points[i - 1], points[i], sport); local &&= s.local; if (!s.alt) altOk = false;
    const deb = pts.length ? 1 : 0; pts.push(...s.pts.slice(deb)); alt.push(...(s.alt ?? s.pts.map(() => null)).slice(deb));
  }
  return avecRelief(pts, altOk ? alt : null, local);
}

export async function boucleDe(dep: LonLat, km: number, cap: number, sport: Sport): Promise<Calc> {
  const c = await cartePour(dep);
  if (c && (!navigator.onLine || km <= 25)) {
    const g = await grapheZone(c, zoneDe([dep], (km * 1000) / Math.PI + 800), sport).catch(() => { throw new Error('Boucle trop longue pour un calcul sur le téléphone : réduis la distance.'); });
    const t = boucle(g, dep, km, cap); if (!t) throw new Error('Pas de boucle trouvée sur les chemins de la carte hors ligne : change de direction ou de distance.');
    return avecRelief(t.pts, null, true);
  }
  if (!navigator.onLine) throw new Error('Hors connexion et zone non téléchargée : télécharge d’abord la carte de cette zone (rubrique « Cartes »).');
  const j = await get(`/routes/loop?lat=${r3(dep[1])}&lon=${r3(dep[0])}&km=${km}&sport=${sport}&cap=${cap}`);
  return avecRelief(j.pts.map((p: number[]) => [p[1], p[0]] as LonLat), j.pts.map((p: number[]) => p[2] ?? null), false);
}

/** Longueur, et dénivelé : altitudes données (BRouter, GPX) sinon relief. */
export async function avecRelief(pts: LonLat[], alt: (number | null)[] | null, local: boolean): Promise<Calc> {
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i])); const km = cum[cum.length - 1] / 1000;
  if (alt && alt.filter((x) => x != null).length >= pts.length * 0.8) {
    const d: number[] = [], h: number[] = []; alt.forEach((a, i) => { if (a != null) { d.push(cum[i]); h.push(a); } });
    const pr = profilDe(d, h); return { pts, km, dplus: pr.dplus, dmoins: pr.dmoins, prof: { d: pr.d, h: pr.h }, local };
  }
  const ech = pts.length > 2000 ? pts.filter((_, i) => i % Math.ceil(pts.length / 2000) === 0 || i === pts.length - 1) : pts;
  const p = await profil(lireRelief, ech).catch(() => null);
  return p ? { pts, km, dplus: p.dplus, dmoins: p.dmoins, prof: { d: p.d, h: p.h }, local } : { pts, km, dplus: null, dmoins: null, prof: null, local };
}
