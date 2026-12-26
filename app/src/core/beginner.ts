// Plan de course à pied pour débuter : course-marche progressive en durée et en ressenti (pas d'allure), jusqu'à courir sans s'arrêter.
//
// Règles (de terrain, annoncées comme telles dans l'interface, sans seuil publié derrière) :
//  - au plus un cran de plus par semaine, sur une échelle qui part de 1 min de course / 2 min de marche ;
//  - une semaine légère (un quart de moins) toutes les 4 semaines, un petit test toutes les 6 ;
//  - au moins un jour de repos entre deux séances, 2 ou 3 séances par semaine ;
//  - semaine manquée ou trop dure : on propose de la refaire (`repetes`), jamais de décision automatique.
// Module pur : ni stockage ni date réelle.

export type Kind = '30min' | '5k' | '10k' | 'forme' | 'regul' | 'dist';
/** Ce que je sais courir sans m'arrêter : 0 moins d'1 min, 1 de 1 à 5 min, 2 de 5 à 15, 3 de 15 à 30, 4 plus de 30 min. */
export type Niveau = 0 | 1 | 2 | 3 | 4;
export interface Pref { kind: Kind; /** distance libre de l'objectif « dist », en km. */ km?: number; niveau: Niveau; parSemaine: 2 | 3; /** date de début, AAAA-MM-JJ : le plan commence le lundi de cette semaine. */ debut: string; /** indices (dans le plan de base) des semaines refaites. */ repetes?: number[]; /** jours choisis (0 = lundi), autant que de séances, jamais deux jours de suite. */ jours?: number[] }
export interface Bloc { type: 'marche' | 'course' | 'libre'; min: number }
export interface Seance { /** 0 = lundi. */ jour: number; titre: string; blocs: Bloc[]; minutes: number; test?: boolean }
export interface Semaine { i: number; /** indice dans le plan de base : une semaine refaite garde celui de la semaine d'origine. */ base: number; /** lundi 00:00 UTC. */ t: number; etage: number; type: 'normale' | 'allegee' | 'repetee'; seances: Seance[]; minutes: number }
export interface Plan { kind: Kind; semaines: Semaine[]; cible: number; /** l'objectif est déjà atteint au départ : le plan entretient. */ atteint: boolean }

export const ECHELLE: Array<{ course: number; marche: number; reps: number }> = [
  { course: 1, marche: 2, reps: 8 }, { course: 2, marche: 2, reps: 6 }, { course: 4, marche: 2, reps: 5 }, { course: 8, marche: 2, reps: 3 },
  { course: 15, marche: 1, reps: 2 },
  ...[20, 25, 30, 35, 40, 45, 50, 60].map((m) => ({ course: m, marche: 0, reps: 1 })),
];
export const OBJECTIFS: Record<Kind, { titre: string; cible: number; semainesMin: number }> = {
  '30min': { titre: 'Courir 30 minutes sans m’arrêter', cible: 7, semainesMin: 4 },
  '5k': { titre: 'Finir mon premier 5 km', cible: 8, semainesMin: 4 },
  '10k': { titre: 'Finir un 10 km', cible: 12, semainesMin: 4 },
  forme: { titre: 'Me mettre en forme', cible: 7, semainesMin: 12 },
  regul: { titre: 'Courir régulièrement', cible: 5, semainesMin: 8 },
  dist: { titre: 'Finir une course', cible: 8, semainesMin: 4 },
};
/**
 * Objectif d'un plan, distance libre comprise (15 km, 20 km…) : on vise la durée de course continue qu'il faut pour la
 * finir à une allure de débutant (≈ 7:30/km), plafonnée au haut de l'échelle (60 min). Règle de terrain : au-delà
 * d'une heure, la suite se prépare avec un plan avec montre.
 */
export function objectifDe(p: { kind: Kind; km?: number }): { titre: string; cible: number; semainesMin: number } {
  if (p.kind !== 'dist' || !(p.km && p.km > 0)) return OBJECTIFS[p.kind];
  const min = p.km * 7.5; let cible = ECHELLE.findIndex((e, i) => i >= 5 && e.course >= min);
  if (cible < 0) cible = ECHELLE.length - 1;
  const km = String(Math.round(p.km * 10) / 10).replace('.', ',');
  return { titre: `Finir un ${km} km`, cible: Math.max(5, cible), semainesMin: 4 };
}
export const RESSENTI = 'Tu dois pouvoir parler en courant : 3 à 4 sur 10.';
export const JOURS: Record<2 | 3, number[]> = { 2: [1, 5], 3: [0, 2, 5] };
/** Jours choisis valables : le bon nombre, distincts, et au moins un jour de repos entre deux séances (dimanche → lundi compris). */
export function joursValides(j: unknown, n: 2 | 3): number[] | null {
  if (!Array.isArray(j) || j.length !== n || !j.every((x) => Number.isInteger(x) && x >= 0 && x <= 6)) return null;
  const s = [...new Set(j as number[])].sort((a, b) => a - b); if (s.length !== n) return null;
  for (let i = 0; i < s.length; i++) { const nx = i + 1 < s.length ? s[i + 1] : s[0] + 7; if (nx - s[i] < 2) return null; }
  return s;
}
const DAY = 86400000;

export const etageDepart = (n: Niveau): number => [0, 1, 3, 5, 7][n]; // « quelques minutes » part de 2 min : on ne sait pas si c'est 1 ou 5

function lundiDe(date: string): number {
  const t = Date.parse(date + 'T00:00:00Z'); const d = (new Date(t).getUTCDay() + 6) % 7; return t - d * DAY;
}

function blocs(etage: number, allegee: boolean): Bloc[] {
  const e = ECHELLE[etage];
  if (e.marche === 0) {
    const c = allegee ? Math.max(5, Math.round((e.course * 0.75) / 5) * 5) : e.course;
    return [{ type: 'marche', min: 5 }, { type: 'course', min: c }, { type: 'marche', min: 5 }];
  }
  const reps = allegee ? Math.max(1, Math.floor(e.reps * 0.75)) : e.reps;
  const out: Bloc[] = [{ type: 'marche', min: 5 }];
  for (let r = 0; r < reps; r++) { out.push({ type: 'course', min: e.course }); if (r < reps - 1) out.push({ type: 'marche', min: e.marche }); }
  out.push({ type: 'marche', min: 5 });
  return out;
}
const somme = (b: Bloc[]) => b.reduce((a, x) => a + x.min, 0);

function seance(jour: number, etage: number, allegee: boolean, test: boolean): Seance {
  if (test) { const b: Bloc[] = [{ type: 'marche', min: 5 }, { type: 'libre', min: 30 }, { type: 'marche', min: 5 }]; return { jour, titre: 'Petit test', blocs: b, minutes: somme(b), test: true }; }
  const b = blocs(etage, allegee);
  return { jour, titre: ECHELLE[etage].marche === 0 ? 'Course continue' : 'Course-marche', blocs: b, minutes: somme(b) };
}

export function planDebutant(p: Pref): Plan {
  const depart = etageDepart(p.niveau); const { cible, semainesMin } = objectifDe(p);
  const atteint = depart >= cible; const t0 = lundiDe(p.debut);
  const base: Semaine[] = [];
  let etage = depart, monte = false;
  const fini = () => (atteint ? base.length >= Math.max(4, semainesMin) : base.length >= semainesMin && etage >= cible);
  for (let i = 0; i < 80 && !fini(); i++) {
    const allegee = i % 4 === 3;
    if (!allegee) { if (monte && etage < cible) etage++; monte = true; }
    base.push({ i, base: i, t: t0 + i * 7 * DAY, etage, type: allegee ? 'allegee' : 'normale', seances: [], minutes: 0 });
  }
  // un petit test toutes les 6 semaines, jamais pendant une semaine légère (il glisse d'une semaine)
  const tests = new Set<number>();
  for (let k = 5; k < base.length; k += 6) tests.add(base[k].type === 'allegee' ? k + 1 : k);
  const jours = joursValides(p.jours, p.parSemaine) ?? JOURS[p.parSemaine];
  for (const w of base) {
    w.seances = jours.map((j, k) => seance(j, w.etage, w.type === 'allegee', tests.has(w.i) && k === jours.length - 1));
    w.minutes = w.seances.reduce((a, s) => a + s.minutes, 0);
  }
  const rep = new Set(p.repetes ?? []);
  const semaines = base.flatMap((w) => (rep.has(w.i) ? [w, { ...w, type: 'repetee' as const }] : [w])).map((w, i) => ({ ...w, i, t: t0 + i * 7 * DAY }));
  return { kind: p.kind, semaines, cible, atteint };
}

export function semaineDe(plan: Plan, t: number): Semaine | null {
  return plan.semaines.find((w) => t >= w.t && t < w.t + 7 * DAY) ?? null;
}

/** La consigne d'une séance, en une phrase simple. */
export function consigne(s: Seance): string {
  const a = s.blocs[0].min, z = s.blocs[s.blocs.length - 1].min;
  if (s.test) return `${a} min de marche, puis cours à ton aise le plus longtemps possible (${s.blocs[1].min} min au maximum), puis ${z} min de marche.`;
  const cs = s.blocs.filter((b) => b.type === 'course');
  if (cs.length === 1) return `${a} min de marche, puis ${cs[0].min} min de course continue, puis ${z} min de marche.`;
  const m = s.blocs.find((b, k) => b.type === 'marche' && k > 0 && k < s.blocs.length - 1)!.min;
  return `${a} min de marche, puis ${cs.length} × ${cs[0].min} min de course entrecoupées de ${m} min de marche, puis ${z} min de marche.`;
}

export interface Prog extends Pref { repetes: number[]; prenom?: string }
const KINDS: Kind[] = ['30min', '5k', '10k', 'forme', 'regul', 'dist'];
/** Vérifie une préférence relue du stockage ; null si elle est inutilisable. */
export function normaliserProg(x: unknown): Prog | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  if (!KINDS.includes(o.kind as Kind) || ![0, 1, 2, 3, 4].includes(o.niveau as number) || ![2, 3].includes(o.parSemaine as number)) return null;
  if (typeof o.debut !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.debut) || !Number.isFinite(Date.parse(o.debut + 'T00:00:00Z'))) return null;
  const repetes = [...new Set(Array.isArray(o.repetes) ? (o.repetes as unknown[]).filter((v): v is number => Number.isInteger(v) && (v as number) >= 0) : [])].sort((a, b) => a - b);
  const prenom = typeof o.prenom === 'string' && o.prenom.trim() ? o.prenom.trim().slice(0, 40) : undefined;
  const jours = joursValides(o.jours, o.parSemaine as 2 | 3);
  const km = typeof o.km === 'number' && o.km >= 1 && o.km <= 200 ? o.km : undefined;
  if (o.kind === 'dist' && !km) return null;
  return { kind: o.kind as Kind, ...(o.kind === 'dist' ? { km } : {}), niveau: o.niveau as Niveau, parSemaine: o.parSemaine as 2 | 3, debut: o.debut, repetes, ...(prenom ? { prenom } : {}), ...(jours ? { jours } : {}) };
}
