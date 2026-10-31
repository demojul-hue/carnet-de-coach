// Profil principal de l'athlète : coureur, triathlète, rouleur (vélo) ou nageur. Il choisit les statistiques montrées :
// le VDOT, la VMA ou les projections de course ne servent qu'aux coureurs et aux triathlètes ; un rouleur voit sa FTP et
// ses zones de puissance, un nageur sa CSS et ses allures au 100 m. Module pur, testé dans app/test/profil.test.ts.
export type Profil = 'coureur' | 'triathlete' | 'cycliste' | 'nageur';
export const PROFILS: [Profil, string, string][] = [
  ['coureur', 'Coureur', 'Course à pied'],
  ['triathlete', 'Triathlète', 'Natation, vélo et course'],
  ['cycliste', 'Rouleur', 'Vélo'],
  ['nageur', 'Nageur', 'Natation'],
];
export const isProfil = (x: unknown): x is Profil => PROFILS.some(([p]) => p === x);
/** Sports suivis par profil. */
export const SPORTS: Record<Profil, ('run' | 'bike' | 'swim')[]> = { coureur: ['run'], triathlete: ['swim', 'bike', 'run'], cycliste: ['bike'], nageur: ['swim'] };
/** Pages propres à la course à pied (VDOT, VMA, allures, projections, records) : cachées aux rouleurs et aux nageurs. */
export const PAGES_COURSE = ['reference', 'progresser', 'projections', 'stats', 'labo', 'evolution'];
export function pagesCachees(p: Profil): string[] {
  if (p === 'cycliste' || p === 'nageur') return PAGES_COURSE;
  if (p === 'coureur') return ['sport'];
  return [];
}
/** Profil par défaut : le choix explicite, sinon la réponse du bilan, sinon le sport de l'objectif principal. */
export function profilDe(choix: unknown, bilan: unknown, objectif?: { kind?: string } | null): Profil {
  if (isProfil(choix)) return choix;
  if (isProfil(bilan)) return bilan;
  const k = objectif?.kind;
  return k === 'tri' ? 'triathlete' : k === 'bike' ? 'cycliste' : k === 'swim' ? 'nageur' : 'coureur';
}
/** Titre de la page de statistiques du sport. */
export const TITRE_SPORT: Record<Profil, string> = { coureur: 'Course', triathlete: 'Multisport', cycliste: 'Vélo', nageur: 'Natation' };

/** Zones de puissance en % de la FTP (Allen et Coggan). */
export const ZONES_FTP: [string, number, number | null][] = [
  ['Récupération active', 0, 55], ['Endurance', 56, 75], ['Tempo', 76, 90], ['Seuil', 91, 105], ['VO2max', 106, 120], ['Capacité anaérobie', 121, 150], ['Sprint', 151, null],
];
export function zonesPuissance(ftp: number) {
  return ZONES_FTP.map(([nom, a, b]) => ({ nom, de: Math.round((ftp * a) / 100), a: b == null ? null : Math.round((ftp * b) / 100) }));
}
/** Zones de natation autour de la CSS (s/100 m) : règle de terrain, à ± quelques secondes de l'allure seuil. */
export const ZONES_CSS: [string, number, number | null][] = [
  ['Récupération', 15, null], ['Endurance', 8, 15], ['Tempo', 3, 8], ['Seuil (CSS)', -2, 3], ['VO2max', -8, -2],
];
export function zonesNatation(css: number) {
  return ZONES_CSS.map(([nom, a, b]) => ({ nom, lent: b == null ? null : css + b, rapide: css + a }));
}
/** Puissance relative (W/kg). */
export const wkg = (ftp: number | null | undefined, kg: number | null | undefined) => (ftp && kg ? Math.round((ftp / kg) * 100) / 100 : null);
/** Allure moyenne de natation (s/100 m) d'une séance. */
export const allure100 = (mov: number, km: number) => (km > 0 ? mov / (km * 10) : null);
