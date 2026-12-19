// Niveau (VDOT) estimé par le cardio, quand aucune performance récente ne le dit : sans course ni effort maximal, les sorties
// d'entraînement donnent un VDOT de « performance » trop bas (on ne court pas à fond un footing), et un débutant n'en a parfois
// aucun de valable. Module pur, testé dans app/test/vdotcardio.test.ts.
//
// Principe : le pourcentage de la fréquence cardiaque de réserve correspond à peu près au pourcentage de la VO2 de réserve
// (Swain et Leutholtz 1997, repris par l'ACSM). Pour une sortie régulière d'au moins 20 min :
//   VO2 de l'allure (Daniels) = 3,5 + (VO2max − 3,5) × %FCR  →  VO2max ≈ 3,5 + (VO2(allure) − 3,5) ÷ %FCR.
// On garde les sorties entre 55 et 92 % de FCR (en dessous, la relation est floue ; au-dessus, c'est presque un effort maximal),
// sans grand dénivelé, et on prend la médiane des 8 meilleures estimations des 90 derniers jours. La dérive cardiaque des sorties
// longues fait monter la FC moyenne : l'estimation est donc plutôt prudente. Précision attendue : quelques points de VDOT
// (estimation, dite comme telle dans l'interface).

export interface RunC { date: number; km: number; mov: number; hrAvg?: number | null; elev?: number | null; asc?: number | null; outlier?: boolean }
const vo2 = (vMin: number) => -4.6 + 0.182258 * vMin + 0.000104 * vMin * vMin; // vitesse en m/min

export function vdotCardio(runs: RunC[], hrRest: number | null | undefined, hrMax: number | null | undefined, today: number): { vdot: number; n: number } | null {
  if (!hrRest || !hrMax || hrMax - hrRest < 40) return null;
  const est: number[] = [];
  for (const r of runs) {
    if (r.outlier || !r.hrAvg || r.date < today - 90 * 86400e3 || r.date > today + 86400e3 || r.mov < 1200 || r.km < 3) continue;
    if ((r.asc || r.elev || 0) / r.km > 20) continue;
    const fcr = (r.hrAvg - hrRest) / (hrMax - hrRest); if (fcr < 0.55 || fcr > 0.92) continue;
    const v = (r.km * 1000) / (r.mov / 60); const x = 3.5 + (vo2(v) - 3.5) / fcr;
    if (x > 20 && x < 90) est.push(x);
  }
  if (est.length < 3) return null;
  const top = est.sort((a, b) => b - a).slice(0, 8); const m = top.length >> 1;
  const med = top.length % 2 ? top[m] : (top[m - 1] + top[m]) / 2;
  return { vdot: Math.round(med * 10) / 10, n: est.length };
}
