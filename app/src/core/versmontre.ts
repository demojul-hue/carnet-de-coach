// Séance du plan (spec.seq d'engine.ts) → étapes pour la montre : fichier .fit (core/fitwkt.ts) ou calendrier COROS
// (serveur, /coros/workouts). Module pur, testé dans app/test/versmontre.test.ts.
// Une étape sans allure chiffrée (côtes, fartlek, gammes, récupération) part sans cible : la montre guide la durée seulement.
import type { Etape } from './fitwkt.ts';

export interface Allures { E: [number, number]; [k: string]: number | [number, number] | undefined }
/* eslint-disable @typescript-eslint/no-explicit-any */

/** Largeur de la cible autour d'une allure unique : ± 1,5 %, la même marge que « Réussie si » d'Aujourd'hui (règle de terrain). */
const MARGE = 0.015;

function cible(P: Allures, p: string | undefined): { paceLow?: number; paceHigh?: number } {
  const v = P[p || 'E'];
  if (Array.isArray(v)) return { paceLow: Math.round(v[0]), paceHigh: Math.round(v[1]) };
  if (typeof v === 'number' && v > 0) return { paceLow: Math.round(v * (1 - MARGE)), paceHigh: Math.round(v * (1 + MARGE)) };
  return {};
}
const NOM: Record<string, string> = { E: 'Facile', M: 'Allure marathon', T: 'Seuil', I: 'VMA', R: 'Vitesse', hill: 'Côte', fart: 'Allègre' };

export function versEtapes(spec: any, P: Allures): Etape[] {
  const out: Etape[] = [];
  for (const g of (spec && spec.seq) || []) {
    if (g.k === 'wu') out.push({ kind: 'warmup', label: 'Échauffement', distanceM: Math.round(g.km * 1000), ...cible(P, 'E') });
    else if (g.k === 'cd') out.push({ kind: 'cooldown', label: 'Retour au calme', distanceM: Math.round(g.km * 1000) });
    else if (g.k === 'run') out.push({ kind: 'active', label: NOM[g.p || 'E'] || 'Course', distanceM: Math.round(g.km * 1000), ...cible(P, g.p) });
    else if (g.k === 'drills') out.push({ kind: 'active', label: 'Gammes', durationS: 300 });
    else if (g.k === 'strides') out.push({ kind: 'repeat', label: 'Lignes droites', reps: g.n, steps: [{ kind: 'active', label: 'Ligne droite', distanceM: 80 }, { kind: 'recovery', label: 'Retour en marchant', durationS: 60 }] });
    else if (g.k === 'walk') out.push({ kind: 'repeat', label: 'Course-marche', reps: g.n, steps: [{ kind: 'active', label: 'Course', durationS: g.run }, { kind: 'recovery', label: 'Marche', durationS: g.walk }] });
    else if (g.k === 'rep') {
      const eff: Etape = { kind: 'active', label: NOM[g.p] || 'Effort', ...(g.t ? { durationS: g.t } : { distanceM: Math.round(g.d) }), ...cible(P, g.p) };
      // sans durée ni distance (descente d'une côte, par exemple) : la montre attend un appui sur « tour »
      const rec: Etape | null = g.rec ? { kind: 'recovery', label: 'Récupération', ...(g.rec.t ? { durationS: g.rec.t } : g.rec.d ? { distanceM: Math.round(g.rec.d) } : {}) } : null;
      if (g.n > 1) out.push({ kind: 'repeat', label: `${g.n} fois`, reps: g.n, steps: rec ? [eff, rec] : [eff] });
      else { out.push(eff); if (rec) out.push(rec); }
      if (g.apres) out.push({ kind: 'recovery', label: 'Récupération', durationS: g.apres });
    }
  }
  return out;
}
