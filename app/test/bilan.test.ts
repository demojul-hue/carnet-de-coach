import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bilan, indicePolarisation, caler, calerPerso, perf, affutageIdeal, pauses, preparer, vdotA, type RunB } from '../src/core/bilan.ts';
import { pacesOf, timeOf } from '../src/core/engine.ts';
import { SOURCES } from '../src/core/sources.ts';

const DAY = 864e5;
const T0 = new Date(2026, 0, 5, 8).getTime(); // lundi
const NOW = T0 + 364 * DAY;

/** Coureur simulé : 4 sorties par semaine, footings à l'allure voulue, une séance de seuil, une longue, des courses. */
function coureur(o: { vifs?: boolean; pause?: [number, number]; vd?: (t: number) => number; races?: number[]; seuilSeul?: boolean } = {}): RunB[] {
  const R: RunB[] = []; const vd = o.vd || (() => 50);
  for (let w = 0; w < 52; w++) for (const j of [1, 3, 5, 6]) {
    const t = T0 + (w * 7 + j) * DAY; if (o.pause && w >= o.pause[0] && w < o.pause[1]) continue;
    const P = pacesOf(vd(t));
    if (j === 3) { // seuil : 3 × 10 min
      const sp = [P.E[1], P.E[1], P.T, P.T, P.T, P.E[1], P.T, P.T, P.E[1], P.T, P.E[1]];
      R.push({ date: t, km: sp.length, mov: sp.reduce((a, b) => a + b, 0), splits: sp, asc: 20, name: 'Seuil' });
    } else if (j === 6) { const p = P.E[1] * 0.97; R.push({ date: t, km: 20, mov: 20 * p, splits: Array(20).fill(p), asc: 60, name: 'Longue' }); }
    else { const p = o.vifs ? P.E[0] * 0.93 : (P.E[0] + P.E[1]) / 2; R.push({ date: t, km: 10, mov: 10 * p, splits: Array(10).fill(p), asc: 30, name: 'Footing' }); }
  }
  for (const t of o.races || []) { const v = vd(t); R.push({ date: t, km: 10, mov: timeOf(v, 10000), splits: Array(10).fill(timeOf(v, 10000) / 10), asc: 10, race: true, name: '10 km' }); }
  return R.sort((a, b) => a.date - b.date);
}

test('sources du bilan toutes présentes dans core/sources.ts', () => {
  const ids = new Set(SOURCES.map((s: { id: string }) => s.id));
  const B = bilan({ now: NOW, runs: coureur({ vifs: true, pause: [20, 24], races: [T0 + 100 * DAY, T0 + 200 * DAY, T0 + 300 * DAY] }), vdotActuel: 50 });
  for (const id of B.src) assert.ok(ids.has(id), id);
});

test('VDOT de l’époque : point le plus récent avant, sinon le premier après, sinon l’actuel', () => {
  const P = [{ date: 100 * DAY, vdot: 48, label: '' }, { date: 200 * DAY, vdot: 50, label: '' }];
  assert.equal(vdotA(150 * DAY, P, 52), 48);
  assert.equal(vdotA(50 * DAY, P, 52), 48);
  assert.equal(vdotA(250 * DAY, P, 52), 50);
  assert.equal(vdotA(250 * DAY, [], 52), 52);
});

test('footings trop rapides repérés (E1), pas chez le coureur sage', () => {
  const vif = bilan({ now: NOW, runs: coureur({ vifs: true }), vdotActuel: 50 });
  const sage = bilan({ now: NOW, runs: coureur(), vdotActuel: 50 });
  assert.ok(vif.erreurs.some((e) => e.id === 'E1'));
  assert.ok(!sage.erreurs.some((e) => e.id === 'E1'));
});

test('arrêt de 4 semaines (E5) avec la perte de Daniels, « à confirmer » sans preuve que la montre était portée', () => {
  const R = coureur({ pause: [30, 34] });
  const B = bilan({ now: NOW, runs: R, vdotActuel: 50, preuve: () => true });
  const e = B.erreurs.find((x) => x.id === 'E5'); assert.ok(e); assert.ok(e!.confirme); assert.match(e!.pourquoi, /Daniels/);
  const B2 = bilan({ now: NOW, runs: R, vdotActuel: 50, preuve: () => false });
  assert.equal(B2.erreurs.find((x) => x.id === 'E5')!.confirme, false);
  assert.equal(pauses(preparer({ now: NOW, runs: R, vdotActuel: 50 }, []), NOW).length, 1);
});

test('reprise brutale après un arrêt : hausse de charge en EWMA (E4)', () => {
  const base = coureur().filter((r) => !((r.date >= T0 + 10 * 7 * DAY && r.date < T0 + 12 * 7 * DAY) || (r.date >= T0 + 30 * 7 * DAY && r.date < T0 + 32 * 7 * DAY)));
  const R = base.map((r) => ((r.date >= T0 + 12 * 7 * DAY && r.date < T0 + 13 * 7 * DAY) || (r.date >= T0 + 32 * 7 * DAY && r.date < T0 + 33 * 7 * DAY) ? { ...r, km: r.km * 2, mov: r.mov * 2, splits: (r.splits || []).concat(r.splits || []) } : r));
  const B = bilan({ now: NOW, runs: R, vdotActuel: 50 });
  assert.ok(B.erreurs.some((e) => e.id === 'E4'), JSON.stringify(B.erreurs.map((e) => e.id)));
});

test('une sortie sans D+ reçu n’est pas jugée sur l’allure', () => {
  const R = coureur({ vifs: true }).map((r) => ({ ...r, asc: undefined, elev: 0 }));
  const B = bilan({ now: NOW, runs: R, vdotActuel: 50 });
  assert.equal(B.donnees.jugeables, 0);
  assert.ok(!B.erreurs.some((e) => e.id === 'E1' || e.id === 'E2'));
});

test('indice de polarisation (Treff 2019)', () => {
  assert.ok(Math.abs(indicePolarisation([0.8, 0.05, 0.15])! - Math.log10(0.8 / 0.05 * 0.15 * 100)) < 1e-9);
  assert.ok(indicePolarisation([0.77, 0.03, 0.2])! > 2);
  assert.ok(indicePolarisation([0.46, 0.35, 0.19])! < 2);
  assert.equal(indicePolarisation([0.3, 0.2, 0.5]), null);
  assert.equal(indicePolarisation([0.8, 0.2, 0]), 0);
});

test('Banister : le calage retrouve un modèle connu', () => {
  const charges = Array.from({ length: 300 }, (_, i) => ({ t: i * DAY, c: 50 + 30 * Math.sin(i / 20) + (i > 150 ? 20 : 0) }));
  const vrai = { p0: 40, k1: 0.004, k2: 0.008, tau1: 42, tau2: 7, perso: false, sigma: 0, r2: 1, points: [] };
  const pts = [60, 100, 140, 180, 220, 260, 290].map((d) => ({ date: d * DAY, vdot: perf(vrai, charges, d * DAY), label: '' }));
  const M = caler(charges, pts)!; assert.ok(Math.abs(M.k1 - 0.004) < 1e-6); assert.ok(M.r2 > 0.999);
  const Mp = calerPerso(charges, pts)!; assert.ok(Mp.r2 > 0.999); assert.equal(Mp.tau1, 42); assert.equal(Mp.tau2, 7);
});

test('affûtage idéal : quelques jours à 3 semaines, baisse franche, gain positif', () => {
  const M = { p0: 40, k1: 0.004, k2: 0.008, tau1: 42, tau2: 7, perso: false, sigma: 0, r2: 1, points: [] };
  const A = affutageIdeal(M, [60, 0, 80, 40, 0, 50, 120]);
  assert.ok(A.jours >= 4 && A.jours <= 21); assert.ok(A.baisse >= 0.3); assert.ok(A.gain > 0);
});

test('projection : modèle personnel quand les courses suivent la charge, sinon repères ; fourchette ordonnée', () => {
  const races = [60, 120, 180, 240, 300, 350].map((d) => T0 + d * DAY);
  const vd = (t: number) => 48 + 3 * (t - T0) / (364 * DAY);
  const B = bilan({ now: NOW, runs: coureur({ vd, races, pause: [40, 43] }), vdotActuel: 51, preuve: () => true });
  const P = B.projection!; assert.ok(P);
  for (const s of [P.avecActions.s12, P.avecActions.s24, P.sansChangement.s24]) assert.ok(s[0] <= s[1]);
  for (const x of P.temps) assert.ok(x.t24[0] <= x.t24[1] + 1);
  const peu = bilan({ now: NOW, runs: coureur({ pause: [40, 43] }), vdotActuel: 50, preuve: () => true });
  assert.equal(peu.projection!.methode, 'reperes'); assert.match(peu.projection!.raison!, /au moins 3/);
});

test('aucune donnée : pas d’erreur inventée, pas de projection', () => {
  const B = bilan({ now: NOW, runs: [], vdotActuel: null });
  assert.equal(B.erreurs.length, 0); assert.equal(B.profond.length, 0); assert.equal(B.projection, null); assert.equal(B.donnees.sorties, 0);
});
