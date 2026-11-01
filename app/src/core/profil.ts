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

/** FTP estimée d'après les sorties à vélo des 90 derniers jours : 95 % de la meilleure puissance sur 20 min si la montre la
 *  donne (protocole de Coggan), sinon 95 % de la meilleure puissance normalisée d'une sortie de 50 à 90 min (estimation basse). */
export function estimFtp(autres: { date: number; sport: string; mov: number; np?: number | null; p20?: number | null }[], today: number): { ftp: number; base: 'p20' | 'np'; date: number } | null {
  const v = autres.filter((a) => a.sport === 'bike' && a.date > today - 90 * 86400e3);
  const p20 = v.filter((a) => a.p20).sort((a, b) => b.p20! - a.p20!)[0];
  if (p20) return { ftp: Math.round(p20.p20! * 0.95), base: 'p20', date: p20.date };
  const np = v.filter((a) => a.np && a.mov >= 50 * 60 && a.mov <= 90 * 60).sort((a, b) => b.np! - a.np!)[0];
  return np ? { ftp: Math.round(np.np! * 0.95), base: 'np', date: np.date } : null;
}
/** Repère de CSS d'après les séances de natation des 90 derniers jours : meilleure allure moyenne au 100 m sur une séance
 *  d'au moins 800 m et 15 min. Une séance entière comprend des pauses : le vrai seuil est souvent plus rapide (estimation). */
export function estimCss(autres: { date: number; sport: string; km: number; mov: number }[], today: number): { css: number; date: number } | null {
  const s = autres.filter((a) => a.sport === 'swim' && a.date > today - 90 * 86400e3 && a.km >= 0.8 && a.mov >= 900).map((a) => ({ p: a.mov / (a.km * 10), date: a.date })).filter((x) => x.p >= 55 && x.p <= 240).sort((a, b) => a.p - b.p)[0];
  return s ? { css: Math.round(s.p), date: s.date } : null;
}
