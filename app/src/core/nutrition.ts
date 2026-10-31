// Nutrition du coureur : besoins du jour selon l'entraînement, plan de repas, recettes adaptées au régime,
// ravitaillement, hydratation, semaine de course. Module pur, testé dans app/test/nutrition.test.ts.
//
// Repères (position commune ACSM / Academy of Nutrition and Dietetics / Dietitians of Canada, Thomas 2016 ; Burke 2011) :
//   glucides par jour selon la charge : léger 3–5 g/kg, modéré (≈ 1 h/j) 5–7 g/kg, élevé (1–3 h/j) 6–10 g/kg ;
//   recharge avant une épreuve de plus de 90 min : 10–12 g/kg sur 36–48 h ;
//   protéines 1,2–2,0 g/kg par jour, ≈ 0,3 g/kg par prise toutes les 3–4 h (Jäger 2017, ISSN) ;
//   avant l'effort 1–4 g/kg 1 à 4 h avant ; pendant : 30–60 g/h au-delà d'1 h, jusqu'à 90 g/h au-delà de 2 h 30
//   avec glucose + fructose (Jeukendrup 2014) ; après : ≈ 1 g/kg de glucides et 0,3 g/kg de protéines si la séance
//   suivante est proche ; boire pour limiter la perte de poids à 2 % (Sawka 2007) ; caféine 3 mg/kg (Guest 2021).
// Pas de compteur de calories ni d'objectif de perte de poids : le risque de déficit énergétique (REDs) est réel chez
// les coureurs, et ces repères suffisent à bien manger pour s'entraîner.
import { FOODS, RECIPES, type Flag, type Recipe, type Role } from './foods.ts';

export type Diet = 'omnivore' | 'flexitarien' | 'pescetarien' | 'vegetarien' | 'vegan' | 'halal';
export const DIETS: [Diet, string][] = [['omnivore', 'Omnivore'], ['flexitarien', 'Flexitarien'], ['pescetarien', 'Pescétarien'], ['vegetarien', 'Végétarien'], ['vegan', 'Végétalien'], ['halal', 'Halal (sans porc)']];
export const EXCLUSIONS: [Flag, string][] = [['gluten', 'Sans gluten'], ['lactose', 'Sans lactose'], ['lait', 'Allergie aux protéines de lait'], ['oeuf', 'Sans œuf'], ['arachide', 'Sans arachide'], ['noix', 'Sans fruits à coque'], ['soja', 'Sans soja'], ['poisson', 'Sans poisson']];
const DIET_FLAGS: Record<Diet, Flag[]> = { omnivore: [], flexitarien: [], halal: ['porc'], pescetarien: ['viande', 'porc'], vegetarien: ['viande', 'porc', 'poisson'], vegan: ['viande', 'porc', 'poisson', 'oeuf', 'lait', 'lactose', 'miel'] };
export interface Prefs { diet: Diet; excl: Flag[]; quick?: boolean; persons?: number; sweat?: number | null; caffeine?: boolean }
export const forbidden = (p: Prefs) => new Set<Flag>([...DIET_FLAGS[p.diet], ...p.excl, ...(p.excl.includes('lait') ? ['lactose' as Flag] : [])]);

/* ------------------------------------------------------------------ recettes adaptées */
export interface Line { id: string; name: string; g: number; ml?: boolean; piece?: [number, string]; was?: string }
export interface Dish { id: string; name: string; roles: Role[]; min: number; lines: Line[]; C: number; P: number; F: number; steps: string[]; tip?: string; swapped: number }
/** Remplace chaque aliment interdit par son premier remplaçant permis ; null si un aliment n'a aucun remplaçant. */
export function adapt(r: Recipe, p: Prefs): Dish | null {
  const no = forbidden(p); const lines: Line[] = []; let C = 0, P = 0, F = 0, swapped = 0;
  const ok = (id: string) => !(FOODS[id].flags || []).some((f) => no.has(f));
  for (const [id0, g] of r.items) {
    let id = id0;
    if (!ok(id)) { const seen = new Set<string>(); const q = [...(FOODS[id].sub || [])]; let found = ''; while (q.length) { const x = q.shift()!; if (seen.has(x)) continue; seen.add(x); if (ok(x)) { found = x; break; } q.push(...(FOODS[x].sub || [])); } if (!found) return null; id = found; swapped++; }
    const f = FOODS[id]; C += (f.C * g) / 100; P += (f.P * g) / 100; F += (f.F * g) / 100;
    lines.push({ id, name: f.name, g, ml: f.ml, piece: f.piece, was: id !== id0 ? FOODS[id0].name : undefined });
  }
  return { id: r.id, name: r.name, roles: r.roles, min: r.min, lines, C: Math.round(C), P: Math.round(P), F: Math.round(F), steps: r.steps, tip: r.tip, swapped };
}
export const dishes = (p: Prefs) => RECIPES.map((r) => adapt(r, p)).filter((d): d is Dish => !!d);

/* ------------------------------------------------------------------ besoins du jour */
export type Load = 'repos' | 'léger' | 'modéré' | 'élevé' | 'recharge' | 'course';
export interface DayIn { k: string; km: number; min: number; title?: string; strength?: boolean; dbl?: number }
/** Charge du jour à partir de la séance prévue (durée estimée en minutes). */
export function loadOf(d: DayIn | null): Load {
  if (!d || d.k === 'X' || (!d.km && !d.min)) return 'repos';
  if (d.k === 'R') return 'course';
  const m = d.min + (d.dbl ? d.dbl * 6 : 0);
  if (d.k === 'L' && m >= 90) return 'élevé';
  if (d.k === 'Q' && m >= 75) return 'élevé';
  if (m >= 60 || d.k === 'Q' || d.k === 'L') return 'modéré';
  return 'léger';
}
const CARB: Record<Load, number> = { repos: 3.5, léger: 4.5, modéré: 6, élevé: 8, recharge: 10, course: 7 };
const PROT: Record<Load, number> = { repos: 1.5, léger: 1.5, modéré: 1.6, élevé: 1.8, recharge: 1.4, course: 1.5 };
export interface Needs { load: Load; carbs: number; prot: number; cPerKg: number; pPerKg: number; fluid: number }
export function needs(load: Load, kg: number, opts: { strength?: boolean; sessionMin?: number; sweat?: number | null } = {}): Needs {
  const cPerKg = CARB[load], pPerKg = PROT[load] + (opts.strength ? 0.2 : 0);
  // eau : ≈ 35 ml/kg par jour hors effort, plus ce que la séance fait perdre (taux de transpiration, sinon 0,6 L/h)
  const fluid = Math.round((kg * 35 + ((opts.sessionMin || 0) / 60) * (opts.sweat || 0.6) * 1000 * 0.8) / 100) * 100;
  return { load, carbs: Math.round(cPerKg * kg), prot: Math.round(pPerKg * kg), cPerKg, pPerKg, fluid };
}

/* ------------------------------------------------------------------ plan de repas d'une journée */
export type Slot = 'pdj' | 'avant' | 'recup' | 'dej' | 'coll' | 'din';
export const SLOT_LBL: Record<Slot, string> = { pdj: 'Petit-déjeuner', avant: 'Avant la séance', recup: 'Après la séance', dej: 'Déjeuner', coll: 'Collation', din: 'Dîner' };
const SLOT_ROLE: Record<Slot, Role> = { pdj: 'pdj', avant: 'avant', recup: 'recup', dej: 'repas', coll: 'collation', din: 'repas' };
export interface Meal { slot: Slot; dish: Dish; factor: number; C: number; P: number }
export interface DayPlan { date: string; needs: Needs; meals: Meal[]; during: During | null; notes: string[] }
export interface During { min: number; gPerH: number; total: number; fluidPerH: number; gels: number }
/** Ravitaillement pendant une séance longue ou une course. */
export function during(min: number, race: boolean, sweat?: number | null): During | null {
  if (min < 70) return null;
  const gPerH = min >= 150 ? (race ? 80 : 60) : min >= 90 ? (race ? 60 : 45) : 30;
  const h = min / 60; const total = Math.round(gPerH * Math.max(0, h - 0.33));
  const fluidPerH = Math.round(Math.min(0.8, Math.max(0.4, (sweat || 0.7) * 0.7)) * 1000 / 50) * 50;
  return { min, gPerH, total, fluidPerH, gels: Math.ceil(total / 25) };
}
let hashSeed = 0;
const hash = (s: string) => { let h = 2166136261 ^ hashSeed; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const r25 = (x: number) => Math.round(x * 4) / 4;

export function dayPlan(date: string, d: DayIn | null, kg: number, p: Prefs, opts: { when?: string; tomorrow?: DayIn | null; seed?: number; avoid?: Set<string> } = {}): DayPlan {
  hashSeed = opts.seed || 0;
  let load = loadOf(d);
  // recharge en glucides : la veille d'une course longue (et l'avant-veille d'un marathon)
  const tmr = opts.tomorrow;
  if (load !== 'course' && tmr && tmr.k === 'R' && tmr.min >= 75) load = 'recharge';
  const hasSession = !!d && d.k !== 'X' && d.km > 0;
  const N = needs(load, kg, { strength: d?.strength, sessionMin: hasSession ? d!.min : 0, sweat: p.sweat });
  const slots: Slot[] = ['pdj', 'dej', 'coll', 'din'];
  const hard = load === 'élevé' || load === 'course' || d?.k === 'Q';
  if (hasSession && (hard || d!.min >= 60)) {
    // le matin : collation avant, le petit-déjeuner sert de récupération ; à midi : collation en fin de matinée,
    // le déjeuner récupère ; le soir : la collation devient « avant », et une récupération si la séance est dure
    const when = opts.when || 'soir';
    if (when === 'matin') slots.unshift('avant');
    else if (when === 'midi') slots.splice(1, 0, 'avant');
    else { slots.splice(slots.indexOf('coll'), 1, 'avant'); if (hard) slots.splice(slots.indexOf('din'), 0, 'recup'); }
  }
  // répartition des glucides et des protéines entre les repas
  const W: Record<Slot, number> = { pdj: 0.24, dej: 0.3, coll: 0.1, din: 0.28, avant: 0.07, recup: 0.12 };
  const PW: Record<Slot, number> = { pdj: 0.22, dej: 0.28, coll: 0.1, din: 0.28, avant: 0.02, recup: 0.2 };
  const sw = slots.reduce((s, x) => s + W[x], 0), pw = slots.reduce((s, x) => s + PW[x], 0);
  const all = dishes(p).filter((x) => !p.quick || x.min <= 20);
  const used = new Set<string>(opts.avoid || []);
  const meals: Meal[] = [];
  for (const slot of slots) {
    const role: Role = load === 'recharge' && slot === 'din' ? 'veille' : SLOT_ROLE[slot];
    let cand = all.filter((x) => x.roles.includes(role) && !used.has(x.id));
    if (!cand.length) cand = all.filter((x) => x.roles.includes(role));
    if (!cand.length) continue;
    // les plats riches en glucides passent devant les jours chargés
    cand.sort((a, b) => a.id.localeCompare(b.id));
    const pick = cand[hash(date + slot) % cand.length];
    used.add(pick.id);
    const tC = (N.carbs * W[slot]) / sw, tP = (N.prot * PW[slot]) / pw;
    let f0 = pick.C >= 10 ? tC / pick.C : tP / Math.max(1, pick.P);
    // un plat très protéiné agrandi pour les glucides dépasserait de loin la part de protéines du repas : on modère
    if (pick.P * f0 > tP * 1.6) f0 = (f0 + (tP * 1.3) / Math.max(1, pick.P)) / 2;
    const f = Math.min(2.5, Math.max(0.5, r25(f0)));
    meals.push({ slot, dish: pick, factor: f, C: Math.round(pick.C * f), P: Math.round(pick.P * f) });
  }
  const notes: string[] = [];
  if (load === 'recharge') notes.push('Veille de course : beaucoup de glucides, peu de fibres et de graisses, plats déjà connus.');
  if (load === 'course') notes.push('Jour de course : petit-déjeuner riche en glucides 3 h avant le départ, déjà testé à l’entraînement.');
  if (hard && load !== 'course') notes.push('Séance exigeante : mange dans l’heure qui suit, surtout si tu t’entraînes à nouveau dans les 24 h.');
  if (p.caffeine && (load === 'course' || d?.k === 'Q')) notes.push(`Caféine : environ ${Math.round(kg * 3)} mg (3 mg/kg) 60 min avant, seulement si tu y es habitué.`);
  const dur = hasSession ? during(d!.min, d!.k === 'R', p.sweat) : null;
  return { date, needs: N, meals, during: dur, notes };
}

/* ------------------------------------------------------------------ semaine, courses */
export interface Shop { id: string; name: string; g: number; ml?: boolean; piece?: [number, string] }
export function shoppingList(days: DayPlan[], persons = 1): Shop[] {
  const m = new Map<string, Shop>();
  for (const d of days) for (const meal of d.meals) for (const l of meal.dish.lines) {
    if (l.id === 'eau' || l.id === 'sel') continue;
    const g = l.g * meal.factor * persons; const cur = m.get(l.id);
    if (cur) cur.g += g; else m.set(l.id, { id: l.id, name: l.name, g, ml: l.ml, piece: l.piece });
  }
  return [...m.values()].map((x) => ({ ...x, g: x.g >= 1000 ? Math.round(x.g / 50) * 50 : Math.round(x.g / 10) * 10 })).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

/* ------------------------------------------------------------------ hydratation */
/** Taux de transpiration (L/h) : perte de poids + boisson bue, rapportées à la durée. */
export function sweatRate(kgBefore: number, kgAfter: number, drankMl: number, minutes: number) {
  if (!(minutes > 10) || !(kgBefore > 0) || !(kgAfter > 0)) return null;
  const r = (kgBefore - kgAfter + drankMl / 1000) / (minutes / 60);
  return r > 0.1 && r < 3.5 ? Math.round(r * 100) / 100 : null;
}

/* ------------------------------------------------------------------ semaine de course */
export interface RaceWeek { days: { offset: number; cPerKg: number; label: string; tips: string[] }[]; morning: { hBefore: number; carbs: number }; during: During | null }
export function raceWeek(raceMin: number, kg: number, sweat?: number | null): RaceWeek {
  const days: RaceWeek['days'] = [];
  if (raceMin >= 150) days.push({ offset: -2, cPerKg: 10, label: 'Recharge en glucides, jour 1', tips: ['10 à 12 g de glucides par kg : pâtes, riz, pain blanc, jus de fruits, biscuits secs.', 'Réduis les fibres, les légumes crus et les graisses.'] });
  if (raceMin >= 75) days.push({ offset: -1, cPerKg: raceMin >= 150 ? 10 : 8, label: 'Veille de course', tips: ['Plats simples et déjà testés, repas du soir pas trop tard.', 'Bois régulièrement : des urines claires sont un bon repère.'] });
  else days.push({ offset: -1, cPerKg: 6, label: 'Veille de course', tips: ['Repas habituel, un peu plus de féculents.'] });
  return { days, morning: { hBefore: 3, carbs: Math.round(kg * (raceMin >= 75 ? 2 : 1)) }, during: during(raceMin, true, sweat) };
}
