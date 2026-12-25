// Noms donnés tout seuls par la montre ou par Strava (« Outdoor Run », « Morning Run », « Pool Swim »…) : en français
// dans l'appli en français. Un nom choisi par la personne n'est jamais touché. Module pur, testé dans app/test/noms.test.ts.
const MOMENT = /^(?:early |late )?(?:morning|lunch|afternoon|evening|night)\s+/i;
const NOMS: [RegExp, string][] = [
  [/^(?:outdoor |road |easy |long )?run(?:ning)?$/i, 'Course à pied'],
  [/^(?:indoor run|treadmill(?: run(?:ning)?)?)$/i, 'Tapis de course'],
  [/^track run(?:ning)?$/i, 'Course sur piste'],
  [/^trail run(?:ning)?$/i, 'Trail'],
  [/^(?:outdoor |road |mountain |gravel )?(?:bike|biking|cycling|ride)$/i, 'Vélo'],
  [/^(?:indoor (?:bike|cycling|ride)|virtual ride)$/i, 'Home trainer'],
  [/^(?:pool |lap )?swim(?:ming)?$/i, 'Natation'],
  [/^open water(?: swim(?:ming)?)?$/i, 'Natation en eau libre'],
  [/^hik(?:e|ing)$/i, 'Randonnée'],
  [/^(?:outdoor )?walk(?:ing)?$/i, 'Marche'],
];
/** Nom français d'un nom automatique, ou null si la personne a choisi ce nom. */
export function nomAuto(nom: unknown): string | null {
  const n = String(nom ?? '').trim().replace(MOMENT, '');
  if (/^course à pied$/i.test(n)) return 'Course à pied';
  const x = NOMS.find(([re]) => re.test(n)); return x ? x[1] : null;
}
/** Nom à afficher : traduit s'il est automatique et que l'appli est en français. */
export const nomSortie = (nom: unknown, langue = 'fr'): string => (langue === 'fr' && nomAuto(nom)) || String(nom || 'Course à pied');
