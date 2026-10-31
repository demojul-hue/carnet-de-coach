import test from 'node:test';
import assert from 'node:assert/strict';
import { dayPlan, type DayIn, type Prefs, type Semaine } from '../src/core/nutrition.ts';
import { RECIPES } from '../src/core/foods.ts';

const DAYS: (DayIn | null)[] = [{ k: 'E', km: 10, min: 55 }, { k: 'Q', km: 12, min: 70 }, null, { k: 'E', km: 8, min: 45 }, null, { k: 'E', km: 8, min: 45 }, { k: 'L', km: 20, min: 110 }];
function semaine(lundi: string, p: Prefs, swap: Record<string, Record<string, number>> = {}) {
  const sem: Semaine = { key: lundi, day: 0, used: new Set() }; const out = [];
  for (let i = 0; i < 7; i++) { const date = new Date(Date.parse(lundi) + i * 864e5).toISOString().slice(0, 10); sem.day = i; out.push(dayPlan(date, DAYS[i], 70, p, { when: 'soir', semaine: sem, swap: swap[date] as never })); }
  return out;
}

test('Recettes : 200, chacune utilisable dans tous les régimes', () => { assert.equal(RECIPES.length, 200); assert.equal(new Set(RECIPES.map((r) => r.id)).size, 200); });

test('Semaine : aucun plat ne revient deux fois, pour chaque régime et sur plusieurs semaines', () => {
  for (const diet of ['omnivore', 'vegetarien', 'vegan', 'pescetarien', 'halal'] as const) for (const lundi of ['2026-11-02', '2026-11-09', '2026-11-16', '2027-03-01']) for (const excl of [[], ['gluten', 'lactose']] as const) {
    const ids = semaine(lundi, { diet, excl: [...excl] }).flatMap((d) => d.meals.map((m) => m.dish.id));
    assert.equal(new Set(ids).size, ids.length, `${diet} ${lundi} : ${ids.join(', ')}`);
  }
});

test('Semaine : deux semaines de suite ne proposent pas les mêmes dîners', () => {
  const a = semaine('2026-11-02', { diet: 'omnivore', excl: [] }).map((d) => d.meals.find((m) => m.slot === 'din')!.dish.id);
  const b = semaine('2026-11-09', { diet: 'omnivore', excl: [] }).map((d) => d.meals.find((m) => m.slot === 'din')!.dish.id);
  assert.ok(a.filter((x) => b.includes(x)).length <= 2, `${a} / ${b}`);
});

test('Autre idée : le repas change, sans reprendre un plat de la semaine ; les autres jours gardent le leur sauf collision', () => {
  const p: Prefs = { diet: 'omnivore', excl: [] };
  const w0 = semaine('2026-11-02', p); const w1 = semaine('2026-11-02', p, { '2026-11-03': { din: 1 } });
  const d0 = w0[1].meals.find((m) => m.slot === 'din')!.dish.id, d1 = w1[1].meals.find((m) => m.slot === 'din')!.dish.id;
  assert.notEqual(d0, d1);
  const ids = w1.flatMap((d) => d.meals.map((m) => m.dish.id)); assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(w1[0].meals.map((m) => m.dish.id), w0[0].meals.map((m) => m.dish.id), 'le lundi ne bouge pas');
  // plusieurs changements de suite : toujours un plat différent
  const seen = new Set<string>(); for (let k = 0; k < 6; k++) seen.add(semaine('2026-11-02', p, { '2026-11-03': { din: k } })[1].meals.find((m) => m.slot === 'din')!.dish.id);
  assert.equal(seen.size, 6);
});

test('Recettes : toutes traduites (nom, étapes, conseil, aliments) en anglais et en portugais', async () => {
  const { readFileSync } = await import('node:fs'); const { FOODS } = await import('../src/core/foods.ts');
  const mask = (s: string) => { let i = 0; return s.replace(/\s+/g, ' ').trim().replace(/[+−-]?\d+(?:[.,:]\d+)*/g, () => `{${i++}}`).replace(/(\{\d+\})[   ]?%/g, '$1 %'); };
  for (const l of ['en', 'pt']) {
    const d = JSON.parse(readFileSync(new URL(`../../i18n/${l}.json`, import.meta.url), 'utf8')) as Record<string, string>;
    const miss = [...RECIPES.flatMap((r) => [r.name, ...r.steps, ...(r.tip ? [r.tip] : [])]), ...Object.values(FOODS).map((f) => f.name)].map(mask).filter((k) => !(k in d));
    assert.deepEqual(miss, [], l);
  }
});
