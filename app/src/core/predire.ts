// Temps de course réalistes. Jusqu'au semi, les équivalences de Daniels (VDOT) sont bien calibrées chez les coureurs
// amateurs ; au marathon, elles sont trop rapides : la loi de Riegel donne un temps au moins 10 min trop rapide pour la
// moitié des coureurs amateurs (Vickers & Vertosick 2016, 2 303 coureurs). Leur modèle 1 corrige la vitesse prédite par
// le volume d'entraînement habituel :
//   v (m/s) = 0,16018617 + 0,83076202 × v_Riegel + 0,06423826 × (milles par semaine / 10)
// avec v_Riegel tirée du semi (exposant 1,07). Tempo garde le plus lent des deux temps (Daniels, Vickers), et applique
// l'exposant ainsi mesuré entre semi et marathon aux distances plus longues (trail en km-effort) : une extrapolation.
// Un marathon couru dans les 2 dernières années (écart d'endurance mesuré) reste prioritaire.

const vo2At = (v: number) => -4.6 + 0.182258 * v + 0.000104 * v * v;
const pctMax = (tm: number) => 0.8 + 0.1894393 * Math.exp(-0.012778 * tm) + 0.2989558 * Math.exp(-0.1932605 * tm);
export const vdotDe = (d: number, t: number) => { const tm = t / 60; return vo2At(d / tm) / pctMax(tm); };
/** Temps (s) d'après Daniels pour un VDOT et une distance (m). */
export function tempsDaniels(vdot: number, d: number): number {
  let lo = (d / 400) * 60, hi = (d / 50) * 60;
  for (let i = 0; i < 70; i++) { const mid = (lo + hi) / 2; if (vdotDe(d, mid) > vdot) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

const SEMI = 21097.5, MARA = 42195;
/** Marathon selon Vickers & Vertosick 2016 (modèle 1), à partir du temps au semi et du volume hebdomadaire (km). */
export function marathonVickers(tSemi: number, kmSemaine: number): number {
  const vR = MARA / (tSemi * Math.pow(MARA / SEMI, 1.07));
  const mi = Math.max(0, kmSemaine) / 1.609344;
  const v = 0.16018617 + 0.83076202 * vR + 0.06423826 * (mi / 10);
  return MARA / v;
}

export interface Contexte {
  /** volume habituel, km par semaine (moyenne des dernières semaines) */ kmSemaine: number;
  /** écart d'endurance mesuré sur un marathon récent (points de VDOT), sinon null */ marDef?: number | null;
}
/**
 * Temps réaliste (s) pour une distance (m) : Daniels jusqu'au semi ; au-delà, le plus lent de Daniels et du modèle de
 * Vickers (ou l'écart mesuré sur ton propre marathon).
 */
export function tempsRealiste(vdot: number, d: number, c: Contexte): number {
  if (d <= SEMI) return tempsDaniels(vdot, d);
  const tSemi = tempsDaniels(vdot, SEMI);
  const tMar = c.marDef != null ? tempsDaniels(vdot - c.marDef, MARA) : Math.max(tempsDaniels(vdot, MARA), marathonVickers(tSemi, c.kmSemaine));
  if (Math.abs(d - MARA) < 1) return tMar;
  // entre semi et marathon, et au-delà : loi de puissance avec l'exposant mesuré entre les deux
  const k = Math.log(tMar / tSemi) / Math.log(MARA / SEMI);
  return Math.max(tempsDaniels(vdot, d), tSemi * Math.pow(d / SEMI, k));
}
/** Exposant semi → marathon implicite (1,06 : très endurant ; 1,15 et plus : peu de volume). */
export function exposant(vdot: number, c: Contexte): number {
  return Math.log(tempsRealiste(vdot, MARA, c) / tempsDaniels(vdot, SEMI)) / Math.log(MARA / SEMI);
}
