// Séance de course guidée à la voix, au téléphone : les étapes d'une séance (plan : ui/etapes.ts ; débutant : blocs de
// course et de marche) mises à plat, leur durée estimée, ce que dit la voix à chaque moment, et la distance GPS
// filtrée. Module pur, testé dans app/test/guide.test.ts.
import type { Etape } from './fitwkt.ts';
import type { Bloc } from './beginner.ts';

export type Genre = 'echauffement' | 'effort' | 'recup' | 'retour' | 'course' | 'marche';
export interface Pas { genre: Genre; label: string; dureeS?: number; distM?: number; allure?: [number, number]; rep?: [number, number] }

const GENRE: Record<string, Genre> = { warmup: 'echauffement', active: 'effort', recovery: 'recup', cooldown: 'retour' };
/** Étapes du plan à plat : une répétition « 6 × (1 000 m + 2 min) » devient 12 pas numérotés. */
export function deroule(steps: Etape[]): Pas[] {
  const out: Pas[] = [];
  const un = (e: Etape, rep?: [number, number]): Pas => ({ genre: GENRE[e.kind] ?? 'effort', label: e.label, ...(e.durationS ? { dureeS: e.durationS } : {}), ...(e.distanceM ? { distM: e.distanceM } : {}), ...(e.paceLow && e.paceHigh ? { allure: [Math.min(e.paceLow, e.paceHigh), Math.max(e.paceLow, e.paceHigh)] as [number, number] } : {}), ...(rep ? { rep } : {}) });
  for (const e of steps) {
    if (e.kind === 'repeat' && e.steps?.length) { const n = Math.max(1, e.reps ?? 1); for (let k = 1; k <= n; k++) for (const s of e.steps) { if (k === n && s.kind === 'recovery') continue; out.push(un(s, s.kind === 'active' ? [k, n] : undefined)); } }
    else out.push(un(e));
  }
  return out.filter((p) => (p.dureeS ?? 0) > 0 || (p.distM ?? 0) > 0);
}
/** Séance débutant (course-marche) en pas : chaque bloc devient un pas chronométré. */
export function depuisBlocs(blocs: Bloc[]): Pas[] {
  const nCourse = blocs.filter((b) => b.type === 'course').length; let k = 0;
  return blocs.filter((b) => b.min > 0).map((b) => {
    if (b.type === 'course') { k++; return { genre: 'course' as Genre, label: 'Course', dureeS: Math.round(b.min * 60), ...(nCourse > 1 ? { rep: [k, nCourse] as [number, number] } : {}) }; }
    if (b.type === 'marche') return { genre: 'marche' as Genre, label: 'Marche', dureeS: Math.round(b.min * 60) };
    return { genre: 'course' as Genre, label: 'Course libre', dureeS: Math.round(b.min * 60) };
  });
}
/** Durée estimée d'un pas (s) : sa durée, ou sa distance à l'allure moyenne visée (6:00/km par défaut). */
export const estime = (p: Pas) => p.dureeS ?? Math.round(((p.distM ?? 0) / 1000) * (p.allure ? (p.allure[0] + p.allure[1]) / 2 : 360));
export const totalS = (ps: Pas[]) => ps.reduce((a, p) => a + estime(p), 0);

/** Allure « 4:37 » (secondes par km). */
export const allure = (s: number) => { s = Math.round(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }; // arrondi d'abord : jamais « 3:60 »
const duree = (s: number) => s >= 60 && s % 60 === 0 ? (s === 60 ? '1 minute' : `${s / 60} minutes`) : s > 90 ? `${Math.floor(s / 60)} minutes ${s % 60}` : `${s} secondes`;
const dist = (m: number) => m >= 1000 ? `${String(Math.round(m / 100) / 10).replace('.', ',')} kilomètre${m >= 2000 ? 's' : ''}` : `${Math.round(m)} mètres`;

/** Ce que dit la voix au début d'un pas. */
export function annonce(p: Pas): string[] {
  const out: string[] = [];
  if (p.genre === 'course') out.push(p.rep ? `Course ${p.rep[0]} sur ${p.rep[1]}` : p.label, p.dureeS ? `${duree(p.dureeS)}, tranquille : tu dois pouvoir parler` : 'Tranquille');
  else if (p.genre === 'marche') out.push('Marche', `${duree(p.dureeS ?? 60)} pour récupérer`);
  else {
    out.push(p.rep ? `${p.label} ${p.rep[0]} sur ${p.rep[1]}` : p.label);
    out.push(p.distM ? dist(p.distM) : duree(p.dureeS ?? 0));
    if (p.allure) out.push(p.allure[1] - p.allure[0] <= 12 ? `Allure ${allure((p.allure[0] + p.allure[1]) / 2)} du kilomètre` : `Allure entre ${allure(p.allure[0])} et ${allure(p.allure[1])}`);
    else if (p.genre === 'recup') out.push('Récupère en trottinant');
  }
  return out;
}
/** Alerte pendant un pas : `reste` secondes (ou mètres si `enMetres`) avant la fin ; null si rien à dire. */
export function alerte(p: Pas, suivant: Pas | null, reste: number, enMetres = false): string[] | null {
  if (enMetres) { if (reste === 200 && (p.distM ?? 0) >= 600) return ['Encore 200 mètres']; return null; }
  if (reste === 60 && estime(p) >= 180) return ['Encore 1 minute'];
  if (reste === 10) return suivant ? [`Dans 10 secondes : ${suivant.genre === 'marche' ? 'marche' : suivant.genre === 'course' ? 'course' : suivant.label.toLowerCase()}`] : ['Plus que 10 secondes'];
  return null;
}
export function bilan(ps: Pas[], faits: number, sec: number, m: number | null): string[] {
  const out = ['Séance terminée'];
  out.push(`${Math.round(sec / 60)} minutes${m && m > 200 ? `, ${dist(m)}` : ''}`);
  out.push(faits >= ps.length ? 'Toutes les étapes faites, bravo' : `${faits} étapes sur ${ps.length}`);
  return out;
}

/* ---------------- distance GPS */
export interface Point { lat: number; lon: number; t: number; acc: number }
const R = 6371008.8, rad = Math.PI / 180;
export const ecart = (a: Point, b: Point) => { const h = Math.sin((b.lat - a.lat) * rad / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lon - a.lon) * rad / 2) ** 2; return 2 * R * Math.asin(Math.min(1, Math.sqrt(h))); };
/** Distance ajoutée par une nouvelle position : rien si elle est imprécise (> 35 m), trop proche (< 4 m) ou impossible à pied (> 9 m/s). */
export function pasGps(prec: Point | null, p: Point): { d: number; garde: boolean } {
  if (p.acc > 35) return { d: 0, garde: false };
  if (!prec) return { d: 0, garde: true };
  const d = ecart(prec, p), dt = (p.t - prec.t) / 1000; if (dt <= 0) return { d: 0, garde: false };
  if (d / dt > 9) return { d: 0, garde: false };
  if (d < 4) return { d: 0, garde: false };
  return { d, garde: true };
}
