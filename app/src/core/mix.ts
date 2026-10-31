// Sports mélangés : un coureur peut remplacer des footings par du vélo ou de la natation (moins de chocs, même
// travail du cœur), un cycliste ou un nageur peut ajouter de la course ou un autre sport. Seules les séances
// faciles sont remplacées : les séances de qualité et la sortie longue restent dans le sport de l'objectif.
import { bike, run, swim, type Ath, type Session } from './multisport.ts';

export type Sport = 'run' | 'bike' | 'swim';
/** Nombre de séances par semaine dans chaque autre sport (0 à 2). */
export type Mix = Partial<Record<Sport, number>>;
export interface Day { k: string; title: string; det: string; km: number; z: string; min?: number; sport?: string; parts?: Session[]; strength?: boolean; dbl?: number; mix?: boolean; [x: string]: unknown }

/** Durée équivalente d'une séance facile dans un autre sport, à effort cardiaque comparable : règle de terrain
 *  (à vélo il faut plus longtemps pour le même travail : pas de choc, une partie du corps au repos ; Millet 2009). */
export const EQUIV: Record<Sport, number> = { run: 1, bike: 1.4, swim: 1 };
const BORNES: Record<Sport, [number, number]> = { run: [25, 70], bike: [40, 150], swim: [30, 75] };
const r5 = (x: number) => Math.round(x / 5) * 5;
/** Phases où l'on mélange : construction et récupération ; pas à l'approche de la course (on garde le spécifique). */
export const PHASES_MIX = new Set(['développement', 'spécifique', 'récup', 'entretien']);
/** Ordre de préférence des jours remplacés : milieu de semaine d'abord, loin du week-end. */
const ORDRE = [2, 4, 0, 5, 3, 1, 6];

export function seanceMix(sport: Sport, min: number, a: Ath, prog: number, k: number): Session {
  const m = Math.max(BORNES[sport][0], Math.min(BORNES[sport][1], r5(min)));
  return sport === 'bike' ? bike('endurance', m, a, prog) : sport === 'swim' ? swim(k % 2 ? 'endurance' : 'technique', m, a, prog) : run('footing', m, a, prog);
}
/** Minutes d'une séance facile du plan (course : km × allure facile). */
export const minutesDe = (d: Day, paceE: number) => (d.min && d.sport && d.sport !== 'run' ? d.min : d.min && !d.km ? d.min : (d.km * paceE) / 60);

/**
 * Une semaine mélangée. `main` : sport de l'objectif. Les footings faciles du sport principal sont remplacés,
 * au plus tous sauf un quand il y en a trois ou plus ; s'il en manque, la séance est ajoutée sur un jour de repos
 * (en gardant au moins un jour sans rien). Renvoie les jours modifiés (nouveau tableau).
 */
export function mixWeek(days: Day[], main: Sport, mix: Mix, a: Ath, opts: { phase: string; prog?: number; paceE: number }): Day[] {
  if (!PHASES_MIX.has(opts.phase)) return days;
  const q: Record<Sport, number> = { run: 0, bike: 0, swim: 0 };
  for (const s of ['bike', 'swim', 'run'] as Sport[]) if (s !== main) q[s] = Math.min(2, Math.max(0, Math.round(mix[s] || 0)));
  const total = q.run + q.bike + q.swim; if (!total) return days;
  // alternance : vélo, natation, vélo, natation…
  const order: Sport[] = []; while (order.length < total) for (const s of ['bike', 'swim', 'run'] as Sport[]) if (q[s] > 0) { order.push(s); q[s]--; }
  const out = days.map((d) => ({ ...d }));
  const isEasyMain = (d: Day) => d.k === 'E' && !d.mix && (main === 'run' ? !d.sport || d.sport === 'run' : d.sport === main && (d.parts?.length ?? 1) === 1);
  const easy = ORDRE.filter((i) => out[i] && isEasyMain(out[i]));
  const maxRepl = easy.length >= 3 ? easy.length - 1 : easy.length;
  const ref = easy.length ? easy.reduce((s, i) => s + minutesDe(out[i], opts.paceE), 0) / easy.length : main === 'run' ? 40 : 60;
  let n = 0;
  for (const sport of order) {
    let i: number | undefined; let base: number;
    if (n < maxRepl) { i = easy[n]; base = minutesDe(out[i], opts.paceE); n++; }
    else {
      const rest = ORDRE.filter((j) => out[j] && out[j].k === 'X' && !/Indisponible/.test(out[j].title));
      if (rest.length <= 1) break; // un jour sans rien, toujours
      // jamais la veille d'une séance dure ou d'une course
      i = rest.find((j) => !['Q', 'L', 'R'].includes(out[j + 1]?.k ?? '')) ?? rest[0]; base = Math.min(ref, main === 'run' ? 35 : 45);
    }
    const prev = out[i!];
    const s = seanceMix(sport, (base / EQUIV[main]) * EQUIV[sport], a, opts.prog ?? 0.5, i!);
    out[i!] = { k: 'E', title: s.title, det: s.det, km: sport === 'run' ? Math.round(s.km * 10) / 10 : 0, min: s.min, z: s.z, sport, parts: [s], strength: prev.strength, mix: true };
  }
  return out;
}
