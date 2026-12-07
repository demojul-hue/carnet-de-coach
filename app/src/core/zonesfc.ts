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
 * Allures d'endurance (s/km, [rapide, lente]) : 72 à 82 % de la vitesse au seuil (T de Daniels, l'allure tenue environ
 * une heure). Règle de terrain (choix de Julien, déc. 2026) : c'est 63 à 72 % de la VMA environ, l'« endurance
 * fondamentale » des entraîneurs français ; les allures E de Daniels (78 à 87 % de la vitesse au seuil) étaient plus vives.
 */
export const enduranceSeuil = (T: number): [number, number] => [T / 0.82, T / 0.72];
