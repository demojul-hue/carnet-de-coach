// Plan du coach sur Nolio, affiché dans la V2. Quand Nolio est connecté et a des séances prévues, le plan affiché est
// celui du coach, à l'identique (core/nolioplan.ts le range en semaines) : Tempo ne l'adapte pas, ne le déplace pas.
// Ici : conversion au format du plan de Tempo (semaines de 7 jours, séances t / f / km), lue par le Plan, la séance du
// jour et la semaine d'Aujourd'hui. Le calendrier est gardé sur le téléphone (clé coach-nolio-plan).
import { planNolio, type Prevue } from '../core/nolioplan.ts';

const F: Record<string, string> = { Q: 'q', L: 'l', E: 'e', R: 'race', X: 'r' };

export function nolioVersPlan(rows: Prevue[] | null | undefined, now = Date.now()): any | null {
  if (!Array.isArray(rows) || !rows.length) return null;
  const P = planNolio(rows, { today: now, easyPace: 360 });
  if (!P || !P.W.length) return null;
  const weeks = P.W.map((w, i) => {
    const days = w.days.map((d) => {
      if (d.k === 'X' && !d.nolio.length) return { t: 'Repos', f: 'r', km: 0, sec: 0, spec: null };
      const autre = !!d.sport && d.sport !== 'run';
      return { t: d.title, f: autre ? 'e' : F[d.k] || 'e', km: autre ? 0 : d.km || 0, sec: (d.min || 0) * 60, spec: null, nolio: true, sport: d.sport || 'run',
        why: d.det || 'Séance prévue par ton coach sur Nolio.', ...(d.min ? { min: d.min } : {}) };
    });
    return { w: i + 1, ph: 0, light: false, vol: Math.round(days.reduce((a: number, s: any) => a + (s.f === 'race' ? 0 : s.km), 0)), days };
  });
  // planNolio range en jours UTC ; le Plan démarre au lundi local de la même date
  const t = new Date(P.W[0].t), debut = new Date(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()).getTime();
  return { nolio: true, weeks, phases: [{ n: 'Plan du coach', a: 1, b: weeks.length }], debut, cree: debut, paces: null, kit: { HR: {} }, goalM: null, course: P.course };
}
