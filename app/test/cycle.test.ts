import test from 'node:test';
import assert from 'node:assert/strict';
import { analyseCycle, joursDifficiles, nettoyer, phaseDe, symptomesForts } from '../src/core/cycle.ts';

const T = Date.UTC(2026, 10, 1);
const iso = (x: number) => new Date(x).toISOString().slice(0, 10);
const D = 86400e3;

test('Cycle : durée médiane des cycles notés, jour et phase, prochaines règles', () => {
  const debuts = [T - 90 * D, T - 62 * D, T - 33 * D, T - 4 * D].map(iso);
  const e = analyseCycle({ debuts, symptomes: [] }, T);
  assert.equal(e.longueur, 29); assert.equal(e.jour, 5); assert.equal(e.phase, 'regles'); assert.equal(e.source, 'notes');
  assert.equal(e.prochaines[0], iso(T + 25 * D)); assert.equal(e.ovulation, iso(T + 11 * D)); assert.deepEqual(e.alertes, []);
  assert.equal(phaseDe(14, 28), 'ovulation'); assert.equal(phaseDe(8, 28), 'folliculaire'); assert.equal(phaseDe(20, 28), 'luteale');
});

test('Cycle : saisie en double ignorée, durée du bilan sans historique, contraception', () => {
  assert.deepEqual(nettoyer(['2026-10-01', '2026-10-03', 'x', '2026-10-30']), ['2026-10-01', '2026-10-30']);
  const e = analyseCycle({ debuts: [iso(T - 10 * D)], symptomes: [] }, T, 32);
  assert.equal(e.longueur, 32); assert.equal(e.source, 'bilan'); assert.equal(e.phase, 'folliculaire');
  const c = analyseCycle({ debuts: [iso(T - 10 * D)], symptomes: [], contraception: true }, T);
  assert.equal(c.phase, null); assert.equal(c.ovulation, null);
});

test('Cycle : retard, absence de plus de 90 jours, cycles hors repères ou irréguliers', () => {
  const r = analyseCycle({ debuts: [iso(T - 33 * D)], symptomes: [] }, T); assert.equal(r.retard, 6); assert.equal(r.phase, null);
  assert.ok(analyseCycle({ debuts: [iso(T - 100 * D)], symptomes: [] }, T).alertes.some((a) => a.id === 'absence'));
  assert.ok(analyseCycle({ debuts: [iso(T - 100 * D)], symptomes: [], contraception: true }, T).alertes.every((a) => a.id !== 'absence'));
  const court = analyseCycle({ debuts: [T - 60 * D, T - 40 * D, T - 20 * D, T].map(iso), symptomes: [] }, T); assert.ok(court.alertes.some((a) => a.id === 'court'));
  const irr = analyseCycle({ debuts: [T - 100 * D, T - 75 * D, T - 35 * D, T - 5 * D].map(iso), symptomes: [] }, T); assert.ok(irr.alertes.some((a) => a.id === 'irregulier'));
});

test('Cycle : jours difficiles prévus et symptômes forts', () => {
  const e = analyseCycle({ debuts: [iso(T - 56 * D), iso(T - 28 * D), iso(T - 10 * D)].slice(0, 2).concat(iso(T - 0 * D)), symptomes: [] }, T);
  const j = joursDifficiles(e, ['1', 'pre'], T);
  assert.ok(j.includes(iso(T))); assert.ok(j.includes(iso(T + 26 * D)) && j.includes(iso(T + 27 * D)) && j.includes(iso(T + 28 * D)));
  assert.deepEqual(symptomesForts({ debuts: [], symptomes: [{ date: iso(T), niveau: 3, types: ['crampes'] }, { date: iso(T - 3 * D), niveau: 3, types: [] }, { date: iso(T), niveau: 1, types: [] }] }, T), [iso(T)]);
});
