import test from 'node:test';
import assert from 'node:assert/strict';
import { EVENTS, estimate, week, hoursPlan, swim, bike, run, isMulti, type Ath } from '../src/core/multisport.ts';

const a: Ath = { pc: { E: [330, 370], T: 270, I: 245, HM: 285, M: 300, K10: 265 }, vdot: 50, ftp: 250, css: 105 };
const runTime = (d: number) => (d / 1000) * 280;

test('Épreuves : toutes définies, triathlon avec les trois sports', () => {
  assert.ok(isMulti('tri-M') && !isMulti(10000) && !isMulti('x'));
  for (const [k, e] of Object.entries(EVENTS)) { assert.ok(e.hours[0] < e.hours[1], k); if (e.kind === 'tri') assert.ok(e.swim && e.bike && e.run, k); }
});

test('Estimation du temps : ordre de grandeur réaliste', () => {
  const m = estimate('tri-M', a, runTime); assert.ok(m.total > 2 * 3600 && m.total < 3 * 3600, `${m.total / 3600} h`);
  const im = estimate('tri-IM', a, runTime); assert.ok(im.total > 9 * 3600 && im.total < 14 * 3600, `${im.total / 3600} h`);
  assert.equal(estimate('velo-100', a, runTime).swim, 0);
});

test('Séances : allures, watts et CSS', () => {
  assert.match(swim('css', 45, a, 0.2).det, /× 100 m à 1:45\/100 m/);
  assert.match(swim('css', 45, { ...a, css: null }, 0.2).det, /7 sur 10/);
  assert.match(bike('ss', 75, a, 0.5).det, /220–233 W/);
  assert.match(bike('ss', 75, { ...a, ftp: null }, 0.5).det, /88–93 % de ta FTP/);
  assert.match(run('seuil', 50, a).det, /à 4:30\/km/);
  assert.match(run('brique', 20, a, 0.5, EVENTS['tri-M']).det, /4:33\/km/);
});

test('Semaine de triathlon : répartition des sports, 80/20, enchaînement en spécifique', () => {
  const w = week('tri-M', 'développement', 480, a, 0.3, false);
  const by = { swim: 0, bike: 0, run: 0 } as Record<string, number>; let hard = 0, tot = 0;
  for (const d of w) for (const p of d.parts) { by[p.sport] += p.min; tot += p.min; if (p.hard) hard += p.min; }
  assert.ok(Math.abs(by.bike / tot - 0.5) < 0.12 && Math.abs(by.swim / tot - 0.2) < 0.08 && Math.abs(by.run / tot - 0.3) < 0.1, JSON.stringify(by));
  assert.ok(hard / tot < 0.4, `part de séances dures ${hard / tot}`);
  assert.equal(w[0].k, 'X', 'lundi repos');
  const s = week('tri-M', 'spécifique', 540, a, 0.6, false);
  assert.ok(s.some((d) => d.sport === 'brick'), 'enchaînement vélo-course en spécifique');
  assert.ok(!w.some((d) => d.sport === 'brick'));
  const dl = week('tri-M', 'développement', 480, a, 0.3, true); assert.ok(dl.reduce((x, d) => x + d.min, 0) < w.reduce((x, d) => x + d.min, 0) * 0.8, 'semaine allégée');
  const ld = week('tri-IM', 'spécifique', 900, a, 0.8, false); assert.ok(Math.max(...ld.flatMap((d) => d.parts.filter((p) => p.sport === 'bike').map((p) => p.min))) <= 330);
});

test('Vélo seul, natation seule, semaine de course', () => {
  const v = week('velo-100', 'spécifique', 480, a, 0.6, false); assert.ok(v.every((d) => d.parts.every((p) => p.sport === 'bike')));
  assert.ok(v.some((d) => /allure de course/.test(d.title)));
  const c = week('velo-clm', 'développement', 360, a, 0.6, false); assert.ok(c.some((d) => /contre-la-montre|VO2max/.test(d.title)));
  const n = week('nat-5k', 'spécifique', 300, a, 0.5, false); assert.ok(n.some((d) => /eau libre/.test(d.title)) && n.every((d) => d.parts.every((p) => p.sport === 'swim')));
  const r = week('tri-M', 'course', 300, a, 1, false, 6, estimate('tri-M', a, runTime));
  assert.equal(r[6].k, 'R'); assert.match(r[6].det, /natation ≈ .*vélo ≈ .*course ≈/);
  const hp = hoursPlan('tri-70.3', 12, 5); assert.equal(hp[0], 480); assert.equal(Math.max(...hp), 720);
});

test('Multisport : toutes les phrases des séances ont une traduction EN et PT', async () => {
  const { readFileSync } = await import('node:fs');
  const mask = (s: string) => { let i = 0; return s.replace(/\s+/g, ' ').trim().replace(/[+−-]?\d+(?:[.,:]\d+)*/g, () => `{${i++}}`).replace(/(\{\d+\})[   ]?%/g, '$1 %'); };
  const all = new Set<string>();
  for (const ftp of [230, null]) for (const css of [105, null]) {
    const b: Ath = { ...a, ftp, css };
    for (const k of Object.keys(EVENTS)) { all.add(EVENTS[k].lbl); for (const ph of ['développement', 'spécifique', 'affûtage', 'course', 'récup'] as const) for (const p of [0, 0.5, 1]) for (const m of [240, 600]) {
      for (const d of week(k, ph, m, b, p, false, 6, estimate(k, b, runTime))) { all.add(d.title); if (d.parts.length > 1) for (const x of d.parts) { all.add(x.title); all.add(x.det); } else if (d.det) all.add(d.det); }
    } }
  }
  for (const l of ['en', 'pt']) { const d = JSON.parse(readFileSync(new URL(`../../i18n/${l}.json`, import.meta.url), 'utf8')); for (const t of all) assert.ok(mask(t) in d, `${l} : « ${mask(t)} » sans traduction`); }
});
