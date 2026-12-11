// VDOT tiré de la dernière meilleure performance (demande de judo, 9 déc. 2026) : après l'onboarding, le niveau du plan
// suit les chronos réellement courus. Une course (10 km en 52 min), un meilleur effort de la montre (3 km le plus rapide
// d'une sortie) ou une répétition de fractionné (un 1 000 m d'un 6 × 1 000 m) plus rapide que le niveau du plan le relève.
// Module pur, testé dans app/test/vdotperf.test.ts.
//
// Science : formule de Daniels et Gilbert (VDOT d'un temps sur une distance, cite('daniels')). Une répétition n'est pas
// courue à fond : son VDOT, calculé comme si c'était une course sur cette distance, est une borne basse du niveau réel
// (règle de prudence de Tempo, pas une valeur publiée). Le niveau ne baisse jamais à cause d'une séance : seules les
// pauses le font (core/niveau.ts, engine.ts merge).
//
// Garde-fous (gardés de la PR 22) : activités aberrantes (core/resume.ts activitesAberrantes : vélo enregistré en course,
// GPS qui saute), plus de 8 points au-dessus du niveau du plan (même seuil que engine.ts D.niveauConnu), parcours en
// descente ou vallonné pour les segments (plus de 12 m de D+ par km), distances de moins de 1 000 m (trop courtes pour la
// formule ; les tables de Daniels commencent au 1 500 m).
import { vdotOf } from './engine.ts';
import { activitesAberrantes } from './resume.ts';

const DAY = 864e5;
export const DIST_MIN = 1000, MARGE_MAX = 8, D_PLUS_MAX = 12, PAS_MIN = 0.3;

export interface RunP {
  id?: string | number; date: number; km: number; mov: number; elev?: number | null; name?: string;
  best?: Record<string, number> | null; reps?: { reps: { d: number; t: number; v?: number }[] } | null;
}
export type Genre = 'course' | 'effort' | 'rep';
export interface PerfS { vdot: number; d: number; t: number; genre: Genre; date: number; name?: string }

/** Meilleure performance d'une séance : sortie entière (≥ 3 km), meilleurs efforts de la montre (≥ 1 000 m), répétitions
 *  de fractionné (≥ 1 000 m, environ). `cf` (≤ 1) corrige les conditions (chaleur, vent), comme core/analyse. */
export function perfSeance(r: RunP, cf = 1): PerfS | null {
  if (!r || !(r.km > 0) || !(r.mov > 0)) return null;
  const c: PerfS[] = [];
  const add = (d: number, t: number, genre: Genre) => { if (d >= DIST_MIN * 0.97 && t > 0) { const v = vdotOf(d, t * cf); if (v > 25 && v < 85) c.push({ vdot: v, d, t, genre, date: r.date, name: r.name }); } };
  if (r.km >= 3) add(r.km * 1000, r.mov, 'course');
  const plat = !((r.elev || 0) / r.km > D_PLUS_MAX);
  if (plat && r.best) for (const [k, s] of Object.entries(r.best)) { const m = +k, t = +s; if (m >= 1500 && m < r.km * 1000 * 0.97) add(m, t, 'effort'); } // GPS seconde par seconde : 1 500 m au moins
  if (plat && r.reps && Array.isArray(r.reps.reps)) for (const x of r.reps.reps) if (x && x.d > 0 && x.t > 0) add(x.d, x.t, 'rep');
  return c.sort((a, b) => b.vdot - a.vdot)[0] || null;
}

/** Meilleure performance courue depuis `depuis` (création du plan), garde-fous compris ; null s'il n'y en a pas. */
export function meilleurePerf(runs: RunP[], depuis: number, niveau: number, now = Date.now()): PerfS | null {
  const R = (runs || []).filter((r) => r && r.date >= depuis && r.date <= now + DAY);
  if (!R.length) return null;
  const aber = activitesAberrantes(runs as any);
  const plafond = niveau > 15 ? niveau + MARGE_MAX : Infinity;
  let best: PerfS | null = null;
  for (const r of R) {
    if (aber.has(r as any)) continue;
    const p = perfSeance(r); if (!p || p.vdot > plafond) continue;
    if (!best || p.vdot > best.vdot + 1e-9 || (Math.abs(p.vdot - best.vdot) <= 1e-9 && p.date > best.date)) best = p;
  }
  return best;
}

/** Le plan doit-il monter ? Oui si la performance dépasse son niveau d'au moins 0,3 point (bruit de mesure). */
export function relevePerf(niveau: number, p: PerfS | null): number {
  if (!p || !(niveau > 0)) return 0;
  const d = Math.round((p.vdot - niveau) * 10) / 10;
  return d >= PAS_MIN ? d : 0;
}

const km = (m: number) => m >= 21000 && m <= 21200 ? 'semi' : m >= 42000 && m <= 42400 ? 'marathon' : m < 1950 ? `${Math.round(m / 10) * 10} m` : `${String(Math.round(m / 100) / 10).replace('.', ',')} km`;
const ms = (s: number) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
/** Libellé de la performance, pour EP.src.vdot et « Le plan s'est adapté ». */
export function libellePerf(p: PerfS): string {
  return `${p.genre === 'rep' ? 'répétition de' : p.genre === 'effort' ? 'meilleur effort sur' : ''} ${km(p.d)} en ${ms(p.t)}`.trim();
}
