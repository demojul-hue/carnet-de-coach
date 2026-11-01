// Plan multisport dynamique (triathlon, vélo, natation) : mêmes règles que le plan de course (adapt.ts), en minutes et
// sur toutes les activités de la montre (course, vélo, natation). Module pur, testé dans app/test/adaptMulti.test.ts.
//  1. Séance dure ou longue manquée les 7 derniers jours (moins de la moitié des minutes faites dans ce sport) :
//     déplacée au prochain jour facile de la semaine, à 48 h des autres séances dures ; sinon abandonnée.
//  2. Récupération : VFC basse ou FC de repos haute → la séance dure des 2 prochains jours devient facile.
//  3. Fatigue : fraîcheur très négative ou charge aiguë ≥ 1,5 fois la chronique → −20 % de durée sur 3 jours.
//  4. Régularité : moins de 70 % des minutes prévues faites sur 14 jours → −10 % sur 7 jours.
//  5. Surplus : 15 min et 20 % de plus que prévu sur une séance des 4 derniers jours (ou 30 min un jour de repos) → retirées des
//     séances faciles des 4 jours suivants (jamais sous 70 % ni sous 20 min). Seuils : règle de terrain.
import type { Adjust, Part, Readiness, Rule } from './adapt.ts';
import type { Jour, PlanLike } from './reprise.ts';

const DAY = 86400e3;
export interface Act { date: number; sport: 'run' | 'bike' | 'swim' | 'hike'; min: number }
export interface CtxM { today: number; acts: Act[]; readiness: Readiness; done?: Set<string>; cautious?: boolean }
export interface LogM { date: string; rule: Rule; reason: string; parts: Part[]; src: string[] }

const key = (t: number) => new Date(t).toISOString().slice(0, 10);
const HARD = (d: Jour) => d.k === 'Q' || d.k === 'L' || d.k === 'R' || (d.parts || []).some((p) => p.hard);
const minDe = (d: Jour) => d.min ?? (d.parts || []).reduce((s, p) => s + p.min, 0);
const r5 = (x: number) => Math.max(10, Math.round(x / 5) * 5);

function echelle(d: Jour, f: number): Jour {
  const ps = (d.parts || []).map((p) => ({ ...p, min: r5(p.min * f), km: Math.round(p.km * f * 10) / 10, det: p.det.replace(/^(\d+) min/, () => `${r5(p.min * f)} min`) }));
  return { ...d, parts: ps, min: ps.reduce((s, p) => s + p.min, 0), km: Math.round(d.km * f * 10) / 10, det: ps.length ? ps.map((p) => p.det).join(' · ') : d.det };
}
function facile(d: Jour): Jour {
  const ps = (d.parts || []).map((p) => (p.hard ? { ...p, hard: false, z: 'Z1–Z2', det: `Version facile : ${p.min} min en endurance, sans intensité.` } : p));
  return { ...d, k: 'E', parts: ps, det: ps.map((p) => p.det).join(' · '), title: d.title.startsWith('Facile') ? d.title : `Facile : ${d.title}` };
}

export function adaptMulti<P extends PlanLike>(plan0: P, ctx: CtxM): { plan: P; log: LogM[] } {
  const plan: P = structuredClone(plan0); const log: LogM[] = [];
  const all: { w: P['W'][number]; i: number; t: number; d: Jour }[] = [];
  for (const w of plan.W) w.days.forEach((d, i) => all.push({ w, i, t: w.t + i * DAY, d }));
  const today = Math.floor(ctx.today / DAY) * DAY;
  const ahead = all.filter((x) => x.t >= today && x.t < today + 14 * DAY);
  const note = (x: { d: Jour; t: number }, rule: Rule, parts: Part[], src: string[], from?: Jour) => {
    const reason = parts.map((p) => (typeof p === 'string' ? p : p.b)).join(' ');
    const a: Adjust = { rule, reason, parts, src, from: from && { title: from.title, km: from.km, det: from.det } };
    x.d.adj = [...(x.d.adj || []), a]; log.push({ date: key(x.t), rule, reason, parts, src });
  };
  const set = (x: { w: P['W'][number]; i: number; d: Jour }, d: Jour) => { x.d = d; x.w.days[x.i] = d; };
  const fait = (t: number, sport: string) => ctx.acts.filter((a) => key(a.date) === key(t) && (sport === 'multi' || sport === 'brick' || a.sport === sport)).reduce((s, a) => s + a.min, 0);
  const weekEnd = (t: number) => { const w = plan.W.find((w) => t >= w.t && t < w.t + 7 * DAY); return w ? w.t + 6 * DAY : t; };
  const libre = (from: number, to: number) => ahead.find((x) => x.t >= from && x.t <= to && x.d.k === 'E' && !all.some((y) => y !== x && HARD(y.d) && Math.abs(y.t - x.t) < 2 * DAY));
  const dd = (t: number) => new Date(t).toLocaleDateString('fr-BE', { day: 'numeric', month: 'short', timeZone: 'UTC' });

  // 1. séance dure ou longue manquée
  const manquees = all.filter((x) => x.t < today && x.t >= today - 7 * DAY && HARD(x.d) && minDe(x.d) > 0 && !(ctx.done && ctx.done.has(key(x.t))) && fait(x.t, x.d.sport || 'multi') < minDe(x.d) * 0.5);
  const m = manquees.pop();
  if (m) {
    const slot = libre(today, weekEnd(today));
    if (slot) { const from = slot.d; set(slot, { ...m.d, adj: undefined }); note(slot, 'manquée', ['La séance', { b: m.d.title }, `du ${dd(m.t)} n’a pas été faite : déplacée ici, avec 48 h de marge avant et après les autres séances dures.`], ['pfitzinger2019'], from); }
    else { const parts: Part[] = ['La séance', { b: m.d.title }, `du ${dd(m.t)} n’a pas été faite : pas de place cette semaine sans enchaîner deux efforts durs, elle est abandonnée.`]; log.push({ date: key(m.t), rule: 'manquée', reason: parts.map((p) => (typeof p === 'string' ? p : p.b)).join(' '), parts, src: ['pfitzinger2019'] }); }
  }
  // 2. récupération
  const R = ctx.readiness;
  if (R.hrv === 'low' || (R.rhrDelta != null && R.rhrDelta >= 5)) {
    const x = ahead.find((y) => y.t <= today + 2 * DAY && HARD(y.d) && y.d.k !== 'L');
    if (x) { const from = x.d; set(x, facile(x.d)); note(x, 'récupération', [R.hrv === 'low' ? 'VFC sous ta zone normale : ton corps récupère moins bien.' : `FC de repos ${Math.round(R.rhrDelta!)} bpm au-dessus de ton habitude.`, 'Séance passée en endurance facile.'], ['vesterinen2016'], from); }
  }
  // 3. fatigue
  const tsbMin = ctx.cautious ? -20 : -25, acwrMax = ctx.cautious ? 1.3 : 1.5;
  if ((R.tsb != null && R.tsb < tsbMin) || (R.acwr != null && R.acwr > acwrMax)) {
    const why = R.tsb != null && R.tsb < tsbMin ? `fraîcheur à ${Math.round(R.tsb)}` : `charge des 7 derniers jours ${String(Math.round(R.acwr! * 10) / 10).replace('.', ',')} fois ta moyenne des 4 semaines`;
    for (const x of ahead.filter((y) => y.t < today + 3 * DAY && minDe(y.d) > 0 && y.d.k !== 'R')) { const from = x.d; set(x, echelle(x.d, 0.8)); note(x, 'fatigue', [`Fatigue élevée (${why}) : durée réduite de 20 % sur 3 jours.`], ['banister1991', 'gabbett2016', 'impellizzeri2020'], from); }
  }
  // 4. régularité
  const span = all.filter((x) => x.t < today && x.t >= today - 14 * DAY);
  const prevu = span.reduce((s, x) => s + minDe(x.d), 0);
  const since = span.length ? Math.min(...span.map((x) => x.t)) : today;
  const faits = ctx.acts.filter((a) => a.date < today && a.date >= since).reduce((s, a) => s + a.min, 0);
  if (prevu >= 180 && faits < prevu * 0.7) {
    const p = Math.round((faits / prevu) * 100);
    for (const x of ahead.filter((y) => y.t < today + 7 * DAY && (y.d.k === 'E' || y.d.k === 'L') && minDe(y.d) > 0)) { const from = x.d; set(x, echelle(x.d, 0.9)); note(x, 'régularité', [`${p} % des minutes prévues faites sur 14 jours : 10 % de moins cette semaine, pour reprendre sans à-coup.`], ['gabbett2016'], from); }
  }
  // 5. surplus
  let S = 0; const quoi: string[] = [];
  for (const x of all.filter((y) => y.t < today && y.t >= today - 4 * DAY)) {
    const prevu = minDe(x.d); const fait = ctx.acts.filter((a) => key(a.date) === key(x.t)).reduce((s, a) => s + a.min, 0); const extra = Math.round(fait - prevu);
    if (prevu <= 0 ? fait >= 30 : extra >= 15 && fait > prevu * 1.2) { S += extra; quoi.push(`${dd(x.t)} : ${Math.round(fait)} min au lieu de ${Math.round(prevu)}.`); }
  }
  if (S >= 15) {
    let reste = S;
    for (const x of ahead.filter((y) => y.t < today + 4 * DAY && y.d.k === 'E' && minDe(y.d) > 0)) {
      if (reste < 5) break; const m = minDe(x.d); const cut = Math.min(reste, m - Math.max(20, m * 0.7)); if (cut < 5) continue;
      const from = x.d; set(x, echelle(x.d, (m - cut) / m)); reste -= cut;
      note(x, 'surplus', [...quoi, `${S} min de plus que prévu : séance raccourcie pour garder la charge de la semaine.`], ['gabbett2016', 'impellizzeri2020'], from);
    }
  }
  return { plan, log };
}
