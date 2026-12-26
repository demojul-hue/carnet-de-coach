// Sauvegarde et restauration des données de l'appli (fichier gardé par l'utilisateur). Module pur, testé dans
// app/test/sauvegarde.test.ts ; l'interface est dans pwa/sauvegarde.ts.
// Ce qui part dans le fichier : réglages et carnet (clés « coach-… » du stockage local) et les sorties (base locale).
// Ce qui n'y part jamais : les accès (jeton de synchro, session, clé de chiffrement du bilan) et les copies de cache (météo).
// Le fichier contient des données personnelles (bilan, cycle s'il est suivi) : l'interface le dit avant le téléchargement.

export const FORMAT = 'tempo-sauvegarde';
export const VERSION = 1;
/** clés jamais sauvegardées ni restaurées : accès et caches */
export const EXCLUES = new Set(['coach-sync', 'coach-hk', 'coach-hk-wrap', 'carnet-session', 'carnet-sync', 'coach-wx-fc', 'carnet-weather', 'coach-nav-last',
  // V2 : code d'administration, clé de suivi des retours, photo (lourde, gardée sur le téléphone), états d'écran
  'tempo-admin', 'tempo-feedback-mes', 'tempo-photo', 'tempo-i18n-collecte', 'tempo-onglet', 'tempo-gl-ready', 'tempo-pret', 'tempo-version', 'tempo-debutant-seance']);
// « tempo- » : clés de la V2 (profil, réponses de l'onboarding et plan dans tempo-profil, test d'effort…)
const PREFIXES = ['coach-', 'carnet-', 'tempo-'];
const MAX = 200 * 1024 * 1024;

export interface Sauvegarde { format: string; v: number; at: number; ls: Record<string, string>; data: unknown }
export interface Resume { sorties: number; autres: number; objectifs: number; cles: number; at: number }

export const gardee = (k: string) => PREFIXES.some((p) => k.startsWith(p)) && !EXCLUES.has(k);

export function exporter(ls: Record<string, string>, data: unknown, at: number): Sauvegarde {
  const out: Record<string, string> = {};
  for (const k of Object.keys(ls).sort()) if (gardee(k) && typeof ls[k] === 'string') out[k] = ls[k];
  return { format: FORMAT, v: VERSION, at, ls: out, data: data ?? null };
}

/** Vérifie un fichier lu (texte) avant toute écriture : format, version, types, taille. */
export function lire(texte: string): { ok: true; s: Sauvegarde; resume: Resume } | { ok: false; erreur: string } {
  if (texte.length > MAX) return { ok: false, erreur: 'Fichier trop gros pour une sauvegarde de Tempo.' };
  let o: unknown; try { o = JSON.parse(texte); } catch { return { ok: false, erreur: 'Ce fichier n’est pas une sauvegarde de Tempo.' }; }
  const s = o as Partial<Sauvegarde>;
  if (!s || typeof s !== 'object' || s.format !== FORMAT) return { ok: false, erreur: 'Ce fichier n’est pas une sauvegarde de Tempo.' };
  if (typeof s.v !== 'number' || s.v > VERSION) return { ok: false, erreur: 'Sauvegarde faite par une version plus récente de l’appli : mets l’appli à jour.' };
  if (!s.ls || typeof s.ls !== 'object' || Array.isArray(s.ls)) return { ok: false, erreur: 'Sauvegarde abîmée.' };
  const ls: Record<string, string> = {};
  for (const [k, v] of Object.entries(s.ls)) if (gardee(k) && typeof v === 'string') ls[k] = v;
  const d = s.data as { runs?: unknown[]; other?: unknown[] } | null;
  if (d != null && (typeof d !== 'object' || (d.runs != null && !Array.isArray(d.runs)))) return { ok: false, erreur: 'Sauvegarde abîmée.' };
  let objectifs = 0; try { const g = JSON.parse(ls['coach-goals'] || '[]'); objectifs = Array.isArray(g) ? g.length : 0; } catch { /* objectifs illisibles : ignorés */ }
  const clean: Sauvegarde = { format: FORMAT, v: s.v, at: typeof s.at === 'number' ? s.at : 0, ls, data: d ?? null };
  return { ok: true, s: clean, resume: { sorties: d?.runs?.length ?? 0, autres: d?.other?.length ?? 0, objectifs, cles: Object.keys(ls).length, at: clean.at } };
}

/** Clés à effacer avant la restauration (les données actuelles gardées, sauf les accès) et clés à écrire. */
export function plan(actuelles: string[], s: Sauvegarde): { effacer: string[]; ecrire: [string, string][] } {
  return { effacer: actuelles.filter((k) => gardee(k) && !(k in s.ls)), ecrire: Object.entries(s.ls) };
}
