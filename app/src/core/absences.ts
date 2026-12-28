/* Jours sans course prévus d'avance (vacances, ski, déplacement…), demande de judo, 28 déc. 2026 : on les indique en créant
   l'objectif, et le plan se construit autour. Module pur : dates → jours du plan, blocs, reprise, textes. Le placement des
   séances est dans engine.ts (« poserAbsences »).
   - 5 jours de suite au plus : le niveau ne baisse pas (Daniels, FVDOT : ×1,000 jusqu'à 5 jours) ; la première séance est facile.
   - 6 jours et plus : reprise facile aussi longue que l'arrêt (4 semaines au plus), d'abord à 60 % puis à 80 % des séances
     prévues ; 50 % puis 75 % dès 14 jours. Règle de terrain de Tempo, pas un résultat d'étude.
   - « Je peux courir un peu » (peu, choix de judo, 28 déc. 2026) : 3 sorties par semaine au plus : footings de 20 à 40 min, pas
     de séance dure, sortie longue à 60 % et 1 h 30 au plus ; la semaine devient légère, sans reprise après (on a couru). Règle de terrain. */
export interface Periode { /** AAAA-MM-JJ, compris */ de: string; /** AAAA-MM-JJ, compris */ a: string; /** on peut courir un peu */ peu?: boolean }
/** Jour du plan : w = semaine (1 = la première), d = 0 lundi … 6 dimanche ; peu = on peut courir un peu ce jour-là. */
export interface JourPlan { w: number; d: number; peu?: boolean }
export interface Bloc { a: number; b: number; n: number }

const DAY = 864e5;
const num = (iso: string): number => /^\d{4}-\d{2}-\d{2}$/.test(iso) ? Math.round(Date.parse(iso + 'T00:00:00Z') / DAY) : NaN;

/** Ce qui ne va pas dans une période, en une phrase ; null si elle est bonne. */
export function erreurPeriode(p: Partial<Periode>, auj: string, course?: string | null): string | null {
  const a = num(p.de || ''), b = num(p.a || p.de || ''), c = num(course || '');
  if (isNaN(a)) return 'Indique le premier jour.';
  if (isNaN(b)) return 'Indique le dernier jour.';
  if (b < a) return 'Le dernier jour est avant le premier.';
  if (b < num(auj)) return 'Ces jours sont passés.';
  if (b - a >= 92) return 'Plus de 3 mois : crée plutôt ton plan à ton retour.';
  if (!isNaN(c) && a <= c && b >= c) return 'Ta course tombe dans ces jours : change une des dates.';
  if (!isNaN(c) && a > c) return 'Ces jours sont après ta course.';
  return null;
}

/** Périodes → jours du plan. `lundi` = lundi de la première semaine (AAAA-MM-JJ). Sans doublon, triés ; un jour sans course
    du tout l'emporte sur un jour « un peu » qui le chevauche. */
export function joursAbsence(ps: Periode[] | null | undefined, lundi: string): JourPlan[] {
  const l = num(lundi), s = new Map<number, boolean>(); if (isNaN(l)) return [];
  for (const p of ps || []) { const a = num(p.de), b = num(p.a || p.de); if (isNaN(a) || isNaN(b) || b < a || b - a >= 92) continue; for (let x = Math.max(a, l); x <= b; x++) s.set(x - l, (s.get(x - l) ?? true) && !!p.peu); }
  return [...s.keys()].sort((x, y) => x - y).map((g) => ({ w: Math.floor(g / 7) + 1, d: g % 7, ...(s.get(g) ? { peu: true } : {}) }));
}

/** Jours de suite regroupés (index 0 = lundi de la première semaine). */
export function blocs(gs: number[]): Bloc[] {
  const out: Bloc[] = [];
  for (const g of [...new Set(gs)].sort((x, y) => x - y)) { const l = out[out.length - 1]; if (l && g === l.b + 1) { l.b = g; l.n++; } else out.push({ a: g, b: g, n: 1 }); }
  return out;
}

/** Part des séances prévues pendant la reprise (jours où elle vaut 1 : absents). */
export function reprise(bs: Bloc[]): Map<number, number> {
  const m = new Map<number, number>();
  for (const b of bs) {
    if (b.n < 6) continue;
    const n = Math.min(b.n, 28), [f1, f2] = b.n >= 14 ? [0.5, 0.75] : [0.6, 0.8];
    for (let k = 0; k < n; k++) { const g = b.b + 1 + k; m.set(g, Math.min(m.get(g) ?? 1, k < Math.ceil(n / 2) ? f1 : f2)); }
  }
  return m;
}
