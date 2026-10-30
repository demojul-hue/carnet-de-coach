import test from 'node:test';
import assert from 'node:assert/strict';
import { choisirNiveau, type Perf } from '../src/core/niveau.ts';

const DAY = 86400000, now = Date.UTC(2026, 9, 30);
const il = (jours: number, vd: number): Perf => ({ date: now - jours * DAY, vd });
const stable = () => 40;                                  // charge d'entraînement inchangée
const baisse = (t: number) => (t < now - 30 * DAY ? 40 : 18); // la charge a chuté de plus de moitié depuis

test('Niveau : une performance des 90 derniers jours l’emporte si elle est la meilleure', () => {
  const r = choisirNiveau([il(10, 48), il(40, 46), il(200, 47)], now, stable, 40)!;
  assert.equal(r.vdot, 48); assert.equal(r.fenetre, 90); assert.equal(r.decote, 0);
});

test('Niveau : une bonne course d’il y a 14 semaines n’est pas oubliée quand l’entraînement continue (cas Inès : 40,5 au lieu de ~48)', () => {
  const r = choisirNiveau([il(5, 40.5), il(96, 48.3)], now, stable, 40)!;
  assert.equal(r.vdot, 48.3); assert.equal(r.decote, 0);
  assert.equal(r.perf.vd, 48.3); assert.equal(r.fenetre, 180);
});

test('Niveau : la décote est plus forte si la charge d’entraînement a nettement baissé', () => {
  const ok = choisirNiveau([il(180, 48)], now, stable, 40)!, mal = choisirNiveau([il(180, 48)], now, baisse, 18)!;
  assert.ok(mal.vdot < ok.vdot); assert.ok(mal.decote <= 0.15 && ok.decote <= 0.15);
});

test('Niveau : jamais au-dessus de la performance mesurée, jamais de décote avant 8 semaines', () => {
  const r = choisirNiveau([il(40, 50)], now, stable, 40)!; assert.equal(r.vdot, 50);
  for (const j of [100, 200, 300, 360]) { const x = choisirNiveau([il(j, 50)], now, baisse, 18)!; assert.ok(x.vdot <= 50 && x.vdot >= 50 * 0.85 - 1e-9, `${j} j : ${x.vdot}`); }
});

test('Niveau : au-delà de 12 mois, rien (la forme d’il y a un an ne dit rien d’aujourd’hui)', () => {
  assert.equal(choisirNiveau([il(400, 55)], now, stable, 40), null);
  assert.equal(choisirNiveau([], now, stable, 40), null);
});

test('Niveau : sans perf récente (90 j), on prend la meilleure des 180 jours avant de passer à la décote', () => {
  const r = choisirNiveau([il(120, 47)], now, stable, 40)!; assert.ok(r.vdot <= 47 && r.vdot > 46);
});

test('Niveau : valeurs invalides ignorées', () => {
  const r = choisirNiveau([{ date: NaN, vd: 50 }, { date: now - 5 * DAY, vd: NaN }, il(7, 44)], now, stable, 40)!; assert.equal(r.vdot, 44);
});

import { penteMax } from '../src/core/niveau.ts';

test('Progression : le plafond mensuel de la pente baisse avec le niveau (rendements décroissants)', () => {
  assert.equal(penteMax(30), 0.3); assert.equal(penteMax(40), 0.3);
  assert.ok(Math.abs(penteMax(50) - 0.2) < 1e-9); assert.equal(penteMax(60), 0.1); assert.equal(penteMax(70), 0.1);
  assert.equal(penteMax(NaN), 0.3);
});
