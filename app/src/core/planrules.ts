// Règles de construction d'un plan, séparées du générateur pour pouvoir être testées. Les seuils sont des règles de terrain de Tempo,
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

/**
 * Volume de référence au sommet d'une préparation, selon la distance visée, le niveau (VDOT) et le nombre de sorties.
 * Repères tirés des plans publiés pour coureurs amateurs (Daniels 2014 ; Pfitzinger & Douglas 2019 : premiers plans marathon
 * jusqu'à ~90 km/sem) puis volontairement modérés : 30 km au 5 km, 40 au 10 km, 52 au semi, 65 au marathon pour un VDOT 45.
 * C'est une cible, pas une obligation : elle n'est atteinte que par paliers (+7 % par semaine) et jamais au-delà de
 * 1,7 × le volume actuel + 10 km (prudence sur la progression : Nielsen 2014, Gabbett 2016). Règle de terrain de Tempo.
 */
export function volumeCible(x: { dist: number; vdot: number; nRuns: number }): number {
  const km = x.dist / 1000;
  if (!Number.isFinite(km) || km < 4) return 0; // demi-fond sur piste : l'intensité prime, le volume reste proche de l'actuel
  const P: Array<[number, number]> = [[5, 30], [10, 40], [21.1, 52], [42.2, 65], [80, 80], [160, 95]];
  let base = P[P.length - 1][1];
  for (let i = 0; i < P.length - 1; i++) {
    const [a, va] = P[i], [b, vb] = P[i + 1];
    if (km <= b) { const t = clamp(Math.log(km / a) / Math.log(b / a), 0, 1); base = va + (vb - va) * t; break; }
  }
  const niveau = clamp(1 + (x.vdot - 45) * 0.025, 0.7, 1.5); // VDOT 35 : −25 % ; VDOT 60 : +38 %
  const parSorties = Math.max(1, x.nRuns) * 13 + 8;           // 3 sorties : 47 km au plus ; 5 : 73 ; 6 : 86
  return Math.round(Math.min(base * niveau, parSorties));
}
/** Plafond du pic une fois la cible prise en compte : la cible relève le plafond, sans dépasser 1,7 × le volume actuel + 10 km. */
export function plafondAvecCible(pk: number, cible: number, cap0: number): number {
  return Math.max(pk, Math.min(cible, cap0 * 1.7 + 10));
}
