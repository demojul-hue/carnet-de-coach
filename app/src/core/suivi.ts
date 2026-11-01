// Suivi du plan débutant : où j'en suis cette semaine, ce qu'il reste à faire, et quand proposer de refaire une semaine.
// Rien n'est décidé tout seul : `proposition` n'est qu'une suggestion que la personne accepte ou non.
import { semaineDe, type Plan, type Seance, type Semaine } from './beginner.ts';

export interface Sortie { id: string; /** AAAA-MM-JJ */ date: string; min: number; km?: number | null; /** ressenti de 1 à 10 */ rpe?: number | null }
export interface Suivi {
  semaine: Semaine | null; index: number | null; nSemaines: number; avant: boolean; fini: boolean;
  faites: number; prevues: number;
  aujourdhui: Seance | null; faiteAujourdhui: boolean;
  prochaine: { seance: Seance; jour: number } | null;
  minutesSemaine: number;
  /** semaines précédentes d'affilée où presque toutes les séances ont été faites. */
  serie: number;
  total: { sorties: number; minutes: number; plusLongue: number };
  proposition: { type: 'refaire'; raison: 'manquee' | 'dure' } | null;
}
const DAY = 86400000;
const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export function suivi(plan: Plan, sorties: Sortie[], now: number): Suivi {
  const t = Math.floor(now / DAY) * DAY;
  const valides = sorties.map((s) => ({ ...s, t: Date.parse(s.date + 'T00:00:00Z') })).filter((s) => fin(s.t) && fin(s.min) && s.min > 0);
  const dans = (w: Semaine) => valides.filter((s) => s.t >= w.t && s.t < w.t + 7 * DAY);
  const w = semaineDe(plan, t);
  const S = plan.semaines;
  const base = { nSemaines: S.length, avant: t < S[0].t, fini: t >= S[S.length - 1].t + 7 * DAY, total: { sorties: valides.length, minutes: valides.reduce((a, s) => a + s.min, 0), plusLongue: valides.reduce((m, s) => Math.max(m, s.min), 0) } };
  if (!w) return { ...base, semaine: null, index: null, faites: 0, prevues: 0, aujourdhui: null, faiteAujourdhui: false, prochaine: null, minutesSemaine: 0, serie: 0, proposition: null };
  const faitesW = dans(w);
  const dow = (new Date(t).getUTCDay() + 6) % 7;
  const prochaine = faitesW.length < w.seances.length ? { seance: w.seances[faitesW.length], jour: w.seances[faitesW.length].jour } : null;
  let serie = 0;
  for (let k = w.i - 1; k >= 0; k--) { const p = S[k]; if (dans(p).length >= Math.max(1, p.seances.length - 1)) serie++; else break; }
  let proposition: Suivi['proposition'] = null;
  if (w.i > 0 && w.type !== 'repetee') {
    const p = S[w.i - 1], vues = dans(p);
    if (vues.length < Math.ceil(p.seances.length / 2)) proposition = { type: 'refaire', raison: 'manquee' };
    else {
      const r = vues.map((s) => s.rpe).filter((x): x is number => fin(x));
      if (r.length >= 2 && r.reduce((a, b) => a + b, 0) / r.length >= 8) proposition = { type: 'refaire', raison: 'dure' };
    }
  }
  return {
    ...base, semaine: w, index: w.i, faites: faitesW.length, prevues: w.seances.length,
    aujourdhui: w.seances.find((s) => s.jour === dow) ?? null, faiteAujourdhui: valides.some((s) => s.t === t),
    prochaine, minutesSemaine: faitesW.reduce((a, s) => a + s.min, 0), serie, proposition,
  };
}

/** Sorties notées à la main, en CSV (séparateur « ; », lisible par Excel en français). */
export function csvSorties(l: Sortie[]): string {
  const rows = l.slice().sort((a, b) => a.date.localeCompare(b.date)).map((s) => [s.date, String(s.min), s.km != null ? String(s.km).replace('.', ',') : '', s.rpe != null ? String(s.rpe) : ''].join(';'));
  return ['date;minutes;km;ressenti (1 à 10)', ...rows].join('\r\n') + '\r\n';
}
