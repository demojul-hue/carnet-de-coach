/**
 * Allures des 5 zones cardiaques de Progrès (s/km, [rapide, lente]).
 * Z1–Z2 : allures du coureur à ces fréquences cardiaques (régression FC–vitesse de ses sorties) ou de Daniels ;
 * Z4–Z5 : seuil et VO2max de Daniels. Z3 (tempo, allure marathon) va de l'allure marathon à 8 % plus lent au plus
 * (règle de terrain de Tempo). Avant, Z3 allait jusqu'au début de Z2 : chez un coureur dont le facile est lent au
 * cardio, la plage couvrait 3:45 à 5:42/km et ne voulait plus rien dire.
 */
export function zonesAllure(eF: number, eS: number, M: number, T: number, I: number): [number, number][] {
  const z3Lent = Math.min(eF, M * 1.08);
  return [[eS, eS * 1.08], [eF, eS], [M, Math.max(M, z3Lent)], [T * 0.985, M], [I * 0.97, T * 0.985]];
}
