import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { vo2, pyramide, vitesse, seuil, allure5, allure10, tours, type PisteCtx } from '../src/core/piste.ts';
import { repSpec, scalePaces } from '../src/core/adapt.ts';

const pc = { T: 255, I: 230, R: 210 }; // s/km : seuil 4:15, VO2max 3:50, vitesse 3:30
const ctx = (o: Partial<PisteCtx> = {}): PisteCtx => ({ wu: 3, pc, Wk: 70, prog: 0.5, red: 1, goalPace: 240, k: 0, ...o });
const mask = (s: string) => { let i = 0; return s.replace(/\d+(?:[.,:]\d+)*/g, () => `{${i++}}`); };

test('Piste : les tours de 400 m', () => {
  assert.equal(tours(400), '1 tour'); assert.equal(tours(800), '2 tours'); assert.equal(tours(1000), '2,5 tours'); assert.equal(tours(2000), '5 tours');
});

test('Piste : la séance VO2max est exprimée en mètres, en tours et en temps au tour', () => {
  const s = vo2(ctx());
  assert.equal(s.title, 'VO2max sur piste'); assert.equal(s.piste, true); assert.equal(s.k, 'Q');
  assert.match(s.det, /^3 km d’éch\.\/retour au calme, \d+ × 1000 m à 3:50\/km \(2,5 tours, 1:32 au tour\), récup\. 400 m de trot$/);
  assert.ok(s.km > 3 && Number.isFinite(s.km));
});

test('Piste : la distance des répétitions grandit avec la préparation (800, 1000, 1200 m)', () => {
  assert.match(vo2(ctx({ prog: 0.1 })).det, / × 800 m à /); assert.match(vo2(ctx({ prog: 0.5 })).det, / × 1000 m à /); assert.match(vo2(ctx({ prog: 0.9 })).det, / × 1200 m à /);
});

test('Piste : la semaine allégée réduit les répétitions, jamais sous 3', () => {
  const n = (s: { det: string }) => +/(\d+) ×/.exec(s.det)![1];
  assert.ok(n(vo2(ctx({ red: 0.6 }))) <= n(vo2(ctx({ red: 1 })))); assert.ok(n(vo2(ctx({ red: 0.6, Wk: 20 }))) >= 3);
});

test('Piste : vitesse en 200 m les semaines paires, en 400 m les semaines impaires', () => {
  assert.match(vitesse(ctx({ k: 0 })).det, / × 200 m à 3:30\/km \(0:42 la répétition\), récup\. 200 m de marche$/);
  assert.match(vitesse(ctx({ k: 1 })).det, / × 400 m à 3:30\/km \(1 tour, 1:24 au tour\), récup\. 400 m de trot$/);
  assert.equal(vitesse(ctx()).title, 'Vitesse sur piste');
});

test('Piste : seuil en 1000 m (2,5 tours) ou 2000 m (5 tours) selon la durée visée', () => {
  assert.match(seuil(ctx(), 5).det, / × 1000 m à 4:15\/km \(2,5 tours, 1:42 au tour\), récup\. 1 min de trot$/);
  assert.match(seuil(ctx({ prog: 1 }), 8).det, / × 2000 m à 4:15\/km \(5 tours, 1:42 au tour\)/);
  assert.equal(seuil(ctx(), 5).title, 'Seuil sur piste');
});

test('Piste : allure 5 km en 1000 m, allure 10 km en 2000 m, à l’allure de course (jamais plus lente que prévu)', () => {
  assert.match(allure5(ctx()).det, / × 1000 m à 4:00\/km \(2,5 tours, 1:36 au tour\), récup\. 2 min de trot$/);
  assert.match(allure10(ctx({ goalPace: 250 })).det, / × 2000 m à 4:10\/km \(5 tours, 1:40 au tour\), récup\. 90 s de trot$/);
  assert.equal(allure5(ctx()).title, 'Allure 5 km sur piste'); assert.equal(allure10(ctx()).title, 'Allure 10 km sur piste');
});

test('Piste : la pyramide reste lisible', () => {
  const s = pyramide(ctx());
  assert.equal(s.title, 'Pyramide VO2max sur piste'); assert.match(s.det, /pyramide 400-800-1200-800-400 m à 3:50\/km \(1:32 au tour\)/);
});

test('Piste : l’adaptation du plan lit toujours ces séances (répétitions, allures, temps au tour)', () => {
  const s = vo2(ctx());
  const r = repSpec({ ...s, det: s.det })!; assert.equal(r.pace, 230); assert.equal(Math.round(r.sec), 230);
  const plus = scalePaces(s.det, 0.99); assert.match(plus, /3:48\/km/); assert.match(plus, /1:31 au tour/);
  const v = vitesse(ctx({ k: 0 })); assert.match(scalePaces(v.det, 1.015), /3:33\/km \(0:43 la répétition\)/);
});

test('Piste : aucune valeur absurde sur toute la grille de préparations', () => {
  for (const prog of [0, 0.3, 0.6, 1]) for (const red of [0.6, 1]) for (const Wk of [15, 40, 80, 120]) for (const k of [0, 1, 2, 3]) {
    for (const s of [vo2(ctx({ prog, red, Wk, k })), pyramide(ctx({ prog, red, Wk, k })), vitesse(ctx({ prog, red, Wk, k })), seuil(ctx({ prog, red, Wk, k }), 6), allure5(ctx({ prog, red, Wk, k })), allure10(ctx({ prog, red, Wk, k }))]) {
      assert.ok(Number.isFinite(s.km) && s.km > 0 && s.km < 40, `${s.title} km=${s.km}`); assert.doesNotMatch(s.det, /NaN|undefined|Infinity/);
    }
  }
});

test('Piste : toutes les phrases ont une traduction EN et PT', () => {
  const dict = (l: string) => JSON.parse(readFileSync(new URL(`../../i18n/${l}.json`, import.meta.url), 'utf8')) as Record<string, string>;
  const all = new Set<string>();
  for (const prog of [0.1, 0.5, 0.9]) for (const k of [0, 1, 2]) for (const m of [5, 8]) {
    for (const s of [vo2(ctx({ prog, k })), pyramide(ctx({ prog, k })), vitesse(ctx({ prog, k })), seuil(ctx({ prog, k }), m), allure5(ctx({ prog, k })), allure10(ctx({ prog, k }))]) { all.add(s.title); all.add(s.det); }
  }
  for (const l of ['en', 'pt']) { const d = dict(l); for (const t of all) { const key = mask(t); assert.ok(key in d, `${l} : « ${key} » sans traduction`); } }
});
