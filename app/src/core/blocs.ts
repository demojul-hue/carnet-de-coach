// Découpage d'une sortie en échauffement, blocs de travail, récupérations et retour au calme, d'après ce qui a été
// réellement couru (tours de la montre, sinon temps au kilomètre, sinon répétitions retrouvées dans la vitesse).
// Module pur, testé dans app/test/blocs.test.ts. Sert à l'analyse des sorties (core/qualite.ts) : l'allure, la
// régularité et le faiblissement se jugent sur les blocs seulement, jamais sur la moyenne de toute la sortie.
//
//  1. Répétitions déjà retrouvées par core/reps.ts (au moins 3) : ce sont les blocs.
//  2. Sinon les tours de la montre (tours manuels ou découpage automatique), sinon les temps au kilomètre : deux groupes de
//     vitesse (k-moyennes pondérées par la durée) ; les segments rapides qui se suivent forment un bloc.
//     Il faut un écart d'au moins 10 % entre les deux groupes (l'allure marathon est environ 15 à 20 % plus rapide que le
//     footing) et des blocs plus rapides que ta zone facile. Au kilomètre, un kilomètre rapide isolé (descente,
//     accélération) n'est pas un bloc : il faut 2 km de suite ou 3 kilomètres rapides en tout ; sur un parcours vallonné,
//     seuls les tours comptent.
// Repères : règles de terrain, pas des seuils publiés.

import type { Reps } from './reps.ts';

export interface Seg { t: number; d: number; hr?: number | null }
export interface Bloc { t: number; d: number; v: number; hr: number | null; segs: number[]; /** allure de chaque segment du bloc (s/km) */ sp: number[] }
/** Zone d'allure d'un bloc : vitesse (allure du mile), VO2max, seuil, marathon/semi, facile. */
export type ZoneAllure = 'R' | 'I' | 'T' | 'M' | 'E';
export interface Decoupage {
  source: 'reps' | 'tours' | 'km';
  blocs: Bloc[];
  /** récupérations entre deux blocs, en secondes */
  recs: number[];
  echauf: { t: number; d: number };
  retour: { t: number; d: number };
  /** allure (s/km) des segments faciles (hors blocs), null s'il n'y en a pas */
  facile: number | null;
  /** temps de travail total (s) et allure moyenne des blocs (s/km) */
  travail: number; allure: number;
  zone: ZoneAllure;
}
export interface Allures { E: [number, number]; M?: number; T: number; I: number; R: number }

/** Zone d'allure la plus proche (bornes au milieu de deux allures de référence). */
export function zoneAllure(p: number, a: Allures): ZoneAllure {
  const M = a.M ?? a.T * 1.045;
  if (p <= (a.R + a.I) / 2) return 'R';
  if (p <= (a.I + a.T) / 2) return 'I';
  if (p <= (a.T + M) / 2) return 'T';
  if (p <= (M + a.E[0]) / 2) return 'M';
  return 'E';
}

/** Deux groupes de vitesse (k-moyennes à une dimension, pondérées). */
function deuxGroupes(v: number[], w: number[]) {
  const s = [...v].sort((a, b) => a - b); let lo = s[Math.floor(s.length * 0.2)], hi = s[Math.min(s.length - 1, Math.floor(s.length * 0.9))];
  for (let it = 0; it < 20; it++) {
    const thr = (lo + hi) / 2; let a = 0, wa = 0, b = 0, wb = 0;
    v.forEach((x, i) => { if (x < thr) { a += x * w[i]; wa += w[i]; } else { b += x * w[i]; wb += w[i]; } });
    if (!wa || !wb) break; lo = a / wa; hi = b / wb;
  }
  return { thr: (lo + hi) / 2, lent: lo, vite: hi };
}

const somme = (xs: Seg[]) => xs.reduce((o, s) => ({ t: o.t + s.t, d: o.d + s.d }), { t: 0, d: 0 });
const hrMoy = (xs: Seg[]) => { const h = xs.filter((s) => s.hr); return h.length ? Math.round(h.reduce((a, s) => a + (s.hr as number) * s.t, 0) / h.reduce((a, s) => a + s.t, 0)) : null; };

function depuisSegments(S: Seg[], source: 'tours' | 'km', a: Allures): Decoupage | null {
  const L = S.filter((s) => s.t > 5 && s.d > 10);
  if (L.length < 3) return null;
  const v = L.map((s) => s.d / s.t), g = deuxGroupes(v, L.map((s) => s.t));
  if (g.vite < g.lent * 1.1) return null;
  const vite = L.map((s, i) => v[i] >= g.thr && s.t >= 15);
  const blocs: Bloc[] = []; let cur: number[] = [];
  const ferme = () => { if (cur.length) { const xs = cur.map((i) => L[i]); const o = somme(xs); blocs.push({ t: o.t, d: o.d, v: o.d / o.t, hr: hrMoy(xs), segs: [...cur], sp: xs.map((x) => x.t / (x.d / 1000)) }); cur = []; } };
  L.forEach((_, i) => { if (vite[i]) cur.push(i); else ferme(); }); ferme();
  // blocs plus rapides que la zone facile
  const ok = blocs.filter((b) => 1000 / b.v < a.E[0] * 0.98);
  if (!ok.length) return null;
  const travail = ok.reduce((s, b) => s + b.t, 0);
  if (source === 'km' && !ok.some((b) => b.segs.length >= 2) && ok.length < 3) return null;
  if (travail < 180) return null;
  // toute la sortie rapide : pas de blocs, une allure soutenue (course, tempo continu)
  const tot = somme(L);
  if (travail > tot.t * 0.92) return null;
  const premier = ok[0].segs[0], dernier = ok[ok.length - 1].segs[ok[ok.length - 1].segs.length - 1];
  const recs: number[] = [];
  for (let k = 1; k < ok.length; k++) { const a0 = ok[k - 1].segs[ok[k - 1].segs.length - 1] + 1, b0 = ok[k].segs[0]; recs.push(Math.round(somme(L.slice(a0, b0)).t)); }
  const lents = L.filter((_, i) => !ok.some((b) => b.segs.includes(i)));
  const fl = somme(lents);
  const dist = ok.reduce((s, b) => s + b.d, 0);
  const allure = travail / (dist / 1000);
  return { source, blocs: ok, recs, echauf: somme(L.slice(0, premier)), retour: somme(L.slice(dernier + 1)), facile: fl.d > 0 ? fl.t / (fl.d / 1000) : null, travail, allure, zone: zoneAllure(allure, a) };
}

export interface RunB { reps?: Reps | null; laps?: Seg[] | null; splits?: number[] | null; km: number; mov: number; asc?: number | null; elev?: number | null }

/** Découpage de la sortie, ou null si elle a été courue d'une traite (footing, sortie longue régulière, course). */
export function decouper(r: RunB, a: Allures): Decoupage | null {
  const R = r.reps;
  if (R && R.reps && R.reps.length >= 3) {
    const blocs: Bloc[] = R.reps.map((x, i) => ({ t: x.t, d: x.d, v: x.v, hr: x.hr ?? null, segs: [i], sp: [1000 / x.v] }));
    const travail = blocs.reduce((s, b) => s + b.t, 0), dist = blocs.reduce((s, b) => s + b.d, 0);
    const recT = R.recs.reduce((s, x) => s + x, 0);
    const reste = Math.max(0, r.mov - travail - recT), resteD = Math.max(0, r.km * 1000 - dist);
    const allure = travail / (dist / 1000);
    return { source: 'reps', blocs, recs: R.recs.slice(), echauf: { t: reste, d: resteD }, retour: { t: 0, d: 0 }, facile: resteD > 500 ? reste / (resteD / 1000) : null, travail, allure, zone: zoneAllure(allure, a) };
  }
  const laps = (r.laps || []).filter((l) => l.t > 0);
  // tours manuels ou automatiques : au moins 3 tours, sinon le temps au kilomètre
  if (laps.length >= 3) { const d = depuisSegments(laps, 'tours', a); if (d) return d; }
  // au kilomètre, sur un parcours vallonné (12 m de D+ par km et plus), côtes et descentes ressemblent à des blocs
  const vallonne = r.km > 0 && (r.asc || r.elev || 0) / r.km >= 12;
  const sp = (r.splits || []).filter((x) => x > 120 && x < 900);
  if (sp.length >= 4 && !vallonne) return depuisSegments(sp.map((t) => ({ t, d: 1000 })), 'km', a);
  return null;
}
