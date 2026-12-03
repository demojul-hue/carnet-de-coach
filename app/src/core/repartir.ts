// Tempo v2 (décembre 2026) : tout le monde refait l'onboarding, une fois. Le profil et le plan repartent de zéro ; l'historique
// des séances, les résultats, le compte, les amis et les réglages restent. Rien n'est détruit : les anciennes valeurs sont
// rangées dans coach-archive-onb1 (sur le téléphone), d'où elles peuvent être restaurées. Testé dans app/test/repartir.test.ts.
export const ONB_V = 2, ONB_KEY = 'coach-onboarding-v', ARCHIVE_KEY = 'coach-archive-onb1';
export const A_ARCHIVER = ['coach-profile', 'coach-niveau-declare', 'coach-onboard', 'coach-premier-fait', 'coach-goals', 'coach-prog', 'coach-plan-mode', 'coach-swap', 'coach-done', 'coach-renfo-plan', 'coach-piste', 'coach-ck', 'coach-mode', 'coach-strength-level', 'coach-strength-eq'] as const;
export interface Stock { get(k: string): unknown; set(k: string, v: unknown): void; remove(k: string): void }
/** Archive et efface profil et plan si l'onboarding V2 n'a pas encore été fait. Renvoie true s'il y avait quelque chose. */
export function repartirDeZero(s: Stock, now = Date.now()): boolean {
  if (s.get(ONB_KEY) === ONB_V) return false;
  const archive: Record<string, unknown> = { at: now };
  let rien = true;
  for (const k of A_ARCHIVER) { const v = s.get(k); if (v !== null && v !== undefined) { archive[k] = v; rien = false; } s.remove(k); }
  if (!rien && !s.get(ARCHIVE_KEY)) s.set(ARCHIVE_KEY, archive);
  s.set(ONB_KEY, ONB_V);
  return !rien;
}
/** Remet les valeurs archivées (si la personne ou le support le demande). */
export function restaurerArchive(s: Stock): boolean {
  const a = s.get(ARCHIVE_KEY) as Record<string, unknown> | null; if (!a) return false;
  for (const k of A_ARCHIVER) if (k in a) s.set(k, a[k]);
  return true;
}
