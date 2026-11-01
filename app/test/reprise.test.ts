import test from 'node:test';
import assert from 'node:assert/strict';
import type { PlanLike } from '../src/core/reprise.ts';
import { etatReprise, appliquerReprise, semainesReprise, facteurReprise } from '../src/core/reprise.ts';
import { appliquerLieu, baisseVO2, facteurAllure, joursDecalage, resumeLieu } from '../src/core/altitude.ts';

const DAY = 86400e3; const T = Date.UTC(2026, 10, 2); // lundi
const E = (km: number) => ({ k: 'E' as const, title: 'Footing', det: `${km} km facile`, km, z: 'Z2' });
const Q = { k: 'Q' as const, title: 'Seuil', det: '2 km d’échauffement, 4 × 5 min à 4:30/km, récup. 1 min', km: 10, z: 'Z4' };
const L = { k: 'L' as const, title: 'Sortie longue', det: '20 km', km: 20, z: 'Z2' };
const X = { k: 'X' as const, title: 'Repos', det: '', km: 0, z: '' };
const plan = (): PlanLike => ({ W: [{ t: T, days: [E(8), Q, E(10), X, E(8), X, L], total: 64 }, { t: T + 7 * DAY, days: [E(8), Q, E(10), X, E(8), X, L], total: 64 }] });

test('Reprise : durée selon la pause, de 50 à 90 % du volume', () => {
  assert.equal(semainesReprise(10), 0); assert.equal(semainesReprise(20), 2); assert.equal(semainesReprise(40), 3); assert.equal(semainesReprise(90), 4);
  assert.equal(facteurReprise(0, 3), 0.5); assert.equal(facteurReprise(2, 3), 0.9);
});

test('Reprise : pause en cours puis pause terminée', () => {
  const e = etatReprise([T - 30 * DAY, T - 25 * DAY], T);
  assert.equal(e.mode, 'reprise'); assert.equal(e.semaines, 2); assert.equal(e.facteur, 0.5);
  const fini = etatReprise([T - 60 * DAY, T - 18 * DAY, T - 12 * DAY, T - 6 * DAY, T - 2 * DAY], T);
  assert.equal(fini.mode, 'reprise', 'pause de 42 j terminée il y a 18 jours : semaine 3 sur 3');
  assert.equal(etatReprise([T - 60 * DAY, T - 22 * DAY, T - 15 * DAY, T - 8 * DAY, T - 2 * DAY], T).mode, 'normal', 'reprise de 3 semaines terminée'); assert.equal(fini.semaine, 2);
  assert.equal(etatReprise([T - 3 * DAY, T - DAY], T).mode, 'normal');
});

test('Reprise : plus de séance dure, volume réduit, raison et sources', () => {
  const r = appliquerReprise(plan(), etatReprise([T - 30 * DAY], T), T);
  const w = r.plan.W[0].days;
  assert.equal(w[1].k, 'E'); assert.equal(w[1].km, 5); assert.equal(w[6].title, 'Sortie longue raccourcie'); assert.equal(w[6].km, 10);
  assert.match(w[0].adj![0].reason, /Reprise après 30 jours/); assert.deepEqual(w[0].adj![0].src, ['mujika2000', 'nielsen2014']);
  assert.equal(r.plan.W[1].days[1].km, 7, 'pause de 30 j : 3 semaines, la 2e à 70 %');
  assert.ok(r.log.length >= 8);
});

test('Douleur : footings à 70 %, arrêt de la course à 5 sur 10, oubliée après 28 jours', () => {
  const d = { date: '2026-11-01', zone: 'genou', niveau: 3 };
  const r = appliquerReprise(plan(), etatReprise([T - DAY], T, d), T);
  assert.equal(r.plan.W[0].days[1].title, 'Footing'); assert.equal(r.plan.W[0].days[1].km, 7);
  const a = appliquerReprise(plan(), etatReprise([T - DAY], T, { ...d, niveau: 6 }), T);
  assert.equal(a.plan.W[0].days[0].k, 'X'); assert.equal(a.plan.W[0].days[0].title, 'Pas de course');
  const vieille = etatReprise([T - DAY], T, { ...d, date: '2026-09-01' }); assert.equal(vieille.mode, 'normal'); assert.equal(vieille.perimee, true);
});

test('Altitude : Katmandou (1400 m) allonge les allures des séances dures', () => {
  assert.equal(baisseVO2(800), 0); assert.ok(Math.abs(baisseVO2(1400) - 0.0693) < 1e-3); assert.ok(Math.abs(facteurAllure(1400) - 1.052) < 1e-3);
  const r = appliquerLieu(plan(), { alt: 1400, depuis: T - 20 * DAY }, T);
  assert.match(r.plan.W[0].days[1].det, /4:44\/km/); assert.equal(r.plan.W[0].days[1].adj![0].rule, 'altitude');
  assert.equal(r.plan.W[0].days[0].adj, undefined, 'footing inchangé');
});

test('Altitude : acclimatation au-dessus de 2000 m, décalage horaire', () => {
  const r = appliquerLieu(plan(), { alt: 2800, depuis: T - DAY }, T);
  assert.equal(r.plan.W[0].days[1].k, 'E'); assert.equal(r.plan.W[0].days[0].km, 6.4);
  assert.match(resumeLieu({ alt: 2800, depuis: T - DAY }, T)!.texte.join(' '), /encore 4 jours/);
  assert.equal(joursDecalage(4.75), 3); assert.equal(joursDecalage(2), 0);
  const v = appliquerLieu(plan(), { alt: 50, depuis: null, tz: { h: 4.75, depuis: T - DAY } }, T);
  assert.equal(v.plan.W[0].days[1].title, 'Footing'); assert.equal(v.plan.W[0].days[1].adj![0].rule, 'voyage');
  assert.equal(resumeLieu({ alt: 50, depuis: null }, T), null);
});
