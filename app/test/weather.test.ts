import test from 'node:test';
import assert from 'node:assert/strict';
import { wbgt, heatCost, windCost, costOf, neutralPace, acclimatation, applyWeather, type DayWx } from '../src/core/weather.ts';
import type { Plan, PlanDay } from '../src/core/adapt.ts';

test('WBGT estimé : ordre de grandeur des tables du Bureau australien', () => {
  assert.ok(Math.abs(wbgt(20, 50) - 19.6) < 0.6, String(wbgt(20, 50)));
  assert.ok(Math.abs(wbgt(30, 70) - 33.4) < 1, String(wbgt(30, 70)));
  assert.ok(wbgt(25, 80) > wbgt(25, 30), 'l’humidité réchauffe');
});

test('Chaleur : rien à température idéale, coût croissant, plus fort pour un coureur plus lent', () => {
  assert.equal(heatCost({ t: 8, rh: 70, ws: 0 }, 50), 0);
  const warm = heatCost({ t: 25, rh: 60, ws: 0 }, 50), hot = heatCost({ t: 30, rh: 60, ws: 0 }, 50);
  assert.ok(warm > 0.02 && warm < 0.08, `25 °C : ${warm}`); assert.ok(hot > warm);
  assert.ok(heatCost({ t: 25, rh: 60, ws: 0 }, 35) > heatCost({ t: 25, rh: 60, ws: 0 }, 60));
  // ordre de grandeur Ely 2007 : élite (VDOT ≈ 80 → pente plancher) ~3 points de plus entre WBGT 7,5 et 22,5
  const d = heatCost({ t: 26, rh: 55, ws: 0 }, 80) - heatCost({ t: 10, rh: 55, ws: 0 }, 80); assert.ok(d > 0.02 && d < 0.06, String(d));
});

test('Vent : coût nul sans vent, quelques % par vent fort, toujours positif sur une boucle', () => {
  assert.equal(windCost(0, 3.5), 0);
  const w20 = windCost(20, 3.33), w40 = windCost(40, 3.33);
  assert.ok(w20 > 0.005 && w20 < 0.04, `20 km/h : ${w20}`); assert.ok(w40 > w20 * 2.5, `40 km/h : ${w40}`);
});

test('Allure par temps idéal et étiquettes', () => {
  const c = costOf({ t: 28, rh: 65, ws: 15 }, 3.3, 45);
  assert.ok(neutralPace(330, c) < 330); assert.ok(['très chaud', 'dangereux'].includes(c.label));
  assert.equal(costOf({ t: 10, rh: 60, ws: 5 }, 3.3, 45).label, 'idéal');
});

test('Acclimatation : sorties de plus de 30 min par temps chaud sur 14 jours', () => {
  const now = Date.UTC(2026, 6, 20); const runs = Array.from({ length: 6 }, (_, i) => ({ date: now - i * 2 * 86400e3, mov: 2400, wx: { wbgt: 22 } }));
  assert.equal(acclimatation(runs, now).state, 'en cours');
  assert.equal(acclimatation(runs.slice(0, 2), now).state, 'non acclimaté');
});

test('Plan : séances dures ralenties les jours chauds, retirées si le stress thermique est dangereux', () => {
  const MON = Date.UTC(2026, 6, 20); const DAY = 86400e3;
  const Q = (): PlanDay => ({ k: 'Q', title: 'Seuil', det: '3 km d’éch., 3 × 10 min à 4:30/km', km: 10, z: 'Z4' });
  const E = (): PlanDay => ({ k: 'E', title: 'Footing', det: '8 km, allure 5:40–6:20/km', km: 8, z: 'Z1' });
  const plan: Plan = { W: [{ t: MON, phase: 'développement', pc: { E: [340, 380], T: 270, I: 240, R: 225 }, days: [E(), Q(), E(), Q(), E(), E(), E()] }] };
  const days: DayWx[] = [
    { date: '2026-07-21', hour: 18, w: { t: 27, rh: 55, ws: 10 }, cooler: { hour: 7, w: { t: 18, rh: 70, ws: 5 } } },
    { date: '2026-07-23', hour: 18, w: { t: 36, rh: 50, ws: 5 }, cooler: null },
  ];
  const r = applyWeather(plan, days, 50, MON);
  const tue = r.plan.W[0].days[1]; assert.equal(tue.k, 'Q'); assert.notEqual(tue.det, Q().det); assert.match(tue.det, /4:[3-5]\d\/km/);
  assert.match(r.log[0].reason, /Plus frais vers 7 h/);
  assert.equal(r.plan.W[0].days[3].k, 'E', 'jeudi à 36 °C : plus de séance dure');
  assert.equal(r.plan.W[0].days[0].det, E().det, 'lundi sans prévision : inchangé');
  assert.equal(plan.W[0].days[1].det, Q().det, 'le plan d’origine n’est pas modifié');
});
