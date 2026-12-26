// Version débutant (demande de judo, 26 déc. 2026) : pour une personne qui n'a jamais couru. Tout se compte en minutes, jamais
// en allure ni en kilomètres. Les semaines viennent de beginner.ts (échelle course-marche) ; ce module dit où en est la personne.
//
// Règle centrale : on avance par séances faites, jamais par le calendrier. Une séance manquée attend, elle n'est pas perdue.
// Autres règles (de terrain, annoncées comme telles) :
//  - au moins un jour de repos entre deux séances ;
//  - séance arrêtée avant les deux tiers : gardée dans le journal, refaite la fois d'après ;
//  - séance trop dure : on propose de refaire la semaine ; arrêt de deux semaines ou plus : on propose de revenir en arrière ;
//  - douleur : plus de course tant qu'elle n'est pas partie ; réponse de santé qui l'exige : marche seule, ou rien.
// Module pur, testé dans app/test/debutant.test.ts.
import { ECHELLE, joursValides, planDebutant, type Bloc, type Semaine } from './beginner.ts';
import { evaluerSante } from './sante.ts';

export type But = '30min' | '5k' | 'forme';
export type Ressenti = 'facile' | 'bien' | 'dur';
export interface Reglages {
  prenom: string; but: But; /** ce que la personne tient sans s'arrêter : 0 moins d'1 min, 1 quelques minutes, 2 de 5 à 15, 3 de 15 à 30. */ niveau: 0 | 1 | 2 | 3;
  /** 0 = lundi ; 2 ou 3 jours, jamais deux de suite. */ jours: number[]; /** questions de santé cochées. */ sante: string[]; /** date (ms) de l'accord du médecin. */ accord: number | null;
  cree: number; voix: boolean;
}
export interface Faite { id: string; /** ms */ date: number; /** minutes, marche comprise. */ min: number; /** plus long bloc couru, en minutes. */ long: number; /** compte dans le programme. */ compte: boolean; ressenti: Ressenti | null; marche?: boolean }
export interface Etat {
  v: 1; R: Reglages; F: Faite[]; /** semaines (indice de base) refaites, une entrée par fois. */ refaites: number[];
  /** point de départ du décompte : semaine du programme et nombre de séances comptées à ce moment-là. */ ancre: { semaine: number; n: number };
  /** douleur en cours, depuis (ms). */ douleur: number | null; /** a choisi de continuer après la fin. */ entretien: boolean;
  /** reprise choisie après un long arrêt (ms) : on ne repose pas la question. */ repris: number | null;
}

const DAY = 864e5;
export const jour0 = (t: number) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
/** Jours entiers entre deux dates locales (juste aux changements d'heure). */
export const ecartJours = (a: number, b: number) => Math.round((jour0(b) - jour0(a)) / DAY);
const plus = (t: number, n: number) => { const d = new Date(jour0(t)); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime(); };
const lundi0 = (t: number) => (new Date(t).getDay() + 6) % 7;

export function nouveau(R: Reglages): Etat { return { v: 1, R, F: [], refaites: [], ancre: { semaine: 0, n: 0 }, douleur: null, entretien: false, repris: null }; }

/* ------------------------------------------------------------ le programme */
export interface SemaineD { /** indice dans le programme de base. */ base: number; etage: number; douce: boolean; refaite: boolean; blocs: Bloc[]; minutes: number; /** plus long bloc couru, en minutes. */ long: number; n: number }
const total = (b: Bloc[]) => b.reduce((a, x) => a + x.min, 0);
const plusLong = (b: Bloc[]) => b.reduce((a, x) => Math.max(a, x.type === 'course' ? x.min : 0), 0);

/** Les semaines du programme, semaines refaites comprises. Le « petit test » de beginner.ts n'est pas repris : une seule consigne par semaine. */
export function programme(e: Pick<Etat, 'R' | 'refaites'>): SemaineD[] {
  const n = e.R.jours.length === 2 ? 2 : 3;
  const P = planDebutant({ kind: e.R.but, niveau: e.R.niveau, parSemaine: n, debut: '2026-01-05' });
  const une = (w: Semaine, refaite: boolean): SemaineD => { const s = w.seances.find((x) => !x.test)!; return { base: w.base, etage: w.etage, douce: w.type === 'allegee', refaite, blocs: s.blocs, minutes: total(s.blocs), long: plusLong(s.blocs), n }; };
  const L = P.semaines.slice(); while (L.length > 1 && L[L.length - 1].type === 'allegee') L.pop(); // le programme finit sur l'objectif, pas sur une semaine douce
  return L.flatMap((w) => [une(w, false), ...e.refaites.filter((b) => b === w.base).map(() => une(w, true))]);
}
/** Séance de marche seule (accord du médecin attendu). */
export const MARCHE: Bloc[] = [{ type: 'marche', min: 30 }];
/** « Cours 1 min, marche 2 min, 8 fois » : ce qu'il faut pour écrire la consigne. */
export function resume(blocs: Bloc[]): { course: number; marche: number; fois: number; avant: number; apres: number; min: number } {
  const c = blocs.filter((b) => b.type === 'course'), m = blocs.find((b, i) => b.type === 'marche' && i > 0 && i < blocs.length - 1);
  return { course: c[0]?.min ?? 0, marche: m?.min ?? 0, fois: c.length, avant: c.length ? blocs[0].min : 0, apres: c.length ? blocs[blocs.length - 1].min : 0, min: total(blocs) };
}

/* ------------------------------------------------------------ où j'en suis */
export interface Position { semaines: SemaineD[]; /** semaine en cours (indice), ou la dernière quand c'est fini. */ i: number; /** séances faites dans cette semaine. */ k: number; fini: boolean }
export function position(e: Etat): Position {
  const S = programme(e); const comptees = e.F.filter((f) => f.compte).length;
  let i = Math.min(e.ancre.semaine, S.length - 1), reste = Math.max(0, comptees - e.ancre.n);
  while (i < S.length && reste >= S[i].n) { reste -= S[i].n; i++; }
  return i >= S.length ? { semaines: S, i: S.length - 1, k: 0, fini: true } : { semaines: S, i, k: reste, fini: false };
}

/** Ce que la santé permet : tout, la marche seulement, ou rien avant d'avoir vu un médecin. */
export function permis(R: Reglages): { quoi: 'course' | 'marche' | 'rien'; conseil: boolean } {
  const s = evaluerSante(Object.fromEntries(R.sante.map((k) => [k, 'oui'])), R.accord);
  if (s.niveau === 4) return { quoi: 'rien', conseil: false };
  if (s.niveau === 3 || (!R.accord && R.sante.includes('grossesse'))) return { quoi: 'marche', conseil: false };
  return { quoi: 'course', conseil: s.niveau === 2 && !s.accord };
}

export type Jour =
  | { type: 'medecin' }
  | { type: 'douleur'; jours: number }
  | { type: 'fini' }
  | { type: 'seance'; blocs: Bloc[]; marche: boolean; /** jour prévu déjà passé : elle attend. */ retard: boolean; /** arrêt de deux semaines ou plus : nombre de semaines à reprendre en arrière, 0 sinon. */ recul: number; semaine: number; k: number }
  | { type: 'repos'; /** faite aujourd'hui. */ faite: boolean; prochaine: number; /** on peut la faire dès aujourd'hui (jour de repos respecté). */ possible: boolean; blocs: Bloc[]; marche: boolean; semaine: number; k: number };

/** Semaines à reprendre en arrière après un arrêt (règle de terrain). */
export const reculApres = (jours: number) => (jours < 14 ? 0 : jours < 28 ? 1 : jours < 56 ? 2 : 4);

export function aujourdhui(e: Etat, now: number): Jour {
  const p = permis(e.R); if (p.quoi === 'rien') return { type: 'medecin' };
  if (e.douleur != null) return { type: 'douleur', jours: Math.max(0, ecartJours(e.douleur, now)) };
  const P = position(e); if (P.fini && !e.entretien) return { type: 'fini' };
  const marche = p.quoi === 'marche'; const blocs = marche ? MARCHE : P.semaines[P.i].blocs;
  const der = e.F.length ? e.F[e.F.length - 1] : null;
  // premier jour choisi à partir du lendemain du jour de repos
  let d = der ? plus(der.date, 2) : jour0(e.R.cree);
  for (let i = 0; i < 7 && !e.R.jours.includes(lundi0(d)); i++) d = plus(d, 1);
  const auj = jour0(now), depuis = der ? ecartJours(der.date, now) : Infinity;
  const base = { blocs, marche, semaine: P.i, k: P.k };
  if (d <= auj) return { type: 'seance', ...base, retard: d < auj, recul: marche || !der || (e.repris ?? 0) > der.date ? 0 : Math.min(reculApres(depuis), P.i) };
  return { type: 'repos', ...base, faite: depuis === 0, prochaine: d, possible: depuis >= 2 };
}

/* ------------------------------------------------------------ ce qui change l'état */
/** Séance terminée ou arrêtée. `faitS` = secondes parcourues dans la séance, `longMin` = plus long bloc couru. */
export function terminer(e: Etat, x: { date: number; blocs: Bloc[]; faitS: number; longMin: number; marche: boolean }): Etat {
  const tout = total(x.blocs) * 60;
  const f: Faite = { id: 'd-' + x.date, date: x.date, min: Math.max(1, Math.round(x.faitS / 60)), long: x.longMin, compte: !x.marche && x.faitS >= tout * 2 / 3, ressenti: null, ...(x.marche ? { marche: true } : {}) };
  return { ...e, F: [...e.F, f] };
}
/** Plus long bloc couru en entier (ou en partie, à la minute) après `faitS` secondes de séance. */
export function plusLongCouru(blocs: Bloc[], faitS: number): number {
  let t = 0, m = 0; for (const b of blocs) { const d = Math.min(b.min * 60, Math.max(0, faitS - t)); if (b.type === 'course') m = Math.max(m, Math.floor(d / 60)); t += b.min * 60; } return m;
}
export const noter = (e: Etat, id: string, r: Ressenti): Etat => ({ ...e, F: e.F.map((f) => (f.id === id ? { ...f, ressenti: r } : f)) });
export const effacer = (e: Etat, id: string): Etat => {
  const f = e.F.find((x) => x.id === id); if (!f) return e;
  // une séance d'avant l'ancre n'est plus dans le décompte : l'ancre suit
  const avant = e.F.filter((x) => x.compte).indexOf(f) < e.ancre.n && f.compte;
  return { ...e, F: e.F.filter((x) => x.id !== id), ancre: avant ? { ...e.ancre, n: e.ancre.n - 1 } : e.ancre };
};
/** Refaire la semaine : celle en cours, ou celle qui vient de se terminer (séance notée juste après sa dernière séance). */
export function refaire(e: Etat): Etat {
  const P = position(e); const j = P.k === 0 && !P.fini && P.i > 0 ? P.i - 1 : P.i;
  return { ...e, refaites: [...e.refaites, P.semaines[j].base] };
}
/** Revenir n semaines en arrière, à la première séance. */
export function reculer(e: Etat, n: number): Etat {
  const P = position(e); return { ...e, entretien: false, ancre: { semaine: Math.max(0, P.i - n), n: e.F.filter((f) => f.compte).length } };
}
/** Changer les jours, donc parfois le nombre de séances : la semaine en cours repart à sa première séance si ce nombre change. */
export function changerJours(e: Etat, jours: number[]): Etat {
  const n = jours.length as 2 | 3; const J = joursValides(jours, n); if (!J) return e;
  if (J.length === e.R.jours.length) return { ...e, R: { ...e.R, jours: J } };
  const P = position(e); if (P.fini) return { ...e, R: { ...e.R, jours: J }, ancre: { semaine: P.semaines.length - 1, n: e.F.filter((f) => f.compte).length - n } };
  return { ...e, R: { ...e.R, jours: J }, ancre: { semaine: P.i, n: e.F.filter((f) => f.compte).length } };
}
export { joursValides };

/* ------------------------------------------------------------ progrès */
export function progres(e: Etat): { seances: number; minutes: number; longue: number; depart: number } {
  return { seances: e.F.length, minutes: e.F.reduce((a, f) => a + f.min, 0), longue: e.F.reduce((a, f) => Math.max(a, f.long), 0), depart: ECHELLE[programme(e)[0].etage].course };
}

/* ------------------------------------------------------------ séance guidée */
export interface Course { blocs: Bloc[]; marche: boolean; /** ms */ debut: number; /** ms passées en pause. */ pause: number; /** début de la pause en cours. */ depuis: number | null; /** secondes sautées. */ saut: number }
export const demarrer = (blocs: Bloc[], marche: boolean, now: number): Course => ({ blocs, marche, debut: now, pause: 0, depuis: null, saut: 0 });
/** Secondes de séance, d'après l'horloge et pas d'après un compteur : juste même si le téléphone s'est endormi. */
export const ecoule = (c: Course, now: number) => Math.max(0, ((c.depuis ?? now) - c.debut - c.pause) / 1000);
export function ou(c: Course, now: number): { i: number; /** secondes avant la fin du bloc. */ reste: number; t: number; tout: number; fini: boolean } {
  const t = ecoule(c, now) + c.saut, tout = total(c.blocs) * 60; let a = 0;
  for (let i = 0; i < c.blocs.length; i++) { const d = c.blocs[i].min * 60; if (t < a + d) return { i, reste: a + d - t, t, tout, fini: false }; a += d; }
  return { i: c.blocs.length - 1, reste: 0, t: tout, tout, fini: true };
}
export const pauser = (c: Course, now: number): Course => (c.depuis == null ? { ...c, depuis: now } : { ...c, pause: c.pause + now - c.depuis, depuis: null });
/** Passe au bloc suivant. Le temps sauté n'est pas du temps fait : `fait` le retire. */
export const passer = (c: Course, now: number): Course => { const o = ou(c, now); return { ...c, saut: c.saut + o.reste }; };
/** Secondes réellement faites. */
export const fait = (c: Course, now: number) => { const o = ou(c, now); return Math.max(0, o.t - c.saut); };

/* ------------------------------------------------------------ lecture du stockage */
const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
/** État relu du téléphone (ou d'une sauvegarde) ; null s'il est inutilisable. */
export function lireEtat(x: unknown): Etat | null {
  const o = x as Partial<Etat> | null, R = o?.R as Partial<Reglages> | undefined; if (!o || typeof o !== 'object' || !R || typeof R !== 'object') return null;
  if (!['30min', '5k', 'forme'].includes(R.but as string) || ![0, 1, 2, 3].includes(R.niveau as number) || !Array.isArray(R.jours)) return null;
  const jours = joursValides(R.jours, R.jours.length as 2 | 3); if (!jours || (jours.length !== 2 && jours.length !== 3)) return null;
  const F = (Array.isArray(o.F) ? o.F : []).filter((f): f is Faite => !!f && fin(f.date) && fin(f.min) && fin(f.long)).sort((a, b) => a.date - b.date);
  const a = o.ancre && fin(o.ancre.semaine) && fin(o.ancre.n) ? { semaine: Math.max(0, Math.round(o.ancre.semaine)), n: Math.round(o.ancre.n) } : { semaine: 0, n: 0 };
  return {
    v: 1, F, ancre: a, refaites: (Array.isArray(o.refaites) ? o.refaites : []).filter((b) => Number.isInteger(b) && b >= 0), douleur: fin(o.douleur) ? o.douleur : null, entretien: o.entretien === true, repris: fin(o.repris) ? o.repris : null,
    R: { prenom: String(R.prenom || '').slice(0, 40), but: R.but as But, niveau: R.niveau as 0 | 1 | 2 | 3, jours, sante: (Array.isArray(R.sante) ? R.sante : []).map(String), accord: fin(R.accord) ? R.accord : null, cree: fin(R.cree) ? R.cree : F[0]?.date ?? 0, voix: R.voix !== false },
  };
}
