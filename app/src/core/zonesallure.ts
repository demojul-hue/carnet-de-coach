/**
 * Allures des 5 zones (s/km, [rapide, lente]), une seule règle pour Progrès et pour le plan (demande de judo, 9 déc. 2026 :
 * « elles doivent concorder »). Tirées des allures de Daniels du même VDOT (cite('daniels')) :
 *   Z1 récupération : plus lent que le bas de E (moins de 59 % de la VO2max), affiché « au-delà de » ;
 *   Z2 endurance : la plage E (59 à 74 % de la VO2max) ;
 *   Z3 tempo : de E à mi-chemin entre M et T (l'allure marathon au milieu) ;
 *   Z4 seuil : de mi-chemin M–T à mi-chemin T–I (l'allure T au milieu) ;
 *   Z5 VO2max et vitesse : de mi-chemin T–I jusqu'à R (I et R dedans).
 * Les bornes à mi-chemin sont une règle de Tempo pour que les zones se touchent sans trou ; les allures E, M, T, I et R
 * sont celles de Daniels. La correspondance Z1–Z5 ↔ E, M, T, I/R est celle des échelles à 5 zones des montres.
 */
export interface AlluresDaniels { E: [number, number]; M: number; T: number; I: number; R: number }
export function zonesAllure(P: AlluresDaniels): [number, number][] {
  const MT = (P.M + P.T) / 2, TI = (P.T + P.I) / 2;
  return [[P.E[1], P.E[1] * 1.08], [P.E[0], P.E[1]], [MT, P.E[0]], [TI, MT], [P.R, TI]];
}
/** Zone d'une allure de séance (clé du plan) : la même échelle que zonesAllure. */
export const ZONE_DE: Record<string, string> = { E: 'Z2', REC: 'Z1', M: 'Z3', T: 'Z4', I: 'Z5', R: 'Z5', hill: 'Z5', fart: 'Z2–Z4', K3: 'Z5', K5: 'Z5', K10: 'Z4' };
