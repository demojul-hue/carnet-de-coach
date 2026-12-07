// Fréquence cardiaque maximale : une seule règle pour le plan (engine.ts) et pour Progrès (analyse.ts). Module pur, testé
// dans app/test/fcmax.test.ts.
//
// Ordre de priorité :
//  1. la valeur saisie par la personne (elle a fait un test, ou la connaît) ;
//  2. la FC max vue dans ses sorties des 24 derniers mois (2e valeur la plus haute : un pic isolé du capteur ne compte pas) ;
//  3. le réglage de la montre (souvent une formule d'âge, parfois réglé à la main) ;
//  4. la formule d'âge : Tanaka 2001 (208 − 0,7 × âge) chez les hommes, Gulati 2010 (206 − 0,88 × âge) chez les femmes.
// Contrôle de vraisemblance (2 et 3) : sans effort à fond, la montre ne voit pas la vraie FC max, et la valeur vue peut être
// 10 à 15 bpm trop basse. Une valeur plus de 15 bpm sous la formule n'est donc pas retenue : la formule la remplace
// (règle de terrain de Tempo ; l'erreur type des formules d'âge est d'environ 10 bpm). La saisie, elle, n'est jamais contrôlée.

export type SourceFcMax = 'saisie' | 'mesurée' | 'montre' | 'estimée';
export interface FcMax {
  bpm: number | null;
  src: SourceFcMax | null;
  /** FC max vue dans les sorties (24 derniers mois), même si elle n'est pas retenue. */
  vue: number | null;
  /** formule d'âge, si l'âge est connu. */
  formule: number | null;
  /** vrai quand une valeur vue ou réglée sur la montre a été écartée parce que trop basse. */
  ecartee: boolean;
}

const DAY = 864e5;
const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const valide = (v: unknown): v is number => fin(v) && v >= 120 && v <= 230;
/** Écart toléré sous la formule d'âge (bpm). */
export const TOLERANCE = 15;

/** FC max selon l'âge : Tanaka (hommes), Gulati (femmes). */
export function fcMaxFormule(age: number | null | undefined, sexe: 'F' | 'M' | null | undefined): number | null {
  if (!fin(age) || age < 10 || age > 100) return null;
  return Math.round(sexe === 'F' ? 206 - 0.88 * age : 208 - 0.7 * age);
}

/** 2e plus haute FC max des sorties des 24 derniers mois (3 sorties au moins), ou null. */
export function fcMaxVue(runs: Array<{ date: number; hrMax?: number | null }>, now: number): number | null {
  const hs = (runs || []).filter((r) => r && fin(r.date) && r.date > now - 730 * DAY && r.date <= now + DAY && valide(r.hrMax))
    .map((r) => r.hrMax as number).sort((a, b) => b - a);
  return hs.length >= 3 ? Math.round(hs[1]) : null;
}

export function choisirFcMax(x: { saisie?: number | null; vue?: number | null; montre?: number | null; age?: number | null; sexe?: 'F' | 'M' | null }): FcMax {
  const formule = fcMaxFormule(x.age, x.sexe);
  const vue = valide(x.vue) ? Math.round(x.vue) : null, montre = valide(x.montre) ? Math.round(x.montre) : null;
  if (valide(x.saisie)) return { bpm: Math.round(x.saisie), src: 'saisie', vue, formule, ecartee: false };
  const plausible = (v: number | null): v is number => v != null && (formule == null || v >= formule - TOLERANCE);
  if (plausible(vue)) return { bpm: vue, src: 'mesurée', vue, formule, ecartee: false };
  if (plausible(montre)) return { bpm: montre, src: 'montre', vue, formule, ecartee: vue != null };
  if (formule != null) return { bpm: formule, src: 'estimée', vue, formule, ecartee: vue != null || montre != null };
  // âge inconnu : rien pour contrôler, la valeur vue (sinon celle de la montre) est gardée telle quelle
  if (vue != null) return { bpm: vue, src: 'mesurée', vue, formule, ecartee: false };
  if (montre != null) return { bpm: montre, src: 'montre', vue, formule, ecartee: false };
  return { bpm: null, src: null, vue, formule, ecartee: false };
}
