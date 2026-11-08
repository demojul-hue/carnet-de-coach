// Musculation en salle (Plan › Muscu) : programme tiré de 8 réponses, mésocycle de 5 semaines, double progression
// guidée par le RIR, 1RM estimé, échauffement, disques, volume par muscle, récupération, records. Module pur, testé dans
// app/test/muscu.test.ts. Sources : schoenfeld2017vol, pelland2024, schoenfeld2016freq, schoenfeld2021, zourdos2016,
// helms2016, epley1985, schoenfeld2016rest, bell2023, wilson2012, schumann2022 (core/sources.ts). Les règles de terrain
// (échauffement 40/60/80 %, récupération sur 48 à 72 h) sont présentées comme telles dans l'appli.
import { EXOS, EXO, JAMBES, MUSCLES, possibles, type Exo, type Gene, type Materiel, type Muscle, type Pattern } from './exosMuscu.ts';

export type Objectif = 'muscle' | 'force' | 'mixte' | 'forme';
export type Niveau = 1 | 2 | 3;
export interface Reponses {
  objectif: Objectif; niveau: Niveau;
  /** jours d'entraînement, 0 = lundi … 6 = dimanche */
  jours: number[]; duree: number; materiel: Materiel; priorites: Muscle[]; genes: Gene[];
  /** course à pied à côté : 0 non, 1 un peu, 2 beaucoup */
  course: 0 | 1 | 2;
}
export type TypeSeance = 'FA' | 'FB' | 'FC' | 'UA' | 'UB' | 'LA' | 'LB' | 'PU' | 'PL' | 'LG';
interface Slot { pat: Pattern; v?: number; main?: boolean; pref?: Partial<Record<Objectif, string>> }

const MODELES: Record<TypeSeance, { nom: string; slots: Slot[] }> = {
  FA: { nom: 'Corps entier A', slots: [{ pat: 'squat', main: true }, { pat: 'poussee_h' }, { pat: 'tirage_v' }, { pat: 'charniere' }, { pat: 'epaule_lat' }, { pat: 'biceps' }, { pat: 'abdos' }] },
  FB: { nom: 'Corps entier B', slots: [{ pat: 'charniere', main: true, pref: { force: 'souleve', mixte: 'souleve' } }, { pat: 'poussee_v' }, { pat: 'tirage_h' }, { pat: 'fente' }, { pat: 'pec_iso' }, { pat: 'triceps' }, { pat: 'mollet' }] },
  FC: { nom: 'Corps entier C', slots: [{ pat: 'squat', v: 1, main: true }, { pat: 'poussee_h', v: 1 }, { pat: 'tirage_v' }, { pat: 'fessier' }, { pat: 'epaule_arr' }, { pat: 'triceps' }, { pat: 'abdos' }] },
  UA: { nom: 'Haut du corps A', slots: [{ pat: 'poussee_h', main: true }, { pat: 'tirage_v' }, { pat: 'poussee_v' }, { pat: 'tirage_h' }, { pat: 'epaule_lat' }, { pat: 'biceps' }, { pat: 'triceps' }] },
  UB: { nom: 'Haut du corps B', slots: [{ pat: 'tirage_h', main: true }, { pat: 'poussee_h', v: 1 }, { pat: 'tirage_v', v: 1 }, { pat: 'pec_iso' }, { pat: 'epaule_arr' }, { pat: 'triceps', v: 1 }, { pat: 'biceps', v: 1 }] },
  LA: { nom: 'Bas du corps A', slots: [{ pat: 'squat', main: true }, { pat: 'charniere' }, { pat: 'quad_iso' }, { pat: 'ischio_iso' }, { pat: 'mollet' }, { pat: 'abdos' }] },
  LB: { nom: 'Bas du corps B', slots: [{ pat: 'charniere', main: true, pref: { force: 'souleve', mixte: 'souleve' } }, { pat: 'fente' }, { pat: 'fessier' }, { pat: 'ischio_iso' }, { pat: 'mollet' }, { pat: 'abdos', v: 1 }] },
  PU: { nom: 'Poussée', slots: [{ pat: 'poussee_h', main: true }, { pat: 'poussee_v' }, { pat: 'poussee_h', v: 1 }, { pat: 'pec_iso' }, { pat: 'epaule_lat' }, { pat: 'triceps' }] },
  PL: { nom: 'Tirage', slots: [{ pat: 'tirage_v', main: true }, { pat: 'tirage_h' }, { pat: 'tirage_h', v: 1 }, { pat: 'epaule_arr' }, { pat: 'biceps' }, { pat: 'biceps', v: 1 }] },
  LG: { nom: 'Jambes', slots: [{ pat: 'squat', main: true }, { pat: 'charniere' }, { pat: 'fente' }, { pat: 'ischio_iso' }, { pat: 'quad_iso' }, { pat: 'mollet' }, { pat: 'abdos' }] },
};
export const NOM_SEANCE = (t: TypeSeance) => MODELES[t].nom;

/** Découpage selon le nombre de jours (chaque muscle au moins 2 fois par semaine, Schoenfeld 2016). */
export function decoupage(n: number, niveau: Niveau): { types: TypeSeance[]; nom: string } {
  const k = Math.max(2, Math.min(niveau === 1 ? 4 : 6, n));
  if (k === 2) return { types: ['FA', 'FB'], nom: 'Corps entier' };
  if (k === 3) return niveau === 1 ? { types: ['FA', 'FB', 'FC'], nom: 'Corps entier' } : { types: ['UA', 'LA', 'FC'], nom: 'Haut, bas, corps entier' };
  if (k === 4) return { types: ['UA', 'LA', 'UB', 'LB'], nom: 'Haut / bas' };
  if (k === 5) return { types: ['UA', 'LA', 'PU', 'PL', 'LG'], nom: 'Haut / bas + poussée, tirage, jambes' };
  return { types: ['PU', 'PL', 'LG', 'PU', 'PL', 'LG'], nom: 'Poussée, tirage, jambes ×2' };
}

/** RIR visé selon la semaine du mésocycle (4 semaines qui montent, puis décharge). */
export const SEMAINES = 5;
export function rirSemaine(sem: number, rep: Pick<Reponses, 'niveau' | 'objectif'>): number {
  const t = rep.objectif === 'forme' ? [3, 3, 3, 2, 4] : rep.niveau === 1 ? [3, 3, 2, 2, 4] : [3, 2, 2, 1, 4];
  return t[((sem % SEMAINES) + SEMAINES) % SEMAINES];
}
export const estDecharge = (sem: number) => ((sem % SEMAINES) + SEMAINES) % SEMAINES === SEMAINES - 1;

export interface Prescrit { exo: Exo; cle: string; series: number; reps: [number, number]; rir: number; repos: number; main: boolean; alt: string[] }
export interface Seance { type: TypeSeance; nom: string; jour: number | null; exos: Prescrit[]; minutes: number }
export interface Programme {
  nom: string; seances: Seance[]; semaine: number; decharge: boolean; rir: number;
  volume: Record<Muscle, number>; cible: Record<Muscle, [number, number]>; notes: string[];
}

function fourchette(rep: Reponses, e: Exo, main: boolean, sem: number): [number, number] {
  if (e.pdc && e.id === 'tractions') return [4, 10];
  if (e.pdc && !e.inc) return [8, 20];
  if (e.pdc) return [8, 20];
  const o = rep.objectif;
  if (main && o === 'force') { const r = [6, 5, 4, 3, 5][sem % SEMAINES]; return [r, r]; }
  if (main && o === 'mixte') return [4, 6];
  if (o === 'forme') return e.poly ? [10, 12] : [12, 15];
  if (o === 'force') return e.poly ? [6, 8] : [10, 12];
  return e.poly ? (rep.niveau === 1 ? [8, 12] : [6, 10]) : [10, 15];
}
function repos(rep: Reponses, e: Exo, main: boolean): number {
  if (rep.objectif === 'forme') return e.poly ? 90 : 60;
  if (main && (rep.objectif === 'force' || rep.objectif === 'mixte')) return 180;
  if (e.poly) return rep.niveau === 1 ? 120 : 150;
  return e.pdc ? 60 : 75;
}
/** Durée estimée d'une séance (min) : 5 min d'échauffement général, 40 s par série, repos, changements d'exercice, échauffement des gros exercices. */
export function minutes(exos: Prescrit[]): number {
  let s = 300;
  for (const p of exos) s += p.series * 40 + (p.series - 1) * p.repos + 60 + (p.main && !p.exo.pdc ? 150 : 0);
  return Math.round(s / 60);
}

export function cibleVolume(rep: Reponses): Record<Muscle, [number, number]> {
  const b: [number, number] = rep.objectif === 'forme' ? [6, 10] : rep.niveau === 1 ? [8, 12] : rep.niveau === 2 ? [10, 16] : [12, 20];
  const out = {} as Record<Muscle, [number, number]>;
  for (const [m] of MUSCLES) {
    let [lo, hi] = b;
    if (rep.priorites.includes(m)) { lo += 4; hi += 4; }
    if (rep.course === 2 && JAMBES.includes(m)) { lo = Math.max(4, lo - 4); hi = Math.max(6, hi - 4); }
    if (m === 'abdos' || m === 'mollets') { lo = Math.max(4, lo - 4); hi = Math.max(6, hi - 4); }
    out[m] = [lo, hi];
  }
  return out;
}
export function volumeDe(seances: Seance[]): Record<Muscle, number> {
  const v = Object.fromEntries(MUSCLES.map(([m]) => [m, 0])) as Record<Muscle, number>;
  for (const s of seances) for (const p of s.exos) { for (const m of p.exo.m) v[m] += p.series; for (const m of p.exo.s) v[m] += p.series / 2; }
  return v;
}

/** Programme de la semaine `sem` du mésocycle ; `choix` : exercices remplacés par l'athlète (clé type:rang). */
export function genere(rep: Reponses, sem = 0, choix: Record<string, string> = {}): Programme {
  const { types, nom } = decoupage(rep.jours.length, rep.niveau);
  const jours = [...rep.jours].sort((a, b) => a - b).slice(0, types.length);
  const decharge = estDecharge(sem), rir = rirSemaine(sem, rep), w = ((sem % SEMAINES) + SEMAINES) % SEMAINES;
  const rot: Partial<Record<TypeSeance, number>> = {};
  const seances: Seance[] = types.map((type, si) => {
    const r = rot[type] = (rot[type] ?? -1) + 1; // deuxième passage d'une même séance (6 jours) : autres variantes
    const vus = new Set<string>(); const exos: Prescrit[] = [];
    MODELES[type].slots.forEach((sl, i) => {
      const cle = `${type}${r ? r + 1 : ''}:${i}`;
      const ps = possibles(sl.pat, rep.materiel, rep.genes); if (!ps.length) return;
      let e: Exo | undefined = choix[cle] && EXO[choix[cle]] && ps.some((x) => x.id === choix[cle]) ? EXO[choix[cle]] : undefined;
      if (!e && sl.pref?.[rep.objectif]) e = ps.find((x) => x.id === sl.pref![rep.objectif]);
      if (!e) { const libres = ps.filter((x) => !vus.has(x.id)); if (!libres.length) return; e = libres[((sl.v ?? 0) + r) % libres.length]; }
      if (vus.has(e.id)) return; vus.add(e.id);
      const main = !!sl.main && e.poly;
      let series = e.poly ? (rep.niveau === 3 ? 4 : 3) : (rep.niveau === 1 ? 2 : 3);
      if (rep.objectif === 'forme') series = e.poly ? 3 : 2;
      if (main && (rep.objectif === 'force' || rep.niveau >= 2)) series += 1; // l'exercice principal a une série de plus
      if (e.m.some((m) => rep.priorites.includes(m))) series += 1;
      if (rep.course === 2 && e.m.some((m) => JAMBES.includes(m))) series = Math.max(2, series - 1);
      if ((w === 2 || w === 3) && !e.poly && rep.objectif !== 'forme') series += 1; // le volume monte au fil du mésocycle
      if (decharge) series = Math.max(1, Math.ceil(series / 2));
      const rirE = decharge ? 4 : e.poly ? rir : Math.max(0, rir - 1); // l'isolation supporte d'aller plus près de l'échec
      exos.push({ exo: e, cle, series, reps: fourchette(rep, e, main, w), rir: rirE, repos: repos(rep, e, main), main, alt: ps.map((x) => x.id) });
    });
    // tenir dans la durée choisie : on retire d'abord des exercices d'isolation en fin de séance, puis des séries
    while (minutes(exos) > rep.duree + 3 && exos.length > 4) { const k = exos.map((p) => !p.exo.poly).lastIndexOf(true); exos.splice(k >= 3 ? k : exos.length - 1, 1); }
    for (const lim of [2, 3]) for (let i = exos.length - 1; i >= 0 && minutes(exos) > rep.duree + 3; i--) if (exos[i].series > lim && (lim === 2 ? !exos[i].exo.poly : true)) exos[i].series--;
    return { type, nom: MODELES[type].nom + (r ? ' (bis)' : ''), jour: jours[si] ?? null, exos, minutes: minutes(exos) };
  });
  const notes: string[] = [];
  if (rep.niveau === 1 && rep.jours.length > 4) notes.push('Quand on débute, 3 à 4 séances par semaine suffisent : les autres jours, marche ou cardio léger.');
  if (rep.course === 2) notes.push('Tu cours beaucoup : moins de séries pour les jambes, et pas de séance de jambes la veille d’une séance dure ou d’une sortie longue.');
  else if (rep.course === 1) notes.push('Place la séance de jambes loin de ta sortie la plus dure de la semaine.');
  if (rep.genes.length) notes.push('Les exercices qui chargent tes articulations sensibles sont remplacés. Si une douleur dépasse 3 sur 10 pendant un exercice, arrête-le.');
  return { nom, seances, semaine: w, decharge, rir, volume: volumeDe(seances), cible: cibleVolume(rep), notes };
}

/* ---------------- charges */
export interface SerieFaite { w: number; reps: number; rir: number; ech?: boolean }
export interface ExoFait { id: string; cle: string; series: SerieFaite[] }
export interface SeanceFaite { t: number; type: TypeSeance; idx: number; sem: number; duree: number; exos: ExoFait[] }

/** 1RM estimé (Epley 1985) à partir des répétitions faites et de celles gardées en réserve (Helms 2016), au plus 12. */
export function e1rm(w: number, reps: number, rir = 0): number {
  if (!(w > 0) || !(reps > 0)) return 0; const n = Math.min(12, reps + Math.max(0, rir));
  return n <= 1 ? w : w * (1 + n / 30);
}
export const arrondi = (w: number, inc: number) => inc > 0 ? Math.max(0, Math.round(Math.round(w / inc) * inc * 100) / 100) : Math.max(0, w);
const enDessous = (w: number, inc: number) => inc > 0 ? Math.max(0, Math.round(Math.floor(w / inc + 0.01) * inc * 100) / 100) : w;
/** Charge pour faire `reps` répétitions en gardant `rir` en réserve, d'après un 1RM estimé. */
export const chargePour = (e1: number, reps: number, rir: number, inc: number) => enDessous(e1 / (1 + Math.min(12, reps + rir) / 30), inc);

const travail = (x: ExoFait) => x.series.filter((s) => !s.ech && s.reps > 0);
/** Dernière fois que l'exercice a été fait (séries de travail). */
export function derniere(log: SeanceFaite[], id: string): ExoFait | null {
  for (let i = log.length - 1; i >= 0; i--) { const x = log[i].exos.find((e) => e.id === id && travail(e).length); if (x) return x; }
  return null;
}
export type Note = 'nouveau' | 'monte' | 'garde' | 'baisse' | 'decharge' | 'calcul' | 'reps';
/** Charge et répétitions visées pour la prochaine séance (double progression ; calcul par le 1RM pour les répétitions fixes). */
export function cible(p: Prescrit, log: SeanceFaite[], decharge = false): { w: number | null; reps: number; note: Note } {
  const [lo, hi] = p.reps, inc = p.exo.inc; const h = derniere(log, p.exo.id);
  if (!h) return { w: p.exo.pdc ? 0 : null, reps: Math.round((lo + hi) / 2), note: 'nouveau' };
  const S = travail(h); const top = Math.max(...S.map((s) => s.w));
  if (p.exo.pdc && !inc) { const best = Math.max(...S.map((s) => s.reps)); return { w: 0, reps: decharge ? lo : Math.min(hi, best + 1), note: decharge ? 'decharge' : 'reps' }; }
  if (decharge) return { w: enDessous(top * 0.9, inc), reps: lo, note: 'decharge' };
  if (lo === hi && !p.exo.pdc) { const e = Math.max(...S.map((s) => e1rm(s.w, s.reps, s.rir))); return { w: chargePour(e, lo, p.rir, inc), reps: lo, note: 'calcul' }; }
  const aTop = S.filter((s) => s.w >= top);
  if (aTop.every((s) => s.reps >= hi) && Math.min(...aTop.map((s) => s.rir)) >= Math.max(0, p.rir - 1)) return { w: arrondi(top + inc, inc), reps: lo, note: 'monte' };
  if (aTop[0].reps < lo - 1 || (aTop[0].reps < lo && aTop[0].rir === 0)) return { w: enDessous(Math.min(top - inc, top * 0.95), inc), reps: lo, note: 'baisse' };
  return { w: top, reps: Math.min(hi, Math.max(lo, aTop[0].reps + 1)), note: 'garde' };
}

/** Ajustement pendant la séance, après une série : ressenti (RIR) et répétitions faites. `cal` : première série d'un exercice nouveau. */
export function ajuste(p: Prescrit, w: number, faite: SerieFaite, reps: number, cal = false): { w: number; note: 'monte' | 'garde' | 'baisse' | 'calcul' } {
  const inc = p.exo.inc; if (!inc || faite.w <= 0 && !p.exo.pdc) return { w, note: 'garde' };
  const rirF = faite.rir >= 3 ? 4 : faite.rir; // « 3 ou plus »
  if (cal && faite.w > 0) { const n = chargePour(e1rm(faite.w, faite.reps, rirF), reps, p.rir, inc); return { w: n, note: n === faite.w ? 'garde' : 'calcul' }; }
  const pas = Math.max(inc, enDessous(w * 0.05, inc));
  if (faite.reps >= reps && rirF - p.rir >= 2) return { w: arrondi(w + pas, inc), note: 'monte' };
  if (faite.reps < p.reps[0] - 1 || (faite.rir === 0 && faite.reps < reps)) return { w: Math.max(0, enDessous(w - pas, inc)), note: 'baisse' };
  return { w, note: 'garde' };
}

/** Séries d'échauffement avant le premier gros exercice (règle de terrain : 40, 60 et 80 % de la charge). */
export function echauffement(w: number, e: Exo): { w: number; reps: number }[] {
  if (!e.poly || e.pdc || !(w >= 20)) return [];
  const barre = e.barre ? 20 : 0; const out: { w: number; reps: number }[] = [];
  for (const [pc, reps] of [[0.4, 8], [0.6, 5], [0.8, 3]] as const) {
    const c = Math.max(barre, enDessous(w * pc, e.inc)); if (c >= w || out.some((x) => x.w === c)) continue; out.push({ w: c, reps });
  }
  return out;
}
/** Disques de chaque côté d'une barre (20 kg par défaut), ou null si la charge ne tombe pas juste. */
export function disques(total: number, barre = 20, dispo = [25, 20, 15, 10, 5, 2.5, 1.25]): number[] | null {
  let r = Math.round(((total - barre) / 2) * 100) / 100; if (r < 0) return null; const out: number[] = [];
  for (const d of dispo) while (r >= d - 1e-9) { out.push(d); r = Math.round((r - d) * 100) / 100; }
  return r > 0.001 ? null : out;
}

/* ---------------- suivi */
export interface Record_ { e1: number; w: number; reps: number; t: number }
export function records(log: SeanceFaite[]): Record<string, Record_> {
  const out: Record<string, Record_> = {};
  for (const s of log) for (const x of s.exos) for (const f of travail(x)) { const e = e1rm(f.w, f.reps, Math.min(f.rir, 3)); if (e > 0 && (!out[x.id] || e > out[x.id].e1)) out[x.id] = { e1: e, w: f.w, reps: f.reps, t: s.t }; }
  return out;
}
/** Série qui bat le 1RM estimé de l'exercice (jamais à la toute première fois). */
export function estRecord(log: SeanceFaite[], id: string, f: SerieFaite): number | null {
  if (f.ech) return null; const r = records(log)[id]; const e = e1rm(f.w, f.reps, Math.min(f.rir, 3));
  return r && e > r.e1 + 0.25 ? e : null;
}
const H = 3600e3;
/** Séries dures des 7 derniers jours par muscle (principal 1, secondaire 0,5). */
export function volumeSemaine(log: SeanceFaite[], now: number): Record<Muscle, number> {
  const v = Object.fromEntries(MUSCLES.map(([m]) => [m, 0])) as Record<Muscle, number>;
  for (const s of log) if (now - s.t < 7 * 24 * H && s.t <= now) for (const x of s.exos) { const e = EXO[x.id]; if (!e) continue; const n = travail(x).filter((f) => f.rir <= 4).length; for (const m of e.m) v[m] += n; for (const m of e.s) v[m] += n / 2; }
  return v;
}
/** Récupération estimée par muscle (%) : chaque série dure fatigue le muscle, effacée de moitié toutes les 24 h (règle de terrain). */
export function recuperation(log: SeanceFaite[], now: number): Record<Muscle, number> {
  const f = Object.fromEntries(MUSCLES.map(([m]) => [m, 0])) as Record<Muscle, number>;
  for (const s of log) { const h = (now - s.t) / H; if (h < 0 || h > 24 * 7) continue; const k = Math.pow(0.5, h / 24);
    for (const x of s.exos) { const e = EXO[x.id]; if (!e) continue; const n = travail(x).length * k; for (const m of e.m) f[m] += n; for (const m of e.s) f[m] += n / 2; } }
  return Object.fromEntries(MUSCLES.map(([m]) => [m, Math.round(Math.max(0, 100 - f[m] * 10))])) as Record<Muscle, number>;
}
/** Performances en baisse deux séances de suite (1RM estimé plus bas de 3 % sur au moins la moitié des exercices) : décharge conseillée. */
export function fatigue(log: SeanceFaite[]): boolean {
  const baisse = (i: number) => {
    const s = log[i]; let n = 0, b = 0;
    for (const x of s.exos) { const cur = Math.max(0, ...travail(x).map((f) => e1rm(f.w, f.reps, f.rir))); if (!cur) continue;
      const avant = records(log.slice(0, i))[x.id]; if (!avant) continue; n++; if (cur < avant.e1 * 0.97) b++; }
    return n >= 2 && b / n >= 0.5;
  };
  return log.length >= 3 && baisse(log.length - 1) && baisse(log.length - 2);
}
const SEM = 7 * 24 * H;
export const semaineMeso = (debut: number, now: number) => Math.max(0, Math.floor((now - debut) / SEM)) % SEMAINES;
/** Nouveau début du programme pour passer tout de suite en semaine de décharge. */
export const debutPourDecharge = (now: number) => now - (SEMAINES - 1) * SEM;
/** Rang de la prochaine séance : celle qui suit la dernière faite. */
export function prochaine(log: SeanceFaite[], n: number): number { const d = log[log.length - 1]; return d ? (d.idx + 1) % n : 0; }
export const tonnage = (s: SeanceFaite) => s.exos.reduce((a, x) => a + travail(x).reduce((b, f) => b + f.w * f.reps, 0), 0);
export const nbSeries = (s: SeanceFaite) => s.exos.reduce((a, x) => a + travail(x).length, 0);
export { EXOS };
