// Niveau de prudence tiré des 8 questions santé de l'onboarding (cahier correctif du coach, décembre 2026, P0.1).
// Avant : un « oui » ne faisait que retirer l'intensité, la course restait au programme.
// Source : dépistage avant l'activité de l'ACSM (Riebe 2015) : une personne déjà active, sans symptôme, avec une maladie
// cardiovasculaire connue peut continuer à intensité modérée et demande un accord médical avant l'intensité vigoureuse ;
// un symptôme (douleur à la poitrine, malaise) impose d'arrêter et de consulter. Le classement des 8 questions dans ces
// niveaux est une règle de Tempo.

/** 1 aucun signal · 2 précaution (plan complet, conseil d'en parler au médecin) · 3 avis médical avant l'intensité
 * (endurance douce, pas de course) · 4 pas de plan (consulter avant de courir). */
export type NiveauSante = 1 | 2 | 3 | 4;
export interface Sante { niveau: NiveauSante; raisons: string[]; accord: boolean; bloque: boolean }

const SYMPTOMES = ['poitrine', 'malaise'];
const AVIS = ['coeur', 'encadre'];
const PRECAUTION = ['chronique', 'traitement'];

/**
 * @param reponses réponses « oui » / « non » aux questions santé (clés de l'onboarding)
 * @param accord date (ms) à laquelle la personne a indiqué l'accord de son médecin, ou rien
 */
export function evaluerSante(reponses: Record<string, string> | null | undefined, accord?: number | null): Sante {
  const r = reponses || {}, oui = (k: string) => r[k] === 'oui';
  const symptomes = SYMPTOMES.filter(oui), avis = AVIS.filter(oui), prec = PRECAUTION.filter(oui);
  const niv0: NiveauSante = symptomes.length ? 4 : avis.length ? 3 : prec.length ? 2 : 1;
  const ok = Number.isFinite(accord as number) && (accord as number) > 0 && niv0 >= 3;
  const niveau: NiveauSante = ok ? 2 : niv0;
  return { niveau, raisons: [...symptomes, ...avis, ...prec], accord: ok, bloque: niveau >= 3 };
}

/** Phrase affichée quand le plan de course est suspendu. */
export function messageSante(s: Sante): string {
  if (s.niveau === 4) return 'Douleur à la poitrine ou malaise signalé : consulte un médecin avant de courir. Tempo ne prépare aucune séance tant que son accord n’est pas indiqué dans Plan.';
  if (s.niveau === 3) return 'Problème cardiaque, hypertension ou activité encadrée : avis médical avant tout effort intense. En attendant, endurance douce à ton volume actuel, sans course ni intensité. Indique l’accord de ton médecin dans Plan pour recevoir le plan complet.';
  return '';
}
