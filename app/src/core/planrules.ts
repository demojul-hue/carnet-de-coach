// Règles de construction d'un plan, séparées du générateur pour pouvoir être testées. Les seuils sont des règles de terrain du carnet,
// sauf mention contraire : la part de la sortie longue (Daniels : 25–30 % du volume pour un coureur qui court 5 fois ou plus par
// semaine ; à 3 sorties, elle pèse naturellement près de 40 %) et la prudence sur la progression du volume (Nielsen 2014 : les hausses
// brutales sont associées aux blessures ; ici, au plus +30 % sur la meilleure moyenne de 8 semaines, par paliers).

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const r2 = (x: number) => Math.round(x * 100) / 100;

/** Part du volume hebdomadaire consacrée à la sortie longue. */
export function partLongue(nRuns: number, phase: string, dist: number): number {
  const base = r2(clamp(1 / Math.max(1, nRuns) + 0.05, 0.27, 0.42));
  if (phase === 'spécifique' && dist === 42195) return Math.max(0.32, r2(base + 0.03));
  if (phase === 'affûtage') return Math.max(0.22, r2(base - 0.03));
  return base;
}

/**
 * Volume hebdomadaire visé au sommet de la préparation (km). `peak` : facteur propre à la distance ; `best` : meilleure moyenne de
 * 8 semaines ; `semainesTravail` : semaines de développement et de spécifique hors semaines allégées. Plus il y a de semaines pour
 * monter, plus la marge au-dessus de `best` est large (de +10 % à +28 %), moins à haut volume (−5 points dès 60 km/sem, −10 dès 80).
 */
export function plafondVolume(x: { cap0: number; best: number; peak: number; semainesTravail: number }): number {
  const marge = 1.10 + 0.0225 * clamp(x.semainesTravail, 0, 8) - (x.best >= 80 ? 0.10 : x.best >= 60 ? 0.05 : 0);
  const pk = Math.min(Math.max(x.cap0, x.best * 0.9) * x.peak, x.best * marge, x.cap0 * 1.6);
  return Math.max(x.cap0, pk);
}

export type ProfilQualite = 'debutant' | 'regulier' | 'confirme';
/** Quel type de séances de qualité convient : pas d'intervalles de VO2max sous 25 km/sem ou VDOT 35 (Daniels : bâtir la base d'abord). */
export function profilQualite(x: { Wk: number; nRuns: number; vdot: number }): ProfilQualite {
  if (x.Wk < 25 || x.vdot < 35) return 'debutant';
  if (x.Wk >= 70 && x.nRuns >= 5) return 'confirme';
  return 'regulier';
}

/** Échauffement + retour au calme d'une séance de qualité, en km (3 à 6). */
export const echauffement = (Wk: number) => clamp(Wk * 0.07, 3, 6);

/** Un footing ne descend pas sous 3 km : on garde le nombre de sorties choisi plutôt que de supprimer la séance. */
export const kmFootingMin = (km: number) => (Number.isFinite(km) && km > 3 ? km : 3);
