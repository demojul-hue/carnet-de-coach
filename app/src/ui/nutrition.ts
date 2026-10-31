// Rubrique Nutrition : réglages (régime, exclusions), plan des jours à venir tiré du plan d'entraînement.
import { mount, unmount } from 'svelte';
import NutritionTab from './nutrition/NutritionTab.svelte';
import { DAY, HOOKS, store } from '../core/util';
import { dayPlan, type DayIn, type DayPlan, type Diet, type Prefs } from '../core/nutrition.ts';
import { getAnswers } from './bilan';

export const NKEY = 'coach-nutri';
const DIET_FROM_BILAN: Record<string, Diet> = { omni: 'omnivore', flexi: 'flexitarien', vege: 'vegetarien', vegan: 'vegan' };
export function nutriPrefs(): Prefs {
  const s = store.get(NKEY) as Prefs | null; if (s && s.diet) return { persons: 1, ...s, excl: s.excl || [] };
  const a = getAnswers(); const supp = Array.isArray(a['en.supp']) ? (a['en.supp'] as string[]) : [];
  return { diet: DIET_FROM_BILAN[String(a['en.diet'] || '')] || 'omnivore', excl: [], persons: 1, quick: false, sweat: null, caffeine: supp.includes('cafeine') };
}
export function setNutriPrefs(p: Prefs) { store.set(NKEY, p); for (const f of listeners) f(); }
const listeners: Array<() => void> = []; export const onNutri = (f: () => void) => listeners.push(f);

type PlanDay = { k: string; km: number; min?: number; sport?: string; strength?: boolean; dbl?: number; title?: string };
type A = { today: number; p: { weight: number }; plan?: { W: { t: number; days: PlanDay[]; pc: { E: [number, number]; T: number } }[]; mains?: { t: number; goalT: number; dist: number; name?: string }[] } | null };
/** Séance prévue un jour donné, avec sa durée estimée. */
export function sessionOn(Aa: A, t: number): DayIn | null {
  const P = Aa.plan; if (!P) return null; const w = P.W.find((x) => t >= x.t && t < x.t + 7 * DAY); if (!w) return null;
  const d = w.days[Math.round((t - w.t) / DAY)]; if (!d) return null;
  const e = (w.pc.E[0] + w.pc.E[1]) / 2; const pace = d.k === 'Q' ? (e + w.pc.T) / 2 : d.k === 'R' ? w.pc.T : e;
  return { k: d.k, km: d.km, min: d.sport && d.sport !== 'run' && d.min ? d.min : Math.round((d.km * pace) / 60), title: d.title, strength: d.strength, dbl: d.dbl };
}
export function planDays(Aa: A, n = 7, p = nutriPrefs()): DayPlan[] {
  const when = String(getAnswers()['life.when'] || 'soir'); const kg = Aa.p.weight || 70; const t0 = Math.floor(Aa.today / DAY) * DAY;
  const out: DayPlan[] = []; let prev = new Set<string>();
  for (let i = 0; i < n; i++) {
    const t = t0 + i * DAY; const date = new Date(t).toISOString().slice(0, 10);
    const d = dayPlan(date, sessionOn(Aa, t), kg, p, { when, tomorrow: sessionOn(Aa, t + DAY), avoid: prev });
    prev = new Set(d.meals.map((m) => m.dish.id)); out.push(d);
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
