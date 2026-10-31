import test from 'node:test';
import assert from 'node:assert/strict';
import { verifier, projection, deficits, attendu, zoneOMS, RYTHME, KCAL_KG } from '../src/core/poids.ts';
import { dayPlan } from '../src/core/nutrition.ts';

test('Poids : cible refusée sous un IMC de 18,5, au-dessus du poids actuel, au-delà de 15 % ou avec des signes de déficit', () => {
  assert.deepEqual(verifier(70, 75, 178).refus, []);
  assert.ok(verifier(57, 64, 178).refus.some((t) => /IMC de 18,5/.test(t)), '57 kg pour 1,78 m');
  assert.ok(verifier(80, 75, 178).refus.length);
  assert.ok(verifier(70, 90, 178).refus.some((t) => /15 %/.test(t)));
  assert.ok(verifier(70, 75, 178, { 'en.weightLoss': true }).refus.length);
  assert.ok(verifier(70, 75, 178, { 'cy.amen': true }).refus.length);
  assert.ok(verifier(62, 66, 178).avert.some((t) => /bas pour ta taille/.test(t)));
  assert.ok(verifier(70, 75, 178, { 'en.boneInj': true }).avert.length);
});

test('Poids : projection qui ralentit, date estimée cohérente, recalée sur la dernière pesée', () => {
  const o = { cible: 70, depart: 75, debut: '2026-11-02', rythme: 'normal' as const };
  const p = projection(o); assert.ok(p.semaines! >= 13 && p.semaines! <= 15, `${p.semaines} semaines`);
  const d = p.pts.map((x, i) => (i ? p.pts[i - 1].kg - x.kg : 0)).slice(1); assert.ok(d[0] > d[d.length - 2], 'la perte ralentit');
  const r = projection(o, [{ date: '2026-12-07', kg: 74 }]); assert.equal(r.pts[0].kg, 74);
  assert.ok(r.fin! > p.fin!, 'en retard sur le prévu : date repoussée');
  assert.equal(projection(o, [{ date: '2027-01-01', kg: 69.8 }]).semaines, 0);
  assert.ok(Math.abs(attendu(o, Date.parse('2026-11-02T00:00:00Z')) - 75) < 1e-9);
  assert.equal(projection({ ...o, rythme: 'doux' }).semaines! > p.semaines!, true);
});

test('Poids : déficit sur les jours faciles, jamais les jours durs ni à l’affûtage', () => {
  const j = [{ load: 'repos' }, { load: 'élevé' }, { load: 'léger' }, { load: 'modéré' }, { load: 'repos' }, { load: 'recharge' }, { load: 'course' }] as const;
  const d = deficits(75, 'normal', j.map((x) => ({ load: x.load })));
  assert.equal(d[1], 0); assert.equal(d[5], 0); assert.equal(d[6], 0); assert.ok(d[0] > d[3] && d[3] > 0);
  assert.ok(Math.abs(d.reduce((a, b) => a + b, 0) - 75 * RYTHME.normal * KCAL_KG) < 5);
  assert.deepEqual(deficits(75, 'normal', j.map((x) => ({ load: x.load, phase: 'affûtage' }))), [0, 0, 0, 0, 0, 0, 0]);
});

test('Poids : les portions baissent (au plus 30 %), les protéines visées montent, rien autour de la séance', () => {
  const p = { diet: 'omnivore' as const, excl: [] };
  const n = dayPlan('2026-11-03', { k: 'E', km: 10, min: 60 }, 75, p, { when: 'soir' });
  const r = dayPlan('2026-11-03', { k: 'E', km: 10, min: 60 }, 75, p, { when: 'soir', deficit: 600, perte: true });
  assert.ok(r.kcalCut! > 300 && r.kcalCut! <= n.kcal! * 0.3 + 1, `coupé ${r.kcalCut} sur ${n.kcal}`);
  assert.ok(r.needs.prot > n.needs.prot);
  for (const m of r.meals) { const m0 = n.meals.find((x) => x.slot === m.slot)!; if (m.slot === 'avant' || m.slot === 'recup') assert.equal(m.factor, m0.factor); else assert.ok(m.factor <= m0.factor && m.factor >= 0.5); }
});

test('Poids : zone de l’OMS en kilos pour la taille (IMC 18,5 à 25)', () => {
  assert.deepEqual(zoneOMS(178), [58.5, 79]); assert.equal(zoneOMS(0), null);
});
