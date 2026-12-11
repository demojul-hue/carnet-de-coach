// VDOT tiré de la dernière meilleure performance (demande de judo, 9 déc. 2026) : après l'onboarding, le niveau du plan
// suit les chronos réellement courus. Une course ou une sortie entière (10 km en 52 min) plus rapide que le niveau du plan le
// relève. Choix de judo (11 déc. 2026) : courses seulement, plus jamais une répétition ni un meilleur effort de la montre.
// Module pur, testé dans app/test/vdotperf.test.ts.
//
// Science : formule de Daniels et Gilbert (VDOT d'un temps sur une distance, cite('daniels')). Le niveau ne baisse jamais
// à cause d'une séance : seules les pauses le font (core/niveau.ts, engine.ts merge).
//
// Garde-fous (gardés de la PR 22) : activités aberrantes (core/resume.ts activitesAberrantes : vélo enregistré en course,
// GPS qui saute), plus de 8 points au-dessus du niveau du plan (même seuil que engine.ts D.niveauConnu).
import { vdotOf } from './engine.ts';
import { activitesAberrantes } from './resume.ts';

const DAY = 864e5;
export const MARGE_MAX = 8, PAS_MIN = 0.3;

export interface RunP {
  id?: string | number; date: number; km: number; mov: number; elev?: number | null; name?: string;
  best?: Record<string, number> | null; reps?: { reps: { d: number; t: number; v?: number }[] } | null;
}
export type Genre = 'course' | 'effort' | 'rep';
export interface PerfS { vdot: number; d: number; t: number; genre: Genre; date: number; name?: string }

/** Performance d'une séance : la sortie entière (3 km et plus), jamais un segment ni une répétition (choix de judo,
 *  11 déc. 2026). `cf` (≤ 1) corrige les conditions (chaleur, vent), comme core/analyse. */
export function perfSeance(r: RunP, cf = 1): PerfS | null {
  if (!r || !(r.km >= 3) || !(r.mov > 0)) return null;
  const v = vdotOf(r.km * 1000, r.mov * cf);
  return v > 25 && v < 85 ? { vdot: v, d: r.km * 1000, t: r.mov, genre: 'course', date: r.date, name: r.name } : null;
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
  return `${km(p.d)} en ${ms(p.t)}`;
}
