// Renforcement du mode débutant (demande de judo, 28 déc. 2026) : quatre routines courtes, sans matériel, guidées au chrono.
// Hanches et tronc d'abord : c'est le programme qui a réduit les blessures chez des coureurs débutants (Leppänen 2024, encadré par
// un kiné) ; un travail des pieds et chevilles seul ne l'a pas fait. Durées et nombre de tours : règle de terrain.
import { EX, type Exercise, type Pose } from './strength.ts';
import type { Bloc, Routine } from './debutant.ts';

export type ExoId = 'chaise' | 'pont' | 'marche' | 'equilibre' | 'planche' | 'quatre' | 'laterale' | 'mollets' | 'pointes' | 'voute' | 'balance' | 'cheville' | 'hanche' | 'fente';
interface Exo { poses: [Pose, Pose]; both?: boolean; hold?: boolean; prop?: Exercise['prop']; /** secondes, par côté s'il y en a deux. */ s: number; cotes: boolean }
const de = (id: string, s: number, cotes: boolean, x: Partial<Exo> = {}): Exo => { const e = EX[id]; return { poses: e.poses, both: e.both, hold: e.hold, prop: e.prop, s, cotes, ...x }; };
const dos: Pose = { fx: 66, fy: 92, sh: 105, th: 200, tr: 180, th2: 20, sh2: 20, ua: 355, fa: 0 }, table: Pose = { fx: 20, fy: 90, sh: 0, th: 88, tr: 8, th2: 268, sh2: 180, ua: 270, fa: 270, ua2: 270, fa2: 270, toe: 180, toe2: 180 };
export const EXOS: Record<ExoId, Exo> = {
  chaise: de('squat-pdc', 40, false), pont: { poses: [dos, { ...dos, th: 160, tr: 168, ua: 340, fa: 355 }], both: true, s: 40, cotes: false },
  marche: de('step-up', 30, true), equilibre: de('equilibre', 30, true), planche: de('planche', 25, false),
  quatre: { poses: [table, { ...table, th2: 180, sh2: 180, ua2: 5, fa2: 5 }], s: 40, cotes: false }, laterale: de('planche-laterale', 20, true),
  mollets: de('mollets', 40, false, { both: true, prop: undefined, poses: [{ ...EX.mollets.poses[0], toe: 0 }, EX.mollets.poses[1]] }), pointes: de('tibias', 40, false), voute: de('pied-court', 30, true),
  balance: de('balancier', 30, true), cheville: de('genou-mur', 30, true), hanche: de('hanche-9090', 40, false), fente: de('fente-flechisseur', 30, true),
};
export const ROUTINES: Record<Routine, { exos: ExoId[]; tours: number }> = {
  hanches: { exos: ['chaise', 'pont', 'marche', 'equilibre'], tours: 2 }, tronc: { exos: ['planche', 'quatre', 'laterale', 'pont'], tours: 2 },
  pieds: { exos: ['mollets', 'pointes', 'equilibre', 'voute'], tours: 2 }, souplesse: { exos: ['balance', 'cheville', 'fente', 'hanche'], tours: 1 },
};
export interface PasR { ex: ExoId; cote: 0 | 1 | 2; tour: number; /** pause avant cet exercice. */ pause: boolean }
/** Routine à plat : une pause (« marche ») avant chaque effort (« course »), pour la même horloge que la séance guidée. */
export function derouler(r: Routine): { pas: PasR[]; blocs: Bloc[]; minutes: number } {
  const pas: PasR[] = [], blocs: Bloc[] = [], R = ROUTINES[r];
  for (let t = 1; t <= R.tours; t++) for (const ex of R.exos) for (const cote of (EXOS[ex].cotes ? [1, 2] : [0]) as (0 | 1 | 2)[]) {
    pas.push({ ex, cote, tour: t, pause: true }, { ex, cote, tour: t, pause: false }); blocs.push({ type: 'marche', min: (cote === 2 ? 8 : 15) / 60 }, { type: 'course', min: EXOS[ex].s / 60 });
  }
  return { pas, blocs, minutes: Math.round(blocs.reduce((a, b) => a + b.min, 0)) };
}
