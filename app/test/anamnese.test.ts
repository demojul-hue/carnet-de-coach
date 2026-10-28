import test from 'node:test';
import assert from 'node:assert/strict';
import { applyAnamnesis, effectsOf, completion, visibleSections, SECTIONS, type Answers } from '../src/core/anamnese.ts';
import { buildSession } from '../src/core/strength.ts';
import type { Plan, PlanDay } from '../src/core/adapt.ts';

const DAY = 86400e3;
const MON = Date.UTC(2026, 9, 26); // lundi 26 octobre 2026
const E = (km: number): PlanDay => ({ k: 'E', title: 'Footing', det: `${km} km, allure 5:40–6:20/km, FC < 150`, km, z: 'Z1–Z2' });
const X = (): PlanDay => ({ k: 'X', title: 'Repos', det: '', km: 0, z: '' });
const Q = (title = 'Seuil'): PlanDay => ({ k: 'Q', title, det: '3 km d’éch./retour au calme, 3 × 10 min à 4:30/km', km: 10, z: 'Z4' });
const C = (): PlanDay => ({ k: 'Q', title: 'Footing + côtes', det: '8 km facile, puis 8 × 20 s en côte raide à fond contrôlé, retour en marchant', km: 8, z: 'Z1–Z2 + Z5' });
const L = (km = 18): PlanDay => ({ k: 'L', title: 'Sortie longue', det: `${km} km en endurance, allure 5:40–6:20/km, FC < 150`, km, z: 'Z2' });
const week = (i: number, scale = 1, extra: Record<string, unknown> = {}) => ({ t: MON + i * 7 * DAY, phase: 'développement', pc: { E: [340, 380] as [number, number], T: 270, I: 240, R: 225 },
  days: [X(), Q(), E(8 * scale), C(), X(), E(6 * scale), L(18 * scale)], ...extra });
const plan = (): Plan => ({ W: [week(0), week(1, 1.15), week(2, 1.3)] });
const run = (a: Answers, w = {}) => applyAnamnesis(plan(), effectsOf(a, w, MON), MON);
const tot = (p: Plan, i: number) => p.W[i].days.reduce((s, d) => s + d.km, 0);

test('Bilan vide : le plan ne change pas', () => {
  const p = plan(); const r = run({});
  assert.deepEqual(r.log, []); assert.equal(JSON.stringify(r.plan.W.map((w) => w.days)), JSON.stringify(p.W.map((w) => w.days)));
  assert.deepEqual(effectsOf({}, {}, MON).flags, []);
});

test('Feu vert médical : un « oui » marque les séances dures ; douleur dans la poitrine = consulter', () => {
  const r = run({ 'med.heart': true });
  assert.ok((r.plan.W[0].days[1].notes || []).some((n) => n.includes('accord de ton médecin')));
  assert.equal(effectsOf({ 'med.heart': true, 'med.ok': true }, {}, MON).medical, false, 'accord du médecin');
  const f = effectsOf({ 'med.chest': true }, {}, MON).flags[0];
  assert.equal(f.level, 'medical'); assert.match(JSON.stringify(f.parts), /112/);
});

test('Bêtabloquant : footings guidés aux sensations, sans limite de fréquence cardiaque', () => {
  const r = run({ 'med.beta': true });
  assert.ok(!JSON.stringify(r.plan).includes('FC < 150')); assert.match(r.plan.W[0].days[2].det, /aisance respiratoire/);
});

test('Blessure dans l’année ou débutant : progression plafonnée à 5 % par semaine', () => {
  const r = run({ 'inj.list': [{ zone: 'achille', month: '2026-03', weeks: 4, healed: true }] });
  assert.ok(tot(r.plan, 1) <= tot(r.plan, 0) * 1.05 + 0.2, `${tot(r.plan, 1)} ≤ ${tot(r.plan, 0)} × 1,05`);
  assert.ok(tot(r.plan, 2) <= tot(r.plan, 1) * 1.05 + 0.2);
  assert.match(r.log.map((l) => l.reason).join(' '), /5 %/);
  assert.ok(run({ 'hist.years': '0' }).log.length > 0);
  assert.equal(run({ 'inj.list': [{ zone: 'genou', month: '2023-01', weeks: 4, healed: true }] }).log.length, 0, 'blessure ancienne : rien');
});

test('Renforcement ciblé : exercices de prévention pour la zone blessée', () => {
  const E1 = effectsOf({ 'inj.list': [{ zone: 'achille', month: '2026-06', weeks: 3, healed: true }] }, {}, MON);
  assert.deepEqual(E1.focus, ['achille']);
  const s = buildSession('base-B', 1, 1, E1.focus);
  assert.ok(s.items.some((i) => /prévention ciblée/.test(i.dose)) || s.items.some((i) => i.ex.id === 'mollets-assis'));
  assert.equal(new Set(s.items.map((i) => i.ex.id)).size, s.items.length, 'pas de doublon');
});

test('Douleur actuelle : 7 jours sans séance dure, sortie longue réduite', () => {
  const r = run({ 'inj.pain': 5, 'inj.painZone': 'genou' });
  const w = r.plan.W[0];
  assert.ok(w.days.every((d) => d.k !== 'Q'), 'plus de séance dure cette semaine');
  assert.equal(w.days[6].km, 12.6);
  assert.equal(r.plan.W[1].days[1].k, 'Q', 'la semaine suivante est intacte');
  assert.ok(effectsOf({}, {}, MON, [{ at: MON - DAY, q: [17, 13, 6, 8] }]).painActive, 'point hebdo : volume réduit nettement');
});

test('Jours disponibles, sortie longue le samedi, temps maximum', () => {
  const r = run({ 'life.days': ['1', '3', '5'], 'life.longDay': '5', 'life.maxWeek': 50 });
  const w = r.plan.W[0];
  w.days.forEach((d, i) => { if (d.k !== 'X') assert.ok([1, 3, 5].includes(i), `séance le jour ${i}`); });
  assert.equal(w.days[5].k, 'L');
  assert.equal(w.days.filter((d) => d.k === 'Q').length, 2);
  assert.match(r.log.map((l) => l.reason).join(' '), /retiré/);
  // un footing de semaine ne dépasse pas 50 min
  const r2 = run({ 'life.maxWeek': 30 });
  for (const [i, d] of r2.plan.W[0].days.entries()) if (d.k === 'E' && i < 5) assert.ok(d.km * 360 / 60 <= 31, `${d.km} km`);
});

test('Plaisir ou santé : une seule séance dure par semaine ; pas de côtes : accélérations sur le plat', () => {
  const r = run({ 'goal.focus': 'plaisir' });
  assert.equal(r.plan.W[0].days.filter((d) => d.k === 'Q').length, 1);
  const r2 = run({ 'gear.access': ['piste'] });
  assert.equal(r2.plan.W[0].days[3].title, 'Footing + accélérations'); assert.match(r2.plan.W[0].days[3].det, /plat/);
});

test('Énergie : plusieurs signaux → bilan médical conseillé et volume maintenu', () => {
  const E1 = effectsOf({ 'en.fatigue': true, 'en.boneInj': true }, {}, MON);
  assert.equal(E1.ramp, 0); assert.ok(E1.flags.some((f) => f.level === 'medical'));
  const r = run({ 'en.fatigue': true, 'en.ill': true });
  assert.ok(tot(r.plan, 1) <= tot(r.plan, 0) + 0.2);
});

test('Vie chargée : seuils de fatigue prudents ; cycle : seulement les jours signalés', () => {
  assert.ok(effectsOf({ 'sleep.hours': 6 }, {}, MON).cautious);
  assert.ok(!effectsOf({ 'sleep.hours': 8 }, {}, MON).cautious);
  const a = { 'cy.type': 'regulier', 'cy.last': '2026-10-26', 'cy.len': 28, 'cy.hard': ['1', '2'] };
  assert.deepEqual(effectsOf(a, { sex: 'M' }, MON).cycleHard, [], 'section seulement pour les femmes');
  const E2 = effectsOf(a, { sex: 'F' }, MON); assert.ok(E2.cycleHard.includes('2026-10-27'));
  const r = applyAnamnesis(plan(), E2, MON);
  assert.notEqual(r.plan.W[0].days[1].k, 'Q', 'mardi 27 (2e jour) : pas de séance dure');
  assert.equal(r.plan.W[0].days.filter((d) => d.k === 'Q').length, 2, 'la séance est décalée, pas supprimée');
});

test('Questions : sections visibles et taux de réponse', () => {
  assert.ok(!visibleSections({}, { sex: 'M' }).some((s) => s.id === 'cycle'));
  assert.ok(visibleSections({}, { sex: 'F' }).some((s) => s.id === 'cycle'));
  assert.ok(!visibleSections({}, {}).flatMap((s) => s.qs).some((q) => q.id === 'med.ok'), 'question de suivi masquée');
  assert.ok(visibleSections({ 'med.heart': true }, {}).flatMap((s) => s.qs).some((q) => q.id === 'med.ok'));
  assert.equal(completion({}, {}), 0); assert.ok(completion({ 'med.heart': false }, {}) > 0);
  assert.equal(new Set(SECTIONS.flatMap((s) => s.qs.map((q) => q.id))).size, SECTIONS.flatMap((s) => s.qs).length, 'identifiants uniques');
});
