// Plan multisport (triathlon, vélo, natation) dans le format du plan de course à pied : semaines, phases, jours.
// Le calcul des séances est dans core/multisport.ts (pur, testé) ; ici on place les semaines et on lit le profil.
import { DAY, distIn, store, timeFor, velAtVO2 } from '../core/util';
import { EVENTS, estimate, hoursPlan, week, type Ath, type Phase } from '../core/multisport.ts';

export const MS_KEY = 'coach-ms';
export interface MsPrefs { ftp?: number | null; css?: number | null }
export const msPrefs = (): MsPrefs => (store.get(MS_KEY) as MsPrefs) || {};
const wkStart = (t: number) => { const d = new Date(t); const dow = (d.getUTCDay() + 6) % 7; return Math.floor(t / DAY) * DAY - dow * DAY; };

type A = { today: number; vdot: number; paces: { E: [number, number] }; weeks?: { h: number; hx?: number }[] };
export function athlete(A: A, v = A.vdot): Ath {
  const ef = velAtVO2(A.vdot) / velAtVO2(v); const p = msPrefs();
  return {
    vdot: v, ftp: p.ftp || null, css: p.css || null,
    pc: { E: [A.paces.E[0] * ef, A.paces.E[1] * ef], T: 3600 / (distIn(v, 3600) / 1000), I: 60000 / velAtVO2(v), HM: timeFor(v, 21097.5) / 21.0975, M: timeFor(v, 42195) / 42.195, K10: timeFor(v, 10000) / 10 },
  };
}
/** Temps estimé d'une épreuve multisport (s). */
export function msEstimate(A: A, key: string) { return estimate(key, athlete(A), (d) => timeFor(A.vdot, d)); }

type Goal = { t: number; dist: string; goalT: number; name?: string; prio?: string };
export function buildMultiPlan(A: A, G: Goal[], main: Goal) {
  const key = main.dist; const ev = EVENTS[key];
  const w0 = wkStart(A.today); const wi = (t: number) => Math.floor((wkStart(t) - w0) / (7 * DAY));
  const ri = wi(main.t); const nW = Math.min(58, ri + 1 + ev.rec);
  const W: any[] = []; for (let i = 0; i < nW; i++) W.push({ i, t: w0 + i * 7 * DAY, phase: null as Phase | null, goal: main, races: [] });
  W[ri].phase = 'course';
  for (let k = 0; k < ev.rec; k++) if (W[ri + 1 + k]) W[ri + 1 + k].phase = 'récup';
  for (let k = 1; k < ev.taper; k++) if (W[ri - k]) W[ri - k].phase = 'affûtage';
  for (let k = ev.taper; k < ev.taper + ev.spec; k++) { const w = W[ri - k]; if (w && !w.phase) { w.phase = 'spécifique'; w.specK = ev.taper + ev.spec - 1 - k; w.specN = ev.spec; } }
  let run = 0; for (const w of W) { if (!w.phase) w.phase = 'développement'; if (['développement', 'spécifique'].includes(w.phase)) { run++; if (run % 4 === 0) w.deload = true; } else run = 0; }
  // temps de départ : les heures des dernières semaines (course, plus vélo et natation lus sur la montre) ;
  // sans vélo ni natation enregistrés, les heures de course un peu majorées pour les autres sports
  const recent = (A.weeks || []).slice(-8); const hRun = recent.reduce((s, x) => s + x.h, 0), other = recent.reduce((s, x) => s + (x.hx || 0), 0);
  const h0 = recent.length ? (other > 0 ? (hRun + other) / recent.length : (hRun / recent.length) * (ev.kind === 'tri' ? 1.6 : 1.2)) : null;
  const mins = hoursPlan(key, nW, h0);
  const est = msEstimate(A, key); const raceDay = (new Date(main.t).getUTCDay() + 6) % 7;
  let devK = 0;
  for (const w of W) {
    const months = Math.max(0, (w.t - A.today) / (30.44 * DAY)); const v = A.vdot + 0.15 * months; w.vdot = v;
    const ath = athlete(A, v);
    w.pc = { ...ath.pc, R: ath.pc.I * 0.94, K5: ath.pc.I * 1.0 };
    const prog = w.specN ? (w.specK + 1) / w.specN : (devK++ % 6) / 6;
    const days = week(key, w.phase, mins[w.i], ath, prog, !!w.deload, raceDay, est);
    w.days = days.map((d) => ({ ...d }));
    if (['développement', 'spécifique'].includes(w.phase)) [1, 3].forEach((i) => { if (w.days[i].k === 'Q' || w.days[i].k === 'E') w.days[i].strength = true; });
    w.total = w.days.reduce((s: number, d: { km: number }) => s + d.km, 0); w.km = w.total;
    w.hours = w.days.reduce((s: number, d: { min: number }) => s + d.min, 0) / 60;
  }
  const nRuns = Math.round(W.reduce((s, w) => s + w.days.filter((d: { k: string }) => d.k !== 'X').length, 0) / W.length);
  return { W, G, mains: [main], nRuns, cap0: 0, best: 0, multi: true, event: ev, est };
}
