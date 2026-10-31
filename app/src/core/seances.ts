// Familles de séances (une couleur chacune, partout dans l'appli) et conformité d'une séance faite au plan.
// La fourchette 70–130 % du prévu est une règle du carnet, pas une valeur publiée.

export type Famille = 'facile' | 'longue' | 'seuil' | 'vo2' | 'course' | 'repos';
export type Conformite = 'conforme' | 'a-cote' | 'manquee' | 'a-venir';

const FAMILLES: Record<string, Famille> = {
  E: 'facile', rec: 'facile', opener: 'facile',
  L: 'longue', MLR: 'longue', Lq: 'longue',
  T: 'seuil',
  I: 'vo2', R: 'vo2', cotes: 'vo2',
  M: 'course', HM: 'course', K10: 'course', K5: 'course', race: 'course',
  X: 'repos',
  // multisport : la famille suit l'intensité
  swimE: 'facile', bikeE: 'facile', runE: 'facile', multiE: 'facile', swimL: 'longue', bikeL: 'longue', multiL: 'longue', swimQ: 'seuil', bikeQ: 'seuil', multiQ: 'seuil', brick: 'course',
};

/** `type` = valeur de `sessType` (ui/plan.ts). Un type inconnu compte comme facile. */
export function famille(type: string): Famille { return FAMILLES[type] ?? 'facile'; }

export const BAS = 0.7, HAUT = 1.3;

/** `faitKm` = distance courue ce jour-là (null si aucune sortie) ; `passe` = le jour est terminé. */
export function conformite(o: { prevuKm: number; faitKm: number | null; coche: boolean; passe: boolean }): Conformite {
  if (!(o.prevuKm > 0)) return 'a-venir';
  if (o.faitKm != null && o.faitKm > 0) {
    const r = o.faitKm / o.prevuKm;
    return r >= BAS && r <= HAUT ? 'conforme' : 'a-cote';
  }
  if (o.coche) return 'conforme';
  return o.passe ? 'manquee' : 'a-venir';
}
