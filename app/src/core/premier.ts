// Premier lancement (style « Piste ») : calculs purs des six questions. Niveau déclaré (VDOT de Daniels à partir d'un
// temps sur une distance), semaines jusqu'à l'objectif, temps visé estimé aujourd'hui, et ce qu'on enregistre.
// Formules de Daniels et Gilbert (les mêmes que core/util.ts, recopiées ici pour que ce module reste pur et testable
// sans navigateur) : VO2 d'une vitesse, part de VO2max tenable selon la durée.
const vo2At = (v: number) => -4.6 + 0.182258 * v + 0.000104 * v * v; // v en m/min
const pctMax = (tm: number) => 0.8 + 0.1894393 * Math.exp(-0.012778 * tm) + 0.2989558 * Math.exp(-0.1932605 * tm);
const vdotOf = (d: number, t: number) => { const tm = t / 60; return vo2At(d / tm) / pctMax(tm); };
const velAtVO2 = (vo2: number) => (-0.182258 + Math.sqrt(0.182258 ** 2 + 4 * 0.000104 * (vo2 + 4.6))) / (2 * 0.000104);
const paceAtPct = (vdot: number, p: number) => 60000 / velAtVO2(vdot * p);
function timeFor(vdot: number, d: number) { let lo = (d / 400) * 60, hi = (d / 50) * 60; for (let i = 0; i < 70; i++) { const mid = (lo + hi) / 2; if (vdotOf(d, mid) > vdot) lo = mid; else hi = mid; } return (lo + hi) / 2; }

export const DISTANCES = [5000, 10000, 21097.5, 42195] as const;
export type Dist = (typeof DISTANCES)[number];
/** Réponses du premier lancement. */
export type Fin = { prenom: string; age: number; sexe: 'M' | 'F'; sorties: number; km: number; niveau: { d: number; t: number } | null; objectif: { d: number; date: string } | null; montre: 'coros' | 'garmin' | 'aucune' };
/** Temps proposé au départ pour chaque distance (coureur loisir), en secondes. */
export const TEMPS_DEFAUT: Record<Dist, number> = { 5000: 1500, 10000: 3120, 21097.5: 6900, 42195: 14400 };

/** Niveau (VDOT) d'un temps déclaré, ou null si le temps n'est pas plausible (allure de 2:30 à 10:00/km). */
export function niveauDeclare(d: number, t: number): number | null {
  if (!(d > 0) || !(t > 0)) return null;
  const allure = t / (d / 1000); if (allure < 150 || allure > 600) return null;
  return Math.round(vdotOf(d, t) * 10) / 10;
}
/** Semaines entières entre aujourd'hui et la date de la course (YYYY-MM-DD), au moins 0. */
export function semaines(date: string, today: number): number {
  const t = Date.parse(date + 'T00:00:00Z'); if (!isFinite(t)) return 0;
  return Math.max(0, Math.floor((t - today) / (7 * 86400000)));
}
/** Ce que la durée de préparation permet, en une phrase (repères de terrain, pas une règle stricte). */
export function phraseSemaines(n: number, d: number): string {
  const min = d >= 42195 ? 12 : d >= 21097.5 ? 10 : 6;
  if (n < 3) return 'Très court : on visera surtout d’arriver frais.';
  if (n < min) return 'Un peu court : le plan ira à l’essentiel.';
  if (n > 30) return 'Large : on commence par une base solide.';
  return 'C’est bien pour te préparer.';
}
/** Temps estimé aujourd'hui sur la distance visée et allure seuil (88 % de la VO2max, Daniels). */
export function estimation(vdot: number, d: number) {
  return { temps: timeFor(vdot, d), seuil: paceAtPct(vdot, 0.88) };
}
/** Objectif au format de la page Objectifs (coach-goals). */
export function objectif(date: string, d: number) {
  return { date, dist: d, name: '', target: '', prio: 'A' };
}
