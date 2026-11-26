import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { vo2, pyramide, vitesse, seuil, allure5, allure10, allure800, allure1500, allure3000, sprint, tours, type PisteCtx } from '../src/core/piste.ts';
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
    for (const red of [1, 0.6]) for (const s of [vo2(ctx({ prog, k, red })), pyramide(ctx({ prog, k, red })), vitesse(ctx({ prog, k, red })), seuil(ctx({ prog, k, red }), m), allure5(ctx({ prog, k, red })), allure10(ctx({ prog, k, red })), allure800(ctx({ prog, k, red, goalPace: 160 })), allure1500(ctx({ prog, k, red, goalPace: 200 })), allure3000(ctx({ prog, k, red, goalPace: 215 })), sprint(ctx({ prog, k, red }))]) { all.add(s.title); all.add(s.det); }
  }
  for (const l of ['en', 'pt']) { const d = dict(l); for (const t of all) { const key = mask(t); assert.ok(key in d, `${l} : « ${key} » sans traduction`); } }
});

test('Demi-fond : séances à l’allure de 800, 1500 et 3000 m, plus vite que la VO2max', () => {
  const a8 = allure800(ctx({ prog: 0.2, goalPace: 160 })); assert.match(a8.det, /2 séries de 3 × 200 m à 2:5\d\/km/);
  const l8 = allure800(ctx({ prog: 0.8, goalPace: 160 })); assert.equal(l8.title, 'Tolérance lactique sur piste'); assert.match(l8.det, /3 × 300 m/);
  const a15 = allure1500(ctx({ prog: 0.2, goalPace: 200 })); assert.match(a15.det, /5 × 400 m à 3:20\/km/);
  assert.match(allure1500(ctx({ prog: 0.9, goalPace: 200 })).det, /600-400-300 m/);
  const a3 = allure3000(ctx({ prog: 0.7, goalPace: 215 })); assert.match(a3.det, /4 × 1000 m à 3:35\/km/);
  // le temps visé trop ambitieux est ramené à ce que le niveau permet
  assert.match(allure3000(ctx({ prog: 0.7, goalPace: 150 })).det, /à 3:24\/km/);
  for (const s of [a8, a15, a3]) { const r = repSpec({ k: 'Q', title: s.title, det: s.det, km: s.km, z: s.z }); assert.ok(r && r.pace > 0, s.det); }
  assert.match(sprint(ctx()).det, /8 × 150 m/);
});

import { sansPiste } from '../src/core/piste.ts';
test('sans piste : longues répétitions au GPS, courtes au temps, récupérations en minutes', () => {
  const c = { wu: 4, pc: { T: 255, I: 230, R: 215 }, Wk: 50, prog: 0.5, red: 1, goalPace: 240, k: 1 };
  const v = sansPiste(vo2(c));
  assert.equal(v.title, 'VO2max sur route'); assert.equal(v.route, true); assert.equal((v as { piste?: boolean }).piste, undefined);
  assert.match(v.det, /\d+ × 1000 m à 3:50\/km \(au GPS, sur un tronçon plat\), récup\. 2 min de trot/);
  assert.doesNotMatch(v.det, /\btours?\b|au tour/);
  const r = sansPiste(vitesse({ ...c, k: 1 }));
  assert.match(r.det, /\d+ × 86 s à 3:35\/km \(≈ 400 m, au temps\), récup\. 2 min de trot/);
  const r2 = sansPiste(vitesse({ ...c, k: 2 }));
  assert.match(r2.det, /× 43 s à 3:35\/km \(≈ 200 m, au temps\), récup\. 1 min 30 de marche/);
  const sp = sansPiste(sprint(c)); assert.match(sp.det, /8 × 21 s très vite/);
  assert.equal(sansPiste(vo2(c)).km, vo2(c).km, 'même volume');
});
