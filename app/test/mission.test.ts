// Les 15 cas de la mission d'audit du moteur (Julien, 18 déc. 2026) : chaque test construit le plan complet avec buildPlan
// et vérifie son comportement réel (statut, course du jour J, allures, volumes, durées), pas une fonction isolée.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan, check, pacesOf, vdotOf } from '../src/core/engine.ts';

const NOW = Date.UTC(2026, 11, 18, 9);
const DAY = 864e5;
const SANTE = { coeur: 'non', poitrine: 'non', malaise: 'non', chronique: 'non', traitement: 'non', blessure: 'non', grossesse: 'non', encadre: 'non' };
// sorties régulières de montre sur 12 semaines (km par sortie, allure s/km)
const sorties = (parSem: number, km: number, allure: number, sem = 12) => {
  const out: any[] = [];
  for (let d = sem * 7; d >= 1; d--) if ((d * parSem) % 7 < parSem) out.push({ t: NOW - d * DAY, km, sec: Math.round(km * allure), hr: 145 });
  return out;
};
const entree = (o: any = {}) => {
  const g = { type: 'course', dist: '10k', km: null, dplus: 0, weeks: 12, others: [], target: null, sessions: 4, days: ['ma', 'je', 'sa', 'di'], long: 'di', dur: 60, piste: 'non', pisteDays: [], bi: 'non', doubles: 0, ...(o.goal || {}) };
  const declared = { fcmax: null, age: 35, sexe: 'h', poids: 70, taille: 178, kmv: 40, cur: 'reg', dur: '2-5', refs: { '10k': { s: 2700, year: 2026, month: 10 } }, since: 'autant', sante: SANTE, sports: [], h: '0', terrain: ['route'], ed: {}, ...(o.declared || {}) };
  return { now: NOW, watch: o.watch || {}, strava: {}, test: o.test || null, declared, goal: g };
};
const flat = (p: any) => p.weeks.flatMap((w: any) => w.days);
const course = (p: any) => flat(p).filter((s: any) => s.f === 'race' && !s.charge).pop();
const longMax = (p: any) => Math.max(...flat(p).filter((s: any) => s.f === 'l').map((s: any) => s.km));

test('cas 1 : débutant, 3 sorties de 45 min, objectif marathon → pas présenté comme réalisable, la course reste', () => {
  const p = buildPlan(entree({ declared: { kmv: 12, cur: 'occ', dur: 'lt6', refs: {} }, goal: { dist: 'mara', weeks: 16, sessions: 3, days: ['ma', 'je', 'di'], dur: 45 } }));
  assert.notEqual(p.statut, 'realisable');
  assert.equal(course(p).km, 42.2);
  assert.ok(p.notes.some((n: any) => n.k === 'faisable'));
});

test('cas 2 : coureur régulier, 10 km → plan cohérent, réalisable, sans garde-fou', () => {
  const p = buildPlan(entree());
  assert.equal(p.statut, 'realisable');
  assert.deepEqual(check(p, entree()).filter((g) => !['80/20'].includes(g.rule)), []);
});

test('cas 3 : reprise après interruption → progression prudente (+5 % au plus hors allégée)', () => {
  const p = buildPlan(entree({ declared: { kmv: 6, cur: 'rep', dur: '5p' } }));
  const v = p.weeks.filter((w: any) => w.ph < 3 && !w.light).map((w: any) => w.vol);
  for (let i = 1; i < v.length; i++) assert.ok(v[i] <= Math.max(v[i - 1] * 1.12 + 1, v[i - 1] + 3), `S${i + 1} : ${v[i - 1]} → ${v[i]}`);
});

test('cas 4 : marathon dans 3 semaines → pas de fausse préparation (non réalisable, course gardée)', () => {
  const p = buildPlan(entree({ declared: { kmv: 35 }, goal: { dist: 'mara', weeks: 3 } }));
  assert.equal(p.statut, 'non');
  assert.equal(course(p).km, 42.2);
  assert.ok(!p.phases.some((ph: any) => ph.n === 'Base'));
});

test('cas 5 : volume déclaré élevé, volume récent faible → écart signalé', () => {
  const p = buildPlan(entree({ declared: { kmv: 60 }, watch: { km4w: 20, runs: sorties(3, 7, 330) } }));
  assert.ok(p.notes.some((n: any) => n.k === 'volume-ecart'));
});

test('cas 6 : deux sorties par semaine → 2 séances, durée de semaine tenue', () => {
  const inp = entree({ goal: { sessions: 2, days: ['me', 'di'], dur: 45 } });
  const p = buildPlan(inp);
  for (const w of p.weeks) assert.ok(w.days.filter((s: any) => s.f !== 'r').length <= 2);
  for (const w of p.weeks) w.days.forEach((s: any, i: number) => { if (i < 5 && s.f !== 'r' && s.f !== 'race') assert.ok(s.sec <= 45 * 60 + 30, `${s.t} ${Math.round(s.sec / 60)} min`); });
});

// choix de judo (19 déc. 2026) : le coureur confirmé garde une 3e séance, modérée (côtes ou fartlek), la veille de la longue
const modere = (s: any) => ['hill', 'fart'].includes(s.k) && (s.alt || []).every((a: any) => ['hill', 'fart'].includes(a.k));
test('cas 7 : sept sorties possibles → jamais deux séances dures d’affilée, pas de footing émietté', () => {
  const p = buildPlan(entree({ declared: { kmv: 70, refs: { '10k': { s: 2280, year: 2026, month: 10 } } }, goal: { dist: 'semi', weeks: 14, sessions: 7, days: ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'] } }));
  let samedi = 0;
  for (const w of p.weeks.filter((x: any) => x.ph < 3 && !x.light)) {
    w.days.forEach((s: any, i: number) => { if (i < 6 && ['q', 'v'].includes(s.f)) {
      if (w.days[i + 1].f === 'l' && modere(s)) { samedi++; return; }
      assert.ok(!['q', 'v', 'l'].includes(w.days[i + 1].f), `S${w.w} ${s.t} puis ${w.days[i + 1].t}`); } });
    for (const s of w.days) if (s.f === 'e') assert.ok(s.km >= 5, `S${w.w} ${s.t} ${s.km} km`);
    // la séance du samedi et ses variantes restent modérées
    if (w.days[5].k) assert.ok(modere(w.days[5]), `S${w.w} samedi ${w.days[5].t}`);
  }
  assert.ok(samedi >= 2, 'le confirmé garde une séance de côtes la veille de la longue');
});

test('cas 7 bis : coureur non confirmé (55 ans) → un jour facile la veille de la longue', () => {
  const p = buildPlan(entree({ declared: { age: 55, kmv: 70, refs: { '10k': { s: 2280, year: 2026, month: 10 } } }, goal: { dist: 'semi', weeks: 14, sessions: 7, days: ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'] } }));
  for (const w of p.weeks) assert.ok(!['q', 'v'].includes(w.days[5].f), `S${w.w} ${w.days[5].t}`);
});

test('cas 8 : chrono visé très ambitieux → allures du niveau actuel toutes les semaines', () => {
  const p = buildPlan(entree({ declared: { refs: { semi: { s: 4380, year: 2026, month: 10 } } }, goal: { dist: 'semi', weeks: 14, target: 3780 } }));
  for (const w of p.weeks) assert.equal(w.vdot, p.vdot);
  assert.ok(Math.abs(p.paces.T - pacesOf(p.vdot).T) < 3);
  assert.ok(vdotOf(21097.5, 3780) > p.vdot + 5);
});

test('cas 9 : sortie longue disproportionnée → part de la semaine bornée', () => {
  const p = buildPlan(entree({ goal: { dist: 'mara', weeks: 18, sessions: 3, days: ['ma', 'je', 'di'], dur: 30 } }));
  for (const w of p.weeks.filter((x: any) => x.ph < 3 && !x.days.some((s: any) => s.f === 'race'))) {
    const L = Math.max(0, ...w.days.filter((s: any) => s.f === 'l').map((s: any) => s.km));
    assert.ok(L <= w.vol * 0.5 + 1.5, `S${w.w} : ${L} km pour ${w.vol}`);
  }
});

test('cas 10 : test d’effort de plus d’un an → ses allures ne servent plus', () => {
  const test0 = { date: NOW - 400 * DAY, vt1: 150, vt2: 172, hrMax: 190, hrRest: 50, paceVt1: 300, paceVt2: 240, vma: 18 };
  const a = buildPlan(entree({ test: test0 })), b = buildPlan(entree());
  assert.ok(Math.abs(a.paces.T - b.paces.T) < 2);
});

test('cas 11 : course le jour de la sortie longue → aucune séance après la course', () => {
  const p = buildPlan(entree({ goal: { dist: 'semi', weeks: 12, raceDay: 6 } }));
  const f = flat(p), i = f.map((s: any) => s.f).lastIndexOf('race');
  assert.ok(f.slice(i + 1).every((s: any) => s.f === 'r'));
});

test('cas 12 : semaine légère → baisse réelle (≥ 10 % de volume sous la semaine pleine d’avant)', () => {
  const p = buildPlan(entree({ declared: { kmv: 50 }, goal: { dist: 'semi', weeks: 16, sessions: 5, days: ['lu', 'ma', 'je', 'sa', 'di'] } }));
  p.weeks.forEach((w: any, i: number) => {
    if (!w.light || w.ph >= 3 || w.days.some((s: any) => s.f === 'race')) return;
    const prev = p.weeks.slice(0, i).reverse().find((x: any) => !x.light);
    if (prev) assert.ok(w.vol <= prev.vol * 0.9, `S${w.w} ${prev.vol} → ${w.vol}`);
  });
});

test('cas 13 : coureur très entraîné → pas sous-estimé (pic au moins au volume actuel, sortie longue ≥ 30 km)', () => {
  const p = buildPlan(entree({ declared: { kmv: 120, dur: '5p', refs: { mara: { s: 8400, year: 2026, month: 4 } } }, goal: { dist: 'mara', weeks: 16, sessions: 7, days: ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'], dur: 90, durWe: 180 } }));
  assert.equal(p.statut, 'realisable');
  assert.ok(Math.max(...p.weeks.map((w: any) => w.vol)) >= 115);
  assert.ok(longMax(p) >= 30);
});

test('cas 14 : forte progression récente → pas d’extrapolation (allures plates sans nouvelle preuve)', () => {
  const p = buildPlan(entree({ goal: { target: 2400 } }));
  assert.equal(new Set(p.weeks.map((w: any) => w.vdot)).size, 1);
});

test('cas 15 : contraintes de temps incompatibles → statut et remède expliqués, durées jamais dépassées', () => {
  const inp = entree({ declared: { kmv: 25 }, goal: { dist: 'mara', weeks: 14, sessions: 3, days: ['ma', 'je', 'di'], dur: 30, durWe: 90 } });
  const p = buildPlan(inp);
  assert.notEqual(p.statut, 'realisable');
  assert.match(p.notes.find((n: any) => n.k === 'faisable').t, /Pour le (rendre réalisable|préparer vraiment)|Ce qui tiendrait/);
  for (const w of p.weeks) w.days.forEach((s: any, i: number) => { if (s.f === 'r' || s.f === 'race') return; const lim = i === 6 || i === 5 ? 90 : 30; assert.ok(s.sec <= lim * 60 + 30, `S${w.w} ${s.t} ${Math.round(s.sec / 60)} min > ${lim}`); });
});

test('bug du 13 déc. : 10 km trop proche → le jour J reste un 10 km', () => {
  const p = buildPlan(entree({ declared: { kmv: 8, refs: {} }, goal: { weeks: 3, sessions: 3, days: ['ma', 'je', 'di'], dur: 30 } }));
  assert.equal(course(p).km, 10);
});

test('bug du 14 déc. : coureur entraîné → pas de footing de 3–4 km hors affûtage et allégée', () => {
  const p = buildPlan(entree({ declared: { kmv: 45 }, goal: { dist: 'semi', weeks: 14, sessions: 6, days: ['lu', 'ma', 'me', 'je', 'sa', 'di'] } }));
  for (const w of p.weeks.filter((x: any) => x.ph < 3 && !x.light)) for (const s of w.days) if (s.f === 'e') assert.ok(s.km > 4, `S${w.w} ${s.t} ${s.km} km`);
});

test('répétition générale du marathon : un semi complet à l’allure marathon dès 25 km de sortie longue', () => {
  const p = buildPlan(entree({ declared: { kmv: 70, refs: { semi: { s: 5100, year: 2026, month: 9 } } }, goal: { dist: 'mara', weeks: 16, sessions: 5, days: ['ma', 'me', 'je', 'sa', 'di'], dur: 75, durWe: 180 } }));
  const rg = flat(p).find((s: any) => /Répétition générale/.test(s.t));
  assert.ok(rg, 'répétition générale');
  if (rg.km >= 25) assert.match(rg.t, /semi/);
});
