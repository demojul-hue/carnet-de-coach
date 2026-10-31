// Rubrique Nutrition : réglages (régime, exclusions), plan des jours à venir tiré du plan d'entraînement.
import { mount, unmount } from 'svelte';
import NutritionTab from './nutrition/NutritionTab.svelte';
import { DAY, HOOKS, store } from '../core/util';
import { dayPlan, loadDuJour, type Semaine, type Slot, type DayIn, type DayPlan, type Diet, type Prefs } from '../core/nutrition.ts';
import { getAnswers } from './bilan';
import { deficits, type Objectif, type Pesee } from '../core/poids.ts';

export const NKEY = 'coach-nutri';
const DIET_FROM_BILAN: Record<string, Diet> = { omni: 'omnivore', flexi: 'flexitarien', vege: 'vegetarien', vegan: 'vegan' };
export function nutriPrefs(): Prefs {
  const s = store.get(NKEY) as Prefs | null; if (s && s.diet) return { persons: 1, ...s, excl: s.excl || [] };
  const a = getAnswers(); const supp = Array.isArray(a['en.supp']) ? (a['en.supp'] as string[]) : [];
  return { diet: DIET_FROM_BILAN[String(a['en.diet'] || '')] || 'omnivore', excl: [], persons: 1, quick: false, sweat: null, caffeine: supp.includes('cafeine') };
}
export function setNutriPrefs(p: Prefs) { store.set(NKEY, p); for (const f of listeners) f(); }
const listeners: Array<() => void> = []; export const onNutri = (f: () => void) => { listeners.push(f); return () => { const i = listeners.indexOf(f); if (i >= 0) listeners.splice(i, 1); }; };

type PlanDay = { k: string; km: number; min?: number; sport?: string; strength?: boolean; dbl?: number; title?: string };
type A = { today: number; p: { weight: number; height?: number }; plan?: { W: { t: number; phase?: string; days: PlanDay[]; pc: { E: [number, number]; T: number } }[]; mains?: { t: number; goalT: number; dist: number; name?: string }[] } | null };
/** Séance prévue un jour donné, avec sa durée estimée. */
export function sessionOn(Aa: A, t: number): DayIn | null {
  const P = Aa.plan; if (!P) return null; const w = P.W.find((x) => t >= x.t && t < x.t + 7 * DAY); if (!w) return null;
  const d = w.days[Math.round((t - w.t) / DAY)]; if (!d) return null;
  const e = (w.pc.E[0] + w.pc.E[1]) / 2; const pace = d.k === 'Q' ? (e + w.pc.T) / 2 : d.k === 'R' ? w.pc.T : e;
  return { k: d.k, km: d.km, min: d.sport && d.sport !== 'run' && d.min ? d.min : Math.round((d.km * pace) / 60), title: d.title, strength: d.strength, dbl: d.dbl };
}
/** Poids de forme : objectif choisi par l'athlète et pesées. */
const POIDS_KEY = 'coach-poids';
export interface PoidsData { obj: Objectif | null; pesees: Pesee[]; atteint?: string | null }
export const getPoids = (): PoidsData => { const d = (store.get(POIDS_KEY) as Partial<PoidsData>) || {}; return { obj: d.obj ?? null, pesees: d.pesees ?? [], atteint: d.atteint ?? null }; };
export function setPoids(d: PoidsData) { store.set(POIDS_KEY, d); for (const f of listeners) f(); }
/** Poids du moment : dernière pesée, sinon le profil. */
export const poidsActuel = (Aa: { p: { weight: number } }) => { const l = [...getPoids().pesees].sort((a, b) => a.date.localeCompare(b.date)).pop(); return l ? l.kg : Aa.p.weight || 70; };
/** « Autre idée » : nombre de changements demandés par jour et par repas (gardés 3 semaines). */
const SWAP_KEY = 'coach-nutri-swap';
type Swaps = Record<string, Partial<Record<Slot, number>>>;
export const getSwaps = (): Swaps => (store.get(SWAP_KEY) as Swaps) || {};
export function autreIdee(date: string, slot: Slot) {
  const s = getSwaps(); const lim = new Date(Date.now() - 21 * DAY).toISOString().slice(0, 10);
  for (const k of Object.keys(s)) if (k < lim) delete s[k];
  s[date] = { ...s[date], [slot]: (s[date]?.[slot] || 0) + 1 }; store.set(SWAP_KEY, s); for (const f of listeners) f();
}
/** Plan de repas des n prochains jours. Chaque semaine (du lundi au dimanche) est calculée en entier depuis son lundi :
 *  aucun plat n'y revient deux fois, et le menu d'un jour ne change pas d'un jour à l'autre. */
export function planDays(Aa: A, n = 7, p = nutriPrefs(), swaps: Swaps = getSwaps()): DayPlan[] {
  const when = String(getAnswers()['life.when'] || 'soir'); const kg = Aa.p.weight || 70; const t0 = Math.floor(Aa.today / DAY) * DAY;
  const dow = (new Date(t0).getUTCDay() + 6) % 7; const lundi = t0 - dow * DAY;
  const out: DayPlan[] = []; let prev = new Set<string>(); let sem: Semaine | null = null;
  // poids de forme : déficit de chaque jour, réparti sur la semaine selon la charge (rien les jours durs ni à l'affûtage)
  const obj = getPoids().obj; const kgNow = obj ? poidsActuel(Aa) : kg; const def = new Map<number, number>();
  if (obj) for (let w = lundi; w < t0 + n * DAY; w += 7 * DAY) {
    const jours = Array.from({ length: 7 }, (_, i) => { const t = w + i * DAY; const pw = Aa.plan?.W.find((x) => t >= x.t && t < x.t + 7 * DAY) as { phase?: string } | undefined; return { load: loadDuJour(sessionOn(Aa, t), sessionOn(Aa, t + DAY)), phase: pw?.phase ?? null }; });
    deficits(kgNow, obj.rythme, jours).forEach((x, i) => def.set(w + i * DAY, x));
  }
  for (let t = lundi; t < t0 + n * DAY; t += DAY) {
    const date = new Date(t).toISOString().slice(0, 10); const jd = (new Date(t).getUTCDay() + 6) % 7;
    if (!sem || jd === 0) sem = { key: date, day: 0, used: new Set(prev) };
    sem.day = jd;
    const d = dayPlan(date, sessionOn(Aa, t), obj ? kgNow : kg, p, { when, tomorrow: sessionOn(Aa, t + DAY), avoid: prev, semaine: sem, swap: swaps[date], deficit: def.get(t) || 0, perte: !!obj });
    prev = new Set(d.meals.map((m) => m.dish.id)); if (t >= t0) out.push(d);
  }
  return out;
}

let inst: ReturnType<typeof mount> | null = null;
function mountTab(Aa: A) {
  const el = document.getElementById('nutrition'); if (!el) return;
  if (inst) { unmount(inst); inst = null; }
  el.innerHTML = ''; inst = mount(NutritionTab, { target: el, props: { A: Aa } });
}
(HOOKS.render as Array<(A: unknown) => void>).push((Aa) => mountTab(Aa as A));
// sans analyse (mode débutant, pas encore de sorties) : repères d'une journée type, poids du profil
(HOOKS.tab as Array<(id: string) => void>).push((id) => {
  if (id !== 'nutrition' || inst) return;
  const pr = (store.get('coach-profile') || {}) as Record<string, string>;
  mountTab({ today: Date.now(), p: { weight: +pr.pWeight || 70 }, plan: null });
});
