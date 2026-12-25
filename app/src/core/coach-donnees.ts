// Moteur adaptatif, module A : « Athlete Data Intelligence ».
// Ramène les séances (montre COROS/Garmin, archive Strava, saisie) et les données de santé (VFC, FC de repos, sommeil,
// stress, Body Battery) à un modèle commun, avec leur provenance, leur date, leur qualité et ce qui manque.
// Règle d'or : une donnée absente reste absente. On ne la remplace jamais par une valeur inventée, et une journée sans
// séance n'est pas une journée sans entraînement tant que la montre n'a pas été synchronisée après elle.
// Module pur, testé dans app/test/coach.test.ts. Documentation : docs/MOTEUR-ADAPTATIF.md.

export const DAY = 864e5;

/** Séance telle que gardée sur le téléphone (IndexedDB « carnet-coach », clé data.runs). */
export interface RunBrut { id?: string; date: number; km: number; mov?: number; hrAvg?: number | null; hrMax?: number | null; elev?: number | null; source?: string; src?: string; file?: string; fitPending?: boolean; noFit?: boolean; [k: string]: unknown }
/** Journée de santé envoyée par le serveur (/wellness), fusionnée par date. */
export interface SanteBrute { date: string; hrv?: number | null; hrv7?: number | null; hrvLow?: number | null; hrvHigh?: number | null; restingHr?: number | null; sleepH?: number | null; sleepScore?: number | null; stress?: number | null; bodyBattery?: number | null; src?: string[] | string; [k: string]: unknown }

export type Provenance = 'garmin' | 'coros' | 'polar' | 'suunto' | 'strava' | 'nolio' | 'intervals' | 'fichier' | 'montre' | 'inconnue';
export type QualiteSortie = 'ok' | 'partielle' | 'insuffisante' | 'suspecte';

export interface Sortie {
  id: string; date: number; km: number; min: number | null; hr: number | null; dplus: number | null;
  provenance: Provenance; qualite: QualiteSortie; motifs: string[]; brut: RunBrut;
}
export interface JourSante {
  date: string; hrv: number | null; hrvLow: number | null; hrvHigh: number | null; rhr: number | null;
  sommeil: number | null; scoreSommeil: number | null; stress: number | null; bb: number | null;
  provenance: string[]; rejets: string[];
}
export interface Doublon { garde: string; ecarte: string; raison: string }
export interface Couverture {
  /** montre connectée (COROS, Garmin…) : ses séances arrivent seules */
  montre: boolean;
  /** dernière synchronisation réussie des séances (ms), ou null */
  synchro: number | null;
  /** fin du dernier jour dont les séances sont sûres d'être arrivées (ms) : après, une journée vide est « inconnue » */
  sureJusqua: number | null;
  /** dernière journée avec une donnée de santé (AAAA-MM-JJ) */
  santeJusqua: string | null;
  /** indicateurs de santé disponibles sur les 14 derniers jours */
  indicateurs: Array<'hrv' | 'rhr' | 'sommeil' | 'stress' | 'bb'>;
}
export interface Donnees { sorties: Sortie[]; doublons: Doublon[]; sante: JourSante[]; couverture: Couverture; niveau: 'complet' | 'activites' | 'manuel' }

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const dans = (v: unknown, lo: number, hi: number): number | null => (fin(v) && v >= lo && v <= hi ? v : null);

export function provenance(r: RunBrut): Provenance {
  const s = String(r.source || r.src || r.id || '').toLowerCase();
  if (/garmin/.test(s)) return 'garmin';
  if (/coros/.test(s)) return 'coros';
  if (/polar/.test(s)) return 'polar';
  if (/suunto/.test(s)) return 'suunto';
  if (/strava/.test(s)) return 'strava';
  if (/nolio/.test(s)) return 'nolio';
  if (/intervals|icu/.test(s)) return 'intervals';
  if (/fit|fichier|file/.test(s)) return 'fichier';
  if (/montre|^w-/.test(s)) return 'montre';
  return 'inconnue';
}

/**
 * Qualité d'une séance. Bornes physiologiques larges (règles de terrain) : elles écartent les erreurs de capteur ou
 * d'activité (vélo enregistré en course, montre oubliée en marche), pas les séances inhabituelles.
 *  - moins de 500 m ou de 3 min : insuffisante (pas de quoi juger la séance) ;
 *  - plus vite que 2:30/km sur plus de 2 km, ou plus lent que 15:00/km : suspecte (vitesse hors de la course à pied) ;
 *  - FC moyenne hors 60–220 : la FC est ignorée (partielle) ;
 *  - plus de 250 m de D+ par km : le dénivelé est ignoré (partielle).
 */
export function qualiteSortie(r: RunBrut): { qualite: QualiteSortie; motifs: string[]; min: number | null; hr: number | null; dplus: number | null } {
  const motifs: string[] = [];
  const km = fin(r.km) ? r.km : 0, sec = fin(r.mov) && r.mov > 0 ? r.mov : null;
  if (km < 0.5 || (sec != null && sec < 180)) return { qualite: 'insuffisante', motifs: ['séance trop courte pour être jugée'], min: sec ? sec / 60 : null, hr: null, dplus: null };
  if (sec == null) motifs.push('durée absente');
  const pace = sec != null ? sec / km : null;
  let q: QualiteSortie = sec == null ? 'partielle' : 'ok';
  if (pace != null && ((pace < 150 && km > 2) || pace > 900)) { q = 'suspecte'; motifs.push('vitesse hors de la course à pied'); }
  const hr = r.hrAvg == null ? null : dans(r.hrAvg, 60, 220);
  if (r.hrAvg != null && hr == null) { motifs.push('FC moyenne impossible, ignorée'); if (q === 'ok') q = 'partielle'; }
  const dplus = r.elev == null ? null : dans(r.elev, 0, 250 * km);
  if (r.elev != null && dplus == null) { motifs.push('dénivelé impossible, ignoré'); if (q === 'ok') q = 'partielle'; }
  return { qualite: q, motifs, min: sec != null ? sec / 60 : null, hr, dplus };
}

/** Rang d'une provenance quand deux séances sont la même : la montre d'abord (FC, fichier détaillé), puis Strava. */
const RANG: Record<Provenance, number> = { coros: 5, garmin: 5, polar: 5, suunto: 5, montre: 4, intervals: 3, nolio: 3, fichier: 3, strava: 2, inconnue: 1 };
const richesse = (s: Sortie) => RANG[s.provenance] * 10 + (s.hr != null ? 3 : 0) + (s.brut.file ? 2 : 0) + (s.dplus != null ? 1 : 0);

/**
 * Même séance importée deux fois : départs à moins de 10 min et distances à 5 % près (0,3 km au moins), ou deux
 * séances qui se chevauchent dans le temps avec la même distance à 10 % près (montre + Strava, heure de départ décalée).
 */
export function memeSeance(a: Sortie, b: Sortie): boolean {
  const dk = Math.abs(a.km - b.km), tol = Math.max(0.3, 0.05 * Math.max(a.km, b.km));
  if (Math.abs(a.date - b.date) < 10 * 60e3 && dk <= tol) return true;
  const finA = a.date + (a.min || 0) * 60e3, finB = b.date + (b.min || 0) * 60e3;
  const chevauche = a.date < finB && b.date < finA;
  return chevauche && dk <= Math.max(0.5, 0.1 * Math.max(a.km, b.km));
}

export function normaliserSorties(runs: RunBrut[]): { sorties: Sortie[]; doublons: Doublon[] } {
  const S: Sortie[] = (runs || []).filter((r) => r && fin(r.date) && fin(r.km)).map((r, i) => {
    const q = qualiteSortie(r);
    return { id: String(r.id ?? 'r' + i), date: r.date, km: r.km, min: q.min, hr: q.hr, dplus: q.dplus, provenance: provenance(r), qualite: q.qualite, motifs: q.motifs, brut: r };
  }).sort((a, b) => a.date - b.date);
  const out: Sortie[] = [], doublons: Doublon[] = [];
  for (const s of S) {
    const j = out.findIndex((o) => memeSeance(o, s));
    if (j < 0) { out.push(s); continue; }
    const o = out[j]; const garde = richesse(s) > richesse(o) ? s : o, ecarte = garde === s ? o : s;
    out[j] = garde; doublons.push({ garde: garde.id, ecarte: ecarte.id, raison: `même séance (${ecarte.provenance} et ${garde.provenance}) : gardée une seule fois` });
  }
  return { sorties: out, doublons };
}

/**
 * Données de santé : chaque valeur hors des bornes physiologiques est rejetée (et notée), jamais corrigée.
 * Bornes larges (règles de terrain) : VFC 5–250 ms, FC de repos 25–110 bpm, sommeil 1–16 h, stress et Body Battery 0–100.
 */
export function normaliserSante(jours: SanteBrute[]): JourSante[] {
  const out: JourSante[] = [];
  for (const d of jours || []) {
    if (!d || typeof d.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d.date)) continue;
    const rejets: string[] = [];
    const lire = (v: unknown, lo: number, hi: number, nom: string) => { if (v == null) return null; const x = dans(v, lo, hi); if (x == null) rejets.push(nom); return x; };
    let hrvLow = lire(d.hrvLow, 5, 250, 'zone VFC'), hrvHigh = lire(d.hrvHigh, 5, 250, 'zone VFC');
    if (hrvLow != null && hrvHigh != null && hrvLow >= hrvHigh) { hrvLow = hrvHigh = null; rejets.push('zone VFC'); }
    out.push({
      date: d.date, hrv: lire(d.hrv, 5, 250, 'VFC'), hrvLow, hrvHigh, rhr: lire(d.restingHr, 25, 110, 'FC de repos'),
      sommeil: d.sleepH === 0 ? null : lire(d.sleepH, 1, 16, 'sommeil'), scoreSommeil: lire(d.sleepScore, 0, 100, 'score de sommeil'),
      stress: lire(d.stress, 0, 100, 'stress'), bb: lire(d.bodyBattery, 0, 100, 'Body Battery'),
      provenance: Array.isArray(d.src) ? d.src.map(String) : d.src ? [String(d.src)] : [], rejets,
    });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

export interface EntreeDonnees { runs?: RunBrut[]; wellness?: SanteBrute[]; syncAt?: number | null; montre?: boolean }

/**
 * Données de l'athlète, prêtes pour le moteur. `syncAt` = dernière synchro réussie de la montre : les séances d'un jour
 * ne sont « sûres » que si la synchro a eu lieu après la fin de ce jour. Sans montre (Strava seul, aucune montre),
 * aucune journée n'est sûre : seule la personne peut dire qu'une séance n'a pas été faite.
 */
export function donneesAthlete(x: EntreeDonnees, now: number): Donnees {
  const { sorties, doublons } = normaliserSorties(x.runs || []);
  const sante = normaliserSante(x.wellness || []);
  const montre = !!x.montre;
  const synchro = montre && fin(x.syncAt) ? x.syncAt : null;
  // jours sûrs : jusqu'à la veille de la synchro (la montre peut envoyer le jour même plus tard)
  const sureJusqua = synchro != null ? new Date(new Date(synchro).toDateString()).getTime() : null;
  const recents = sante.filter((d) => d.date >= iso(now - 14 * DAY));
  const ind: Couverture['indicateurs'] = [];
  if (recents.some((d) => d.hrv != null)) ind.push('hrv');
  if (recents.some((d) => d.rhr != null)) ind.push('rhr');
  if (recents.some((d) => d.sommeil != null)) ind.push('sommeil');
  if (recents.some((d) => d.stress != null)) ind.push('stress');
  if (recents.some((d) => d.bb != null)) ind.push('bb');
  const santeJusqua = sante.filter((d) => d.hrv != null || d.rhr != null || d.sommeil != null).map((d) => d.date).pop() || null;
  const niveau = !montre ? 'manuel' : ind.some((i) => i === 'hrv' || i === 'rhr' || i === 'sommeil') ? 'complet' : 'activites';
  return { sorties, doublons, sante, couverture: { montre, synchro, sureJusqua, santeJusqua, indicateurs: ind }, niveau };
}

export const iso = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
