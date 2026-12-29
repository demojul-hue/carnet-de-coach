// Mode débutant (demande de judo, 26 puis 28 déc. 2026 : « plus complet, pas trop simple ») : du premier pas au 10 km. Les semaines
// viennent de beginner.ts (échelle course-marche) ; ce module compose les séances, dit où en est la personne et mesure ses progrès.
//
// Séances d'une semaine : la dernière (« longue ») porte le cran de la semaine ; les autres ne dépassent jamais son temps de course :
//  - « tranquille » : la même en plus court ;  - « variée » (course-marche) : des morceaux de durées différentes ;
//  - « accélérations » (course continue dès 20 min) : cinq fois 20 secondes un peu plus vite, au milieu d'une course facile.
// Règle centrale : on avance par séances faites, jamais par le calendrier. Une séance manquée attend, elle n'est pas perdue.
// Autres règles (de terrain, annoncées comme telles) :
//  - au moins un jour de repos entre deux séances ;
//  - séance arrêtée avant les deux tiers : gardée dans le journal, refaite la fois d'après ;
//  - séance trop dure : on propose de refaire la semaine ; arrêt de deux semaines ou plus : on propose de revenir en arrière ;
//  - douleur : plus de course tant qu'elle n'est pas partie ; réponse de santé qui l'exige : marche seule, ou rien.
// Module pur, testé dans app/test/debutant.test.ts.
import { ECHELLE, joursValides, planDebutant, type Semaine } from './beginner.ts';
import { evaluerSante } from './sante.ts';

/** min peut être une fraction (20 secondes = 1/3) ; « vite » = courir un peu plus vite. */
export interface Bloc { type: 'marche' | 'course' | 'vite'; min: number }
export type But = '30min' | '5k' | '10k' | 'forme';
export type Ressenti = 'facile' | 'bien' | 'dur';
export interface Reglages {
  prenom: string; but: But; /** ce que la personne tient sans s'arrêter : 0 moins d'1 min, 1 quelques minutes, 2 de 5 à 15, 3 de 15 à 30, 4 plus de 30. */ niveau: 0 | 1 | 2 | 3 | 4;
  /** 0 = lundi ; 2 ou 3 jours, jamais deux de suite. */ jours: number[]; /** questions de santé cochées. */ sante: string[]; /** date (ms) de l'accord du médecin. */ accord: number | null;
  cree: number; voix: boolean; /** mesurer la distance avec le GPS du téléphone. */ gps: boolean;
}
export interface Faite { id: string; /** ms */ date: number; /** minutes, marche comprise. */ min: number; /** plus long bloc couru, en minutes. */ long: number; /** compte dans le programme. */ compte: boolean; ressenti: Ressenti | null; marche?: boolean;
  /** sorte de séance du programme. */ genre?: Genre; /** sortie en dehors du programme. */ libre?: 'course' | 'marche'; /** km en tout, marche comprise (GPS ou saisi). */ km?: number;
  /** km et minutes courus (GPS seulement). */ kmc?: number; mc?: number }
export type Routine = 'hanches' | 'tronc' | 'pieds' | 'souplesse';
export interface Renfo { id: string; date: number; min: number; r: Routine }
export interface Epreuve { nom: string; /** ms, jour de la course. */ date: number; km: number }
export interface Etat {
  v: 1; R: Reglages; F: Faite[]; /** semaines (indice de base) refaites, une entrée par fois. */ refaites: number[];
  /** point de départ du décompte : semaine du programme et nombre de séances comptées à ce moment-là. */ ancre: { semaine: number; n: number };
  /** douleur en cours, depuis (ms). */ douleur: number | null; /** a choisi de continuer après la fin. */ entretien: boolean;
  /** reprise choisie après un long arrêt (ms) : on ne repose pas la question. */ repris: number | null;
  /** renforcement fait. */ renfo: Renfo[]; /** course prévue. */ course: Epreuve | null; /** minutes tenues au tout début, gardées quand l'objectif change. */ depart: number | null;
}

const DAY = 864e5;
export const jour0 = (t: number) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
/** Jours entiers entre deux dates locales (juste aux changements d'heure). */
export const ecartJours = (a: number, b: number) => Math.round((jour0(b) - jour0(a)) / DAY);
const plus = (t: number, n: number) => { const d = new Date(jour0(t)); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime(); };
const lundi0 = (t: number) => (new Date(t).getDay() + 6) % 7;

export function nouveau(R: Reglages): Etat { return { v: 1, R, F: [], refaites: [], ancre: { semaine: 0, n: 0 }, douleur: null, entretien: false, repris: null, renfo: [], course: null, depart: null }; }

/* ------------------------------------------------------------ le programme */
export type Genre = 'tranquille' | 'variee' | 'longue' | 'accel' | 'douce';
export interface SeanceD { genre: Genre; blocs: Bloc[]; minutes: number; /** plus longue course sans marcher, en minutes. */ long: number; /** minutes courues. */ course: number }
/** `blocs`, `minutes`, `long` : ceux de la séance la plus longue, qui porte le cran de la semaine. */
export interface SemaineD { /** indice dans le programme de base. */ base: number; etage: number; phase: 0 | 1 | 2 | 3; douce: boolean; refaite: boolean; seances: SeanceD[]; blocs: Bloc[]; minutes: number; long: number; n: number }
const total = (b: Bloc[]) => b.reduce((a, x) => a + x.min, 0);
const court = (b: Bloc) => b.type !== 'marche';
/** Courses d'une séance, chacune d'une marche à l'autre : une accélération ne coupe pas la course. */
export function courses(b: Bloc[]): number[] { const out: number[] = []; b.forEach((x, i) => { if (!court(x)) return; if (i && court(b[i - 1])) out[out.length - 1] += x.min; else out.push(x.min); }); return out.map((x) => Math.round(x * 100) / 100); }
const plusLong = (b: Bloc[]) => Math.max(0, ...courses(b));
const seance = (genre: Genre, blocs: Bloc[]): SeanceD => ({ genre, blocs, minutes: Math.round(total(blocs)), long: plusLong(blocs), course: Math.round(courses(blocs).reduce((a, x) => a + x, 0)) });

/** Séance variée de chaque cran de course-marche : même temps couru que la semaine, ou un peu moins. Aucune au premier cran. */
const VARIEE: (number[] | null)[] = [null, [1, 2, 3, 3, 2, 1], [3, 4, 6, 4, 3], [5, 8, 6, 5], [8, 12, 10]];
const autour = (l: Bloc[]): Bloc[] => [{ type: 'marche', min: 5 }, ...l, { type: 'marche', min: 5 }];
const alterner = (c: number[], m: number) => autour(c.flatMap((x, i): Bloc[] => (i ? [{ type: 'marche', min: m }, { type: 'course', min: x }] : [{ type: 'course', min: x }])));
/** Les séances d'une semaine, dans l'ordre : la dernière est la plus longue. */
export function seancesDe(etage: number, douce: boolean, n: number, blocs: Bloc[]): SeanceD[] {
  if (douce) return Array.from({ length: n }, () => seance('douce', blocs));
  const e = ECHELLE[etage], longue = seance('longue', blocs); let t: SeanceD, v: SeanceD;
  if (e.marche) { t = seance('tranquille', alterner(Array(Math.max(1, e.reps - 1)).fill(e.course), e.marche)); const x = VARIEE[etage]; v = x ? seance('variee', alterner(x, e.marche)) : t; }
  else {
    t = seance('tranquille', autour([{ type: 'course', min: Math.min(e.course, Math.max(15, Math.round(e.course * 0.7 / 5) * 5)) }]));
    v = seance('accel', autour([{ type: 'course', min: Math.min(25, e.course - 10) }, ...Array.from({ length: 5 }, (): Bloc[] => [{ type: 'vite', min: 1 / 3 }, { type: 'course', min: 5 / 3 }]).flat()]));
  }
  return n === 2 ? [v, longue] : [t, v, longue];
}
const phaseDe = (etage: number): 0 | 1 | 2 | 3 => (etage <= 2 ? 0 : etage <= 4 ? 1 : etage <= 7 ? 2 : 3);

/** Les semaines du programme, semaines refaites comprises. Le « petit test » de beginner.ts n'est pas repris. */
export function programme(e: Pick<Etat, 'R' | 'refaites'>): SemaineD[] {
  const n = e.R.jours.length === 2 ? 2 : 3;
  const P = planDebutant({ kind: e.R.but, niveau: e.R.niveau, parSemaine: n, debut: '2026-01-05' });
  const une = (w: Semaine, refaite: boolean): SemaineD => { const b = w.seances.find((x) => !x.test)!.blocs as Bloc[], S = seancesDe(w.etage, w.type === 'allegee', n, b), l = S[S.length - 1]; return { base: w.base, etage: w.etage, phase: phaseDe(w.etage), douce: w.type === 'allegee', refaite, seances: S, blocs: l.blocs, minutes: l.minutes, long: l.long, n }; };
  const L = P.semaines.slice(); while (L.length > 1 && L[L.length - 1].type === 'allegee') L.pop(); // le programme finit sur l'objectif, pas sur une semaine douce
  return L.flatMap((w) => [une(w, false), ...e.refaites.filter((b) => b === w.base).map(() => une(w, true))]);
}
/** Séance de marche seule (accord du médecin attendu). */
export const MARCHE: Bloc[] = [{ type: 'marche', min: 30 }];
/** Ce qu'il faut pour écrire la consigne. `egales` : toutes les courses durent pareil ; `vite` : nombre d'accélérations. */
export function resume(blocs: Bloc[]): { course: number; marche: number; fois: number; avant: number; apres: number; min: number; morceaux: number[]; egales: boolean; vite: number } {
  const c = courses(blocs), m = blocs.find((b, i) => b.type === 'marche' && i > 0 && i < blocs.length - 1);
  return { course: c[0] ?? 0, marche: m?.min ?? 0, fois: c.length, avant: c.length ? blocs[0].min : 0, apres: c.length ? blocs[blocs.length - 1].min : 0, min: Math.round(total(blocs)), morceaux: c, egales: c.every((x) => x === c[0]), vite: blocs.filter((b) => b.type === 'vite').length };
}

/* ------------------------------------------------------------ où j'en suis */
export interface Position { semaines: SemaineD[]; /** semaine en cours (indice), ou la dernière quand c'est fini. */ i: number; /** séances faites dans cette semaine. */ k: number; fini: boolean }
export function position(e: Etat): Position {
  const S = programme(e); const comptees = e.F.filter((f) => f.compte).length;
  let i = Math.min(e.ancre.semaine, S.length - 1), reste = Math.max(0, comptees - e.ancre.n);
  while (i < S.length && reste >= S[i].n) { reste -= S[i].n; i++; }
  return i >= S.length ? { semaines: S, i: S.length - 1, k: reste % S[S.length - 1].n, fini: true } : { semaines: S, i, k: reste, fini: false };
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
  | { type: 'seance'; genre: Genre | null; blocs: Bloc[]; marche: boolean; /** jour prévu déjà passé : elle attend. */ retard: boolean; /** arrêt de deux semaines ou plus : nombre de semaines à reprendre en arrière, 0 sinon. */ recul: number; semaine: number; k: number }
  | { type: 'repos'; /** faite aujourd'hui. */ faite: boolean; prochaine: number; /** on peut la faire dès aujourd'hui (jour de repos respecté). */ possible: boolean; genre: Genre | null; blocs: Bloc[]; marche: boolean; semaine: number; k: number };

/** Semaines à reprendre en arrière après un arrêt (règle de terrain). */
export const reculApres = (jours: number) => (jours < 14 ? 0 : jours < 28 ? 1 : jours < 56 ? 2 : 4);

/** Dernière séance qui demande un jour de repos : une marche libre n'en demande pas. */
const derniereCourse = (e: Etat) => { const l = e.F.filter((f) => f.libre !== 'marche'); return l.length ? l[l.length - 1] : null; };
export function aujourdhui(e: Etat, now: number): Jour {
  const p = permis(e.R); if (p.quoi === 'rien') return { type: 'medecin' };
  if (e.douleur != null) return { type: 'douleur', jours: Math.max(0, ecartJours(e.douleur, now)) };
  const P = position(e); if (P.fini && !e.entretien) return { type: 'fini' };
  const marche = p.quoi === 'marche'; const s = P.semaines[P.i].seances[P.k], blocs = marche ? MARCHE : s.blocs;
  const der = derniereCourse(e);
  // premier jour choisi à partir du lendemain du jour de repos
  let d = der ? plus(der.date, 2) : jour0(e.R.cree);
  for (let i = 0; i < 7 && !e.R.jours.includes(lundi0(d)); i++) d = plus(d, 1);
  const auj = jour0(now), depuis = der ? ecartJours(der.date, now) : Infinity;
  const base = { genre: marche ? null : s.genre, blocs, marche, semaine: P.i, k: P.k };
  if (d <= auj) return { type: 'seance', ...base, retard: d < auj, recul: marche || !der || (e.repris ?? 0) > der.date ? 0 : Math.min(reculApres(depuis), P.i) };
  return { type: 'repos', ...base, faite: depuis === 0, prochaine: d, possible: depuis >= 2 };
}

/* ------------------------------------------------------------ ce qui change l'état */
/** Séance terminée ou arrêtée. `faitS` = secondes parcourues dans la séance, `longMin` = plus long bloc couru. */
export function terminer(e: Etat, x: { date: number; blocs: Bloc[]; faitS: number; longMin: number; marche: boolean; genre?: Genre | null; km?: number; kmc?: number; mc?: number }): Etat {
  const tout = total(x.blocs) * 60;
  const f: Faite = { id: 'd-' + x.date, date: x.date, min: Math.max(1, Math.round(x.faitS / 60)), long: x.longMin, compte: !x.marche && x.faitS >= tout * 2 / 3, ressenti: null, ...(x.marche ? { marche: true } : {}), ...(x.genre ? { genre: x.genre } : {}), ...(x.km ? { km: x.km } : {}), ...(x.kmc && x.mc ? { kmc: x.kmc, mc: x.mc } : {}) };
  return { ...e, F: [...e.F, f] };
}
/** Plus long bloc couru en entier (ou en partie, à la minute) après `faitS` secondes de séance. */
export function plusLongCouru(blocs: Bloc[], faitS: number): number {
  let t = 0, m = 0, c = 0; for (const b of blocs) { const d = Math.min(b.min * 60, Math.max(0, faitS - t)); if (court(b)) { c += d; m = Math.max(m, Math.floor(c / 60 + 1e-6)); } else c = 0; t += b.min * 60; } return m;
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
/** Trop facile : passer à la semaine suivante. Sans effet sur la dernière. */
export function avancer(e: Etat): Etat {
  const P = position(e); if (P.fini || P.i >= P.semaines.length - 1) return e;
  return { ...e, ancre: { semaine: P.i + 1, n: e.F.filter((f) => f.compte).length } };
}
/** Proposé quand les trois dernières séances du programme ont été faciles, sans douleur (règle de terrain). */
export const tropFacile = (e: Etat) => { const l = e.F.filter((f) => f.compte).slice(-3), P = position(e); return e.douleur == null && !P.fini && P.i < P.semaines.length - 1 && l.length === 3 && l.every((f) => f.ressenti === 'facile'); };
/** Objectif suivant : le programme repart de ce que la personne sait déjà faire. */
export function nouvelObjectif(e: Etat, but: But): Etat {
  const l = e.F.slice(-9).reduce((a, f) => Math.max(a, f.long), 0), niveau = l >= 28 ? 4 : l >= 18 ? 3 : l >= 8 ? 2 : l >= 2 ? 1 : 0;
  return { ...e, R: { ...e.R, but, niveau }, depart: progres(e).depart, refaites: [], entretien: false, ancre: { semaine: 0, n: e.F.filter((f) => f.compte).length } };
}
/** Sortie en dehors du programme : comptée dans les progrès, jamais dans les séances de la semaine. */
export function ajouter(e: Etat, x: { date: number; min: number; km?: number; type: 'course' | 'marche' }): Etat {
  const f: Faite = { id: 'd-' + x.date, date: x.date, min: x.min, long: 0, compte: false, ressenti: null, libre: x.type, ...(x.km ? { km: x.km } : {}) };
  return { ...e, F: [...e.F, f].sort((a, b) => a.date - b.date) };
}
export const mesurer = (e: Etat, id: string, km: number | null): Etat => ({ ...e, F: e.F.map((f) => { if (f.id !== id) return f; const { km: _k, kmc: _c, mc: _m, ...r } = f; return km ? { ...r, km } : r; }) });
export { joursValides };

/* ------------------------------------------------------------ calendrier */
export interface Prevue { semaine: number; k: number; date: number }
/** Dates des séances à venir, si toutes sont faites le jour prévu. */
export function calendrier(e: Etat, now: number): Prevue[] {
  const P = position(e), j = aujourdhui({ ...e, douleur: null, R: { ...e.R, accord: e.R.accord ?? now } }, now); if (P.fini || !('semaine' in j)) return [];
  let d = j.type === 'repos' ? j.prochaine : jour0(now); const out: Prevue[] = [];
  for (let i = P.i, k = P.k; i < P.semaines.length; k = 0, i++) for (; k < P.semaines[i].n; k++) { out.push({ semaine: i, k, date: d }); d = plus(d, 2); for (let x = 0; x < 7 && !e.R.jours.includes(lundi0(d)); x++) d = plus(d, 1); }
  return out;
}
export type Verdict = { quoi: 'passee' | 'pret' | 'marche'; jours: number; /** minutes de course qu'il faut environ. */ besoin: number; /** plus longue course prévue avant ce jour-là. */ tenue: number; /** jour où ce sera prêt, si c'est dans le programme. */ quand: number | null };
/** Course prévue : la distance demande ≈ 7 min 30 par km (règle de terrain, comme beginner.ts). « marche » : la finir en marchant un peu. */
export function verdict(e: Etat, now: number): Verdict | null {
  const c = e.course; if (!c) return null; const P = position(e), besoin = Math.round(c.km * 7.5), C = calendrier(e, now), g = e.F.slice(-9).reduce((a, f) => Math.max(a, f.long), 0);
  const jours = ecartJours(now, c.date), sert = (x: Prevue) => P.semaines[x.semaine].seances[x.k].long;
  const tenue = Math.max(g, ...C.filter((x) => x.date <= plus(c.date, -2)).map(sert)), q = g >= besoin * 0.9 ? jour0(now) : C.find((x) => sert(x) >= besoin * 0.9)?.date ?? null;
  return { quoi: jours < 0 ? 'passee' : tenue >= besoin * 0.9 ? 'pret' : 'marche', jours, besoin, tenue, quand: q };
}

/* ------------------------------------------------------------ progrès */
export function progres(e: Etat): { seances: number; minutes: number; longue: number; depart: number; km: number } {
  return { seances: e.F.length, minutes: e.F.reduce((a, f) => a + f.min, 0), longue: e.F.reduce((a, f) => Math.max(a, f.long), 0), depart: e.depart ?? Math.round(programme(e)[0].long), km: Math.round(e.F.reduce((a, f) => a + (f.km ?? 0), 0) * 10) / 10 };
}
const lundiDe = (t: number) => plus(t, -lundi0(t));
/** Minutes de chacune des n dernières semaines (lundi à dimanche), la semaine en cours en dernier. */
export function semaines(e: Etat, now: number, n = 8): { t: number; min: number; seances: number; renfo: number }[] {
  return Array.from({ length: n }, (_, i) => { const t = plus(lundiDe(now), -7 * (n - 1 - i)), z = plus(t, 7), F = e.F.filter((f) => f.date >= t && f.date < z), W = e.renfo.filter((f) => f.date >= t && f.date < z); return { t, min: F.reduce((a, f) => a + f.min, 0), seances: F.length, renfo: W.length }; });
}
/** Semaines de suite avec au moins une sortie ; la semaine en cours, si elle est encore vide, ne casse rien. */
export function serie(e: Etat, now: number): number {
  const S = semaines(e, now, 60).reverse(); let n = 0; for (let i = S[0].seances ? 0 : 1; i < S.length && S[i].seances; i++) n++; return n;
}
export type EtapeId = 's1' | 'l5' | 's10' | 'l10' | 'r1' | 'w4' | 'l20' | 'h10' | 'l30' | 'k5' | 's30' | 'l45' | 'k10' | 'l60';
/** Étapes du parcours, dans l'ordre, avec la date où chacune a été franchie. */
export function etapes(e: Etat): { id: EtapeId; date: number | null }[] {
  const long = (m: number) => e.F.find((f) => f.long >= m)?.date ?? null, nieme = (n: number) => e.F[n - 1]?.date ?? null, dist = (k: number) => e.F.find((f) => (f.km ?? 0) >= k)?.date ?? null;
  let cumul = 0; const heures = e.F.find((f) => (cumul += f.min) >= 600)?.date ?? null;
  const w4 = e.F.find((f) => serie({ ...e, F: e.F.filter((x) => x.date <= f.date) }, f.date) >= 4)?.date ?? null;
  return [['s1', nieme(1)], ['l5', long(5)], ['s10', nieme(10)], ['l10', long(10)], ['r1', e.renfo[0]?.date ?? null], ['w4', w4], ['l20', long(20)], ['h10', heures], ['l30', long(30)], ['k5', dist(5)], ['s30', nieme(30)], ['l45', long(45)], ['k10', dist(10)], ['l60', long(60)]].map(([id, date]) => ({ id: id as EtapeId, date: date as number | null }));
}
/** Temps moyen par km (secondes) : en courant si le GPS l'a mesuré, sinon marche comprise. Rien si c'est invraisemblable à pied. */
export function rythme(f: Faite): { s: number; course: boolean } | null {
  const c = !!(f.kmc && f.mc && f.kmc >= 0.3), km = c ? f.kmc! : f.km ?? 0, min = c ? f.mc! : f.min; if (km < 0.3) return null; const s = Math.round(min * 60 / km); return s >= 150 && s <= 1500 ? { s, course: c } : null;
}

/* ------------------------------------------------------------ renforcement */
export const COTES: Routine[] = ['hanches', 'tronc'];
/** Renforcement conseillé : deux fois par semaine, en alternant hanches et tronc, jamais deux le même jour. Rien sans feu vert de santé. */
export function renfoDuJour(e: Etat, now: number): Routine | null {
  if (permis(e.R).quoi !== 'course' || e.douleur != null) return null; const l = e.renfo.filter((x) => COTES.includes(x.r)), der = l[l.length - 1];
  if (der && ecartJours(der.date, now) < 2) return null; if (l.filter((x) => x.date >= lundiDe(now)).length >= 2) return null;
  return der?.r === 'hanches' ? 'tronc' : 'hanches';
}

/* ------------------------------------------------------------ séance guidée */
export interface Course { blocs: Bloc[]; marche: boolean; /** ms */ debut: number; /** ms passées en pause. */ pause: number; /** début de la pause en cours. */ depuis: number | null; /** secondes sautées. */ saut: number;
  genre?: Genre | null; /** mètres mesurés par le GPS : en tout, et en courant. */ m?: number; mc?: number }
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
  if (!['30min', '5k', '10k', 'forme'].includes(R.but as string) || ![0, 1, 2, 3, 4].includes(R.niveau as number) || !Array.isArray(R.jours)) return null;
  const jours = joursValides(R.jours, R.jours.length as 2 | 3); if (!jours || (jours.length !== 2 && jours.length !== 3)) return null;
  const F = (Array.isArray(o.F) ? o.F : []).filter((f): f is Faite => !!f && fin(f.date) && fin(f.min) && fin(f.long)).sort((a, b) => a.date - b.date);
  const a = o.ancre && fin(o.ancre.semaine) && fin(o.ancre.n) ? { semaine: Math.max(0, Math.round(o.ancre.semaine)), n: Math.round(o.ancre.n) } : { semaine: 0, n: 0 };
  return {
    v: 1, F, ancre: a, refaites: (Array.isArray(o.refaites) ? o.refaites : []).filter((b) => Number.isInteger(b) && b >= 0), douleur: fin(o.douleur) ? o.douleur : null, entretien: o.entretien === true, repris: fin(o.repris) ? o.repris : null,
    renfo: (Array.isArray(o.renfo) ? o.renfo : []).filter((x): x is Renfo => !!x && fin(x.date) && fin(x.min) && ['hanches', 'tronc', 'pieds', 'souplesse'].includes(x.r)), course: o.course && fin(o.course.date) && fin(o.course.km) && o.course.km > 0 ? { nom: String(o.course.nom || '').slice(0, 60), date: o.course.date, km: o.course.km } : null, depart: fin(o.depart) ? o.depart : null,
    R: { prenom: String(R.prenom || '').slice(0, 40), but: R.but as But, niveau: R.niveau as 0 | 1 | 2 | 3 | 4, jours, sante: (Array.isArray(R.sante) ? R.sante : []).map(String), accord: fin(R.accord) ? R.accord : null, cree: fin(R.cree) ? R.cree : F[0]?.date ?? 0, voix: R.voix !== false, gps: R.gps !== false },
  };
}
