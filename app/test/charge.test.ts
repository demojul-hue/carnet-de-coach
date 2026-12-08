// Lots 3 et 4 du cahier correctif du coach : charge estimée des séances (core/charge.ts), renfo individualisé et mobilité (core/strength.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import { chargeSeance, chargeAutres, chargeSemaine } from '../src/core/charge.ts';
import { buildSession, buildMobilite, joursMobilite } from '../src/core/strength.ts';

// allures en s/km d'un coureur à environ 40 min au 10 km
const A = { E: [300, 340], REC: 360, M: 265, T: 250, K10: 240, K5: 230, I: 222, K3: 218, R: 205 };
const footing = { f: 'e', km: 10, spec: { seq: [{ k: 'run', km: 10, p: 'E' }] } };
const seuil = { f: 'q', km: 10, spec: { seq: [{ k: 'run', km: 3, p: 'E' }, { k: 'run', km: 5, p: 'T' }, { k: 'run', km: 2, p: 'E' }] } };
const vma = { f: 'q', km: 10, spec: { seq: [{ k: 'run', km: 3, p: 'E' }, { k: 'rep', n: 5, d: 1000, p: 'I', rec: { t: 180 } }, { k: 'run', km: 2, p: 'E' }] } };

test('Charge : même distance, intensité différente → charge différente (footing < seuil < VMA)', () => {
  const f = chargeSeance(footing, A), s = chargeSeance(seuil, A), v = chargeSeance(vma, A);
  assert.ok(f.interne < s.interne && s.interne < v.interne, `${f.interne} < ${s.interne} < ${v.interne}`);
  assert.ok(f.meca < s.meca, 'le seuil pèse plus sur les jambes que le footing');
  assert.equal(f.intenseMin, 0); assert.ok(s.intenseMin > 15 && s.intenseMin < 25);
  assert.equal(f.dure, false); assert.equal(s.dure, true);
});

test('Charge : le dénivelé négatif ajoute de la charge excentrique', () => {
  const plat = chargeSeance({ f: 'l', km: 20, spec: { seq: [{ k: 'run', km: 20, p: 'E' }] } }, A);
  const trail = chargeSeance({ f: 'l', km: 20, spec: { seq: [{ k: 'run', km: 20, p: 'E' }], dplus: 800 } }, A);
  assert.equal(plat.excentrique, 0); assert.ok(trail.excentrique >= 8); assert.ok(trail.meca > plat.meca);
  const desc = chargeSeance({ t: 'Descentes 6 × 400 m', f: 'q', km: 8, spec: { seq: [{ k: 'run', km: 3, p: 'E' }, { k: 'rep', n: 6, d: 400, p: 'T', rec: { how: 'descente', d: 400 } }, { k: 'run', km: 2, p: 'E' }] } }, A);
  assert.ok(desc.excentrique > 3);
});

test('Charge : autres sports par tranche d’heures, impact des sports collectifs et de combat', () => {
  const v = chargeAutres(['velo'], '6'); assert.equal(v.heures, 8); assert.equal(v.impact, false); assert.equal(v.endurance, true);
  const c = chargeAutres(['collectif'], '3'); assert.equal(c.impact, true); assert.ok(c.meca > 0);
  assert.equal(chargeAutres(['velo'], '6', 3).heures, 5, 'tranche « course comprise » : les heures de course sont retirées');
  assert.equal(chargeAutres([], '3').heures, 0, 'pas d’autre sport déclaré'); assert.equal(chargeAutres(['natation'], '0').heures, 0.5);
  const w = chargeSemaine([footing, seuil, { f: 'r', km: 0 }], A, [], v);
  assert.equal(w.dures, 1); assert.equal(w.course.interne, chargeSeance(footing, A).interne + chargeSeance(seuil, A).interne);
  assert.ok(w.interne > w.course.interne, 'les heures de vélo comptent dans la charge totale');
});

test('Renfo : pas de pliométrie sans les prérequis ; un seul exercice de sauts pour la route longue ; trail = descente et équilibre', () => {
  const plyo = (s: ReturnType<typeof buildSession>) => s.items.filter((x) => x.ex.cat === 'pliométrie').length;
  assert.ok(plyo(buildSession('spec-A', 1, 2)) >= 1);
  assert.equal(plyo(buildSession('spec-A', 1, 2, [], { sauts: false })), 0);
  assert.ok(plyo(buildSession('spec-A', 1, 2, [], { spec: 'route' })) <= 1);
  const t = buildSession('base-A', 1, 1, [], { spec: 'trail' });
  assert.ok(t.items.some((x) => x.ex.id === 'descente-marche')); assert.ok(t.minutes > buildSession('base-A').minutes);
});

test('Mobilité : 5 min avant les séances dures, 10 min deux jours calmes non voisins, jamais la veille d’une course', () => {
  assert.equal(buildMobilite('avant').minutes, 5); assert.equal(buildMobilite('pieds').minutes, 10);
  assert.ok(buildMobilite('pieds', ['achille', 'hanche']).items.length >= buildMobilite('pieds').items.length);
  const j = joursMobilite(['r', 'q', 'e', 'r', 'v', 'r', 'l'].map((f) => ({ f })));
  assert.deepEqual(j.avant, [1, 4, 6]); assert.equal(j.pieds.length, 2); assert.ok(Math.abs(j.pieds[0] - j.pieds[1]) > 1);
  const k = joursMobilite(['r', 'q', 'e', 'r', 'e', 'r', 'race'].map((f) => ({ f })));
  assert.ok(!k.pieds.includes(5), 'pas la veille de la course');
});
