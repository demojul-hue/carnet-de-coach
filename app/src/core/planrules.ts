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
 * 8 semaines ; `semainesTravail` : semaines de développement et de spécifique hors semaines légères. Plus il y a de semaines pour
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
 * Volume de référence au sommet d'une préparation : il dépend d'abord du NIVEAU du coureur (VDOT), puis un peu de la distance.
 * Repères (km/sem au pic, objectif 10 km) : VDOT 35 → 30, 40 → 40, 45 → 52, 50 → 65, 55 → 80, 60 → 95, 65 → 115, 70 → 135.
 * Cohérents avec les volumes observés : amateurs de Vickers 2016 (le volume suit le niveau), fondeurs de très haut niveau
 * 160–200 km/sem (Haugen 2022), et avec la relation de Tanda 2011 (volume, allure d'entraînement → allure marathon).
 * Distance : × 0,95 au 5 km, × 1,1 au semi, × 1,2 au marathon et au-delà. Borné par le nombre de sorties (13 km par sortie + 8).
 * Règle de terrain de Tempo : atteint par paliers de +10 %/sem (+5 % avec un facteur de risque ; Buist 2008, Nielsen 2014), sans autre plafond que le temps disponible.
 */
const NIVEAU: Array<[number, number]> = [[30, 22], [35, 30], [40, 40], [45, 52], [50, 65], [55, 80], [60, 95], [65, 115], [70, 135], [80, 170]];
export function volumeNiveau(vdot: number): number {
  if (!Number.isFinite(vdot)) return 0;
  if (vdot <= NIVEAU[0][0]) return NIVEAU[0][1];
  for (let i = 0; i < NIVEAU.length - 1; i++) {
    const [a, va] = NIVEAU[i], [b, vb] = NIVEAU[i + 1];
    if (vdot <= b) return va + ((vdot - a) / (b - a)) * (vb - va);
  }
  return NIVEAU[NIVEAU.length - 1][1];
}
/** Niveau qui règle le volume : le plus haut du niveau actuel et de celui qu'exige le temps visé (un semi en 1:11 demande le volume d'un VDOT 64). */
export const niveauVise = (vdot: number, vdotObjectif: number | null | undefined): number => Math.max(vdot, Number.isFinite(vdotObjectif as number) ? (vdotObjectif as number) : 0);
/** Sorties par semaine pour porter un volume : environ 15 km par sortie, de 3 à 7 ; au-delà de 105 km, des doublés. */
export const sortiesPour = (km: number): number => clamp(Math.ceil(km / 15), 3, 7);
export function volumeCible(x: { dist: number; vdot: number; nRuns?: number }): number {
  const km = x.dist / 1000;
  if (!Number.isFinite(km) || km < 4) return 0; // demi-fond sur piste : l'intensité prime, le volume reste proche de l'actuel
  const fDist = km < 7.5 ? 0.95 : km < 15 ? 1 : km < 30 ? 1.1 : 1.2;
  // plancher par distance (revue coach des 500 plans, 25 déc. 2026) : sous VDOT 45, le marathon montait à 40 km/sem et une
  // longue de 19 km ; repères de plans débutants publiés (Higdon : ≈ 64 km au pic marathon, ≈ 40 km au semi)
  const plancher = km >= 40 ? 55 : km >= 20 ? 35 : 0;
  return Math.round(Math.max(volumeNiveau(x.vdot) * fDist, plancher));
}
/** Ancien plafond du pic (1,7 × le volume actuel + 10 km) : plus utilisé par le moteur depuis décembre 2026, gardé pour les tests. */
export function plafondAvecCible(pk: number, cible: number, cap0: number): number {
  return Math.max(pk, Math.min(cible, cap0 * 1.7 + 10));
}

/**
 * Volume au pic proposé par Tempo (km/sem), à comparer au volume que le coureur souhaite : c'est lui qui choisit.
 * - `histo` : ce que le coureur a déjà tenu sur 12 mois (meilleure moyenne sur 8 semaines, sinon moyenne, sinon volume actuel) ;
 * - `niveau` : volume de référence au pic pour son niveau (VDOT) et sa distance (volumeCible : Vickers 2016, Tanda 2011) ;
 * - la proposition dépend d'abord de l'OBJECTIF (demande de Julien, 8 déc. 2026) : `niveau` est calculé avec le VDOT que
 *   demande le chrono visé (vdotBut) et la distance ; elle ne descend pas sous le volume actuel `kmNow` et ne dépasse pas la
 *   limite de sécurité `secu` (temps disponible ; montée de 10 %/sem, 5 % avec un facteur de risque ; Buist 2008, Nielsen 2014). L'historique (`histo`) n'est plus qu'un
 *   repère affiché : avant, la proposition restait entre `histo` et `histo` + 25 %.
 * Le coureur choisit : la proposition se change librement, sans plafond (un avertissement seulement).
 * Fourchette : ± 8 % autour de la proposition, dans la même limite.
 */
export function volumePropose(x: { kmNow: number; moyAn?: number | null; hautAn?: number | null; vdot: number; dist: number; secu: number }) {
  const kmNow = Math.max(0, x.kmNow || 0);
  const histo = Math.max(kmNow, x.hautAn || 0, x.moyAn || 0);
  const niveau = volumeCible({ dist: x.dist, vdot: x.vdot }) || histo;
  const secu = Math.max(kmNow, x.secu);
  const conseil = Math.round(Math.min(Math.max(niveau, kmNow), secu));
  const bas = Math.round(Math.min(conseil * 0.92, secu));
  const haut = Math.round(Math.min(Math.max(conseil * 1.08, conseil + 2), secu));
  return { conseil, bas: Math.min(bas, conseil), haut: Math.max(haut, conseil), histo: Math.round(histo), niveau: Math.round(niveau), secu: Math.round(secu) };
}
