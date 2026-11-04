// Suivre un parcours et enregistrer sa sortie, sur le téléphone, avec ou sans réseau. Module pur, testé dans
// app/test/trace.test.ts.
// - Suivi : position projetée sur le parcours, distance faite et restante, écart ; on avance le long du parcours sans
//   sauter à l'autre bout d'une boucle (recherche autour de la dernière position connue d'abord).
// - Hors parcours : alerte quand l'écart dépasse 50 m sur deux positions de suite (règle reprise d'AllTrails) ; fin de
//   l'alerte sous 30 m. Une position imprécise (plus de 50 m) est ignorée.
// - Enregistrement : positions de plus de 40 m d'imprécision et sauts impossibles écartés ; temps en mouvement au-dessus
//   de 0,5 m/s ; D+ avec hystérésis (altitude GPS ou relief).
import { dist, type LonLat } from './routage.ts';
import { denivele } from './relief.ts';

export interface Proj { i: number; t: number; d: number; ecart: number }

/** Projection de `p` sur le segment [a, b] (approximation plane locale). */
function surSegment(p: LonLat, a: LonLat, b: LonLat) {
  const k = Math.cos(p[1] * Math.PI / 180) * 111320, ky = 110540;
  const ax = (a[0] - p[0]) * k, ay = (a[1] - p[1]) * ky, vx = (b[0] - a[0]) * k, vy = (b[1] - a[1]) * ky; const L2 = vx * vx + vy * vy;
  const t = L2 ? Math.max(0, Math.min(1, -(ax * vx + ay * vy) / L2)) : 0; return { t, ecart: Math.hypot(ax + vx * t, ay + vy * t) };
}

export class Parcours {
  readonly pts: LonLat[]; readonly cum: number[]; readonly total: number;
  constructor(pts: LonLat[]) { this.pts = pts; this.cum = [0]; for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1] + dist(pts[i - 1], pts[i])); this.total = this.cum[this.cum.length - 1] || 0; }
  /** Projection la plus proche ; `pres` : distance déjà faite (on cherche d'abord dans les 1,5 km qui suivent). */
  projette(p: LonLat, pres?: number): Proj {
    let best: Proj | null = null;
    const essai = (i0: number, i1: number) => { for (let i = i0; i < i1; i++) { const s = surSegment(p, this.pts[i], this.pts[i + 1]); if (!best || s.ecart < best.ecart) best = { i, t: s.t, d: this.cum[i] + (this.cum[i + 1] - this.cum[i]) * s.t, ecart: s.ecart }; } };
    if (pres != null) {
      let i0 = 0; while (i0 < this.cum.length - 2 && this.cum[i0 + 1] < pres - 200) i0++;
      let i1 = i0; while (i1 < this.pts.length - 1 && this.cum[i1] < pres + 1500) i1++;
      essai(i0, Math.max(i1, i0 + 1)); if (best && (best as Proj).ecart < 60) return best;
    }
    best = null; essai(0, this.pts.length - 1); return best ?? { i: 0, t: 0, d: 0, ecart: Infinity };
  }
}

export interface EtatSuivi { fait: number; reste: number; ecart: number; hors: boolean; alerte: boolean; arrive: boolean }
export class Suivi {
  private n = 0; private fait = 0; hors = false; private p: Parcours; private boucle: boolean;
  constructor(p: Parcours) { this.p = p; this.boucle = p.pts.length > 2 && dist(p.pts[0], p.pts[p.pts.length - 1]) < 60; }
  /** Nouvelle position ; `alerte` vaut true seulement au moment où l'on sort du parcours. */
  position(pos: LonLat, precision = 10): EtatSuivi | null {
    if (precision > 50) return null;
    const pr = this.p.projette(pos, this.fait);
    // pas de retour en arrière de plus de 300 m (boucle, aller-retour) tant qu'on reste sur le parcours
    if (pr.ecart < 50 && (pr.d >= this.fait - 300 || !this.boucle)) this.fait = Math.max(this.fait - 300, pr.d);
    let alerte = false;
    if (pr.ecart > 50) { this.n++; if (this.n >= 2 && !this.hors) { this.hors = true; alerte = true; } }
    else { this.n = 0; if (pr.ecart < 30) this.hors = false; }
    const reste = Math.max(0, this.p.total - this.fait);
    return { fait: this.fait, reste, ecart: pr.ecart, hors: this.hors, alerte, arrive: reste < 40 && pr.ecart < 50 };
  }
}

export interface Point { lon: number; lat: number; alt?: number | null; t: number; acc?: number }
export interface Enreg { pts: Point[]; m: number; enMouvement: number; debut: number; fin: number; pause: boolean; sauts?: number }
export const nouvelEnreg = (t: number): Enreg => ({ pts: [], m: 0, enMouvement: 0, debut: t, fin: t, pause: false });

/** Ajoute une position à l'enregistrement (rend false si elle est écartée). */
export function ajoute(e: Enreg, p: Point): boolean {
  if (e.pause || (p.acc ?? 0) > 40) return false;
  const der = e.pts[e.pts.length - 1];
  if (der) {
    const d = dist([der.lon, der.lat], [p.lon, p.lat]), dt = (p.t - der.t) / 1000; if (dt <= 0) return false;
    if (d / dt > 30) { // plus de 108 km/h : saut de position ; trois de suite = c'était le point précédent qui était faux (position en cache)
      e.sauts = (e.sauts ?? 0) + 1; if (e.sauts < 3) return false;
      e.sauts = 0; e.pts.push(p); e.fin = p.t; return true;
    }
    e.sauts = 0;
    if (d < 3) { e.fin = p.t; return false; } // immobile : pas de point en plus
    e.m += d; if (d / dt >= 0.5 && dt < 120) e.enMouvement += dt;
  }
  e.pts.push(p); e.fin = p.t; return true;
}
export function bilan(e: Enreg) {
  const alts = e.pts.map((p) => p.alt ?? null); const dn = denivele(alts, 4);
  return { km: e.m / 1000, duree: (e.fin - e.debut) / 1000, enMouvement: e.enMouvement, dplus: alts.some((a) => a != null) ? dn.plus : null, dmoins: alts.some((a) => a != null) ? dn.moins : null, allure: e.m > 50 ? e.enMouvement / (e.m / 1000) : null };
}

/** Cap (degrés, 0 = nord) de a vers b. */
export function cap(a: LonLat, b: LonLat) {
  const r = Math.PI / 180; const y = Math.sin((b[0] - a[0]) * r) * Math.cos(b[1] * r); const x = Math.cos(a[1] * r) * Math.sin(b[1] * r) - Math.sin(a[1] * r) * Math.cos(b[1] * r) * Math.cos((b[0] - a[0]) * r);
  return (Math.atan2(y, x) / r + 360) % 360;
}
