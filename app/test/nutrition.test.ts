import test from 'node:test';
import assert from 'node:assert/strict';
import { adapt, dishes, dayPlan, loadOf, needs, shoppingList, sweatRate, raceWeek, during, type Prefs } from '../src/core/nutrition.ts';
import { RECIPES, FOODS } from '../src/core/foods.ts';

const omni: Prefs = { diet: 'omnivore', excl: [] };
const vegan: Prefs = { diet: 'vegan', excl: [] };
const R = (id: string) => RECIPES.find((r) => r.id === id)!;

test('Aliments et recettes : données cohérentes', () => {
  for (const r of RECIPES) for (const [id] of r.items) assert.ok(FOODS[id], `${r.id} : aliment inconnu ${id}`);
  for (const [id, f] of Object.entries(FOODS)) { for (const s of f.sub || []) assert.ok(FOODS[s], `${id} → ${s}`); assert.ok(f.C + f.P + f.F <= 101, id); }
  assert.equal(new Set(RECIPES.map((r) => r.id)).size, RECIPES.length);
  assert.ok(RECIPES.length >= 35);
});

test('Recettes adaptées : remplacements selon le régime, macros recalculées', () => {
  const p = adapt(R('porridge-banane'), omni)!; assert.equal(p.swapped, 0); assert.ok(p.C > 80 && p.C < 100, String(p.C));
  const v = adapt(R('porridge-banane'), vegan)!;
  assert.ok(v.lines.some((l) => l.id === 'soja-boisson' && l.was === 'Lait demi-écrémé'));
  assert.ok(v.lines.some((l) => l.id === 'sirop-erable'), 'pas de miel pour un végétalien');
  const sg = adapt(R('bolognaise'), { diet: 'vegetarien', excl: ['gluten'] })!;
  assert.deepEqual(sg.lines.map((l) => l.id).slice(0, 2), ['pates-sg', 'hache-vegetal']);
  const ss = adapt(R('bolognaise'), { diet: 'vegetarien', excl: ['soja'] })!; assert.equal(ss.lines[1].id, 'lentilles');
  const halal = adapt(R('galettes-sarrasin'), { diet: 'halal', excl: [] })!; assert.equal(halal.lines[2].id, 'dinde-tranches');
  assert.ok(dishes(vegan).every((d) => d.lines.every((l) => !(FOODS[l.id].flags || []).some((f) => ['viande', 'poisson', 'oeuf', 'lait', 'miel'].includes(f)))));
  assert.ok(dishes({ diet: 'vegan', excl: ['soja', 'gluten', 'arachide', 'noix'] }).length >= 25, 'il reste assez de recettes même très restreint');
});

test('Charge du jour et besoins (Thomas 2016)', () => {
  assert.equal(loadOf(null), 'repos'); assert.equal(loadOf({ k: 'E', km: 8, min: 45 }), 'léger');
  assert.equal(loadOf({ k: 'Q', km: 10, min: 55 }), 'modéré'); assert.equal(loadOf({ k: 'L', km: 25, min: 140 }), 'élevé');
  const n = needs('élevé', 70); assert.equal(n.carbs, 560); assert.equal(n.prot, 126);
  assert.ok(needs('repos', 70).carbs < needs('modéré', 70).carbs);
  assert.equal(needs('modéré', 70, { strength: true }).pPerKg, 1.8);
});

test('Plan du jour : repas autour de la séance, portions proches de la cible, varié d’un jour à l’autre', () => {
  const L = { k: 'L', km: 25, min: 140 };
  const d = dayPlan('2026-11-01', L, 70, omni, { when: 'matin' });
  assert.equal(d.meals[0].slot, 'avant');
  const C = d.meals.reduce((s, m) => s + m.C, 0); assert.ok(C > d.needs.carbs * 0.7 && C < d.needs.carbs * 1.3, `${C} vs ${d.needs.carbs}`);
  assert.ok(d.during && d.during.gPerH >= 45 && d.during.gels >= 3);
  assert.equal(new Set(d.meals.map((m) => m.dish.id)).size, d.meals.length, 'pas deux fois le même plat');
  const e = dayPlan('2026-11-02', L, 70, omni, { when: 'matin' });
  assert.notDeepEqual(d.meals.map((m) => m.dish.id), e.meals.map((m) => m.dish.id), 'menus différents un autre jour');
  const soir = dayPlan('2026-11-03', { k: 'Q', km: 12, min: 70 }, 70, omni, { when: 'soir' });
  assert.deepEqual(soir.meals.map((m) => m.slot), ['pdj', 'dej', 'avant', 'recup', 'din']);
  const rest = dayPlan('2026-11-04', null, 70, vegan); assert.deepEqual(rest.meals.map((m) => m.slot), ['pdj', 'dej', 'coll', 'din']); assert.equal(rest.during, null);
  const veille = dayPlan('2026-11-05', { k: 'E', km: 5, min: 30 }, 70, omni, { tomorrow: { k: 'R', km: 42.2, min: 210 } });
  assert.equal(veille.needs.load, 'recharge'); assert.ok(veille.meals.find((m) => m.slot === 'din')!.dish.roles.includes('veille'));
  assert.ok(dayPlan('2026-11-06', null, 70, { ...omni, quick: true }).meals.every((m) => m.dish.min <= 20));
});

test('Liste de courses, hydratation, semaine de course', () => {
  const days = ['2026-11-01', '2026-11-02', '2026-11-03'].map((x) => dayPlan(x, { k: 'E', km: 10, min: 60 }, 70, omni));
  const list = shoppingList(days, 2); assert.ok(list.length > 8); assert.ok(list.every((x) => x.g > 0 && x.id !== 'eau'));
  assert.equal(sweatRate(70, 69.2, 300, 60), 1.1); assert.equal(sweatRate(70, 69, 0, 0), null);
  const rw = raceWeek(210, 70); assert.equal(rw.days[0].offset, -2); assert.equal(rw.morning.carbs, 140); assert.ok(rw.during!.gPerH >= 60);
  assert.equal(raceWeek(25, 70).during, null); assert.equal(during(60, false), null);
});

test('« Autre idée » ne change que le repas demandé, sans doublon dans la journée', () => {
  for (const date of ['2026-11-08', '2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12']) for (const pref of [omni, vegan]) for (let k = 1; k <= 6; k++) {
    const semaine = () => ({ key: '2026-W46', day: Number(date.slice(-2)) % 7, used: new Set<string>() });
    const base = dayPlan(date, { k: 'E', km: 8, min: 45 }, 70, pref, { semaine: semaine() }).meals.map((m) => m.dish.id);
    const autre = dayPlan(date, { k: 'E', km: 8, min: 45 }, 70, pref, { semaine: semaine(), swap: { pdj: k } }).meals.map((m) => m.dish.id);
    assert.deepEqual(autre.slice(1), base.slice(1), `${date} k=${k} : les autres repas bougent`);
    assert.equal(new Set(autre).size, autre.length, `${date} k=${k} : doublon ${autre}`);
  }
});
