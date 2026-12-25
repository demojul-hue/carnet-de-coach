/**
 * Bornes des 5 zones cardiaques (bpm, début de Z2, Z3, Z4, Z5), une seule règle pour Progrès et pour le plan.
 * - FC de repos connue : Karvonen (FC cible = repos + % × (FC max − repos)), bornes à 60, 70, 80 et 90 % de la réserve
 *   (cite('karvonen1957') pour la formule ; les pourcentages des zones sont des repères d'entraîneurs, pas une mesure).
 *   Choix de Julien (déc. 2026) : plus juste que le % de FC max pour un coureur entraîné dont le cœur au repos est bas.
 * - Sans FC de repos : échelle de Seiler en % de FC max (72, 82, 87, 92 %), cite('seiler2010').
 * Un test d'effort saisi (core/testeffort.ts) passe avant les deux.
 */
export type ZonesFc = { bornes: [number, number, number, number]; methode: 'karvonen' | 'fcmax' };
export const KARVONEN = [0.6, 0.7, 0.8, 0.9] as const;
export const SEILER = [0.72, 0.82, 0.87, 0.92] as const;
const ok = (x: unknown, lo: number, hi: number): x is number => typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi;
export function zonesFc(hrMax: number, hrRest?: number | null): ZonesFc {
  if (ok(hrRest, 30, 100) && hrMax - hrRest >= 60) {
    const r = hrMax - hrRest;
    return { bornes: KARVONEN.map((p) => Math.round(hrRest + p * r)) as ZonesFc['bornes'], methode: 'karvonen' };
  }
  return { bornes: SEILER.map((p) => Math.round(p * hrMax)) as ZonesFc['bornes'], methode: 'fcmax' };
}
/**
 * Allures d'endurance (s/km, [rapide, lente]) : 70 à 80 % (65 à 75 % du 7 au 25 déc.) de la vitesse au seuil (avant le 7 déc. au soir : 72 à 82 %) (T de Daniels, l'allure tenue environ
 * une heure). Règle de terrain (choix de Julien, déc. 2026) : c'est 57 à 65 % de la VMA environ, le bas de l'« endurance
 * fondamentale » des entraîneurs français ; les allures E de Daniels (78 à 87 % de la vitesse au seuil) étaient plus vives.
 */
/** Bornes de l'endurance en part de la vitesse au seuil [rapide, lente]. 7 déc. 2026 : 72–82 % jugé un peu vif par Julien → 65–75 %. */
/** 25 déc. 2026 : 65–75 % gardé (choix de judo après la revue des 500 plans) ; seule la sortie longue se compte à la borne rapide (engine.ts, spec.lp). */
/** 25 déc. 2026 (après-midi) : 70–80 % (choix de judo, « Lance tout » pour viser 10/10 à la revue coach) : plus proche de Daniels, 10 à 15 % de km en plus à temps égal. */
export const ENDURANCE = [0.8, 0.7] as const;
export const enduranceSeuil = (T: number): [number, number] => [T / ENDURANCE[0], T / ENDURANCE[1]];
