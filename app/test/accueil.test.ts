import test from 'node:test';
import assert from 'node:assert/strict';
import { casesAccueil } from '../src/core/accueil.ts';
import { SOURCES } from '../src/core/sources.ts';

const fmt = { n0: (v: number) => String(Math.round(v)), n1: (v: number) => v.toFixed(1) };
const full = { vdot: 52.3, tsb: 4, acwr: 1.1, ctl: 71, ctlPeak: 75, hrRest: 48, rhrDelta: 0, lv: { vPb: 53 }, lab: { decNow: 0.012 } };
const by = (A: Parameters<typeof casesAccueil>[0]) => Object.fromEntries(casesAccueil(A, fmt).map((c) => [c.id, c]));

test('Accueil : toujours six cases, dans l’ordre', () => {
  assert.deepEqual(casesAccueil(full, fmt).map((c) => c.id), ['fraicheur', 'forme', 'charge', 'coeur', 'jambes', 'niveau']);
  assert.equal(casesAccueil({ vdot: 40 }, fmt).length, 6);
});

test('Accueil : fraîcheur, mêmes seuils que la page détaillée', () => {
  assert.equal(by({ ...full, tsb: 4 }).fraicheur.etat, 'ok');
  assert.equal(by({ ...full, tsb: -20 }).fraicheur.etat, 'warn');
  assert.equal(by({ ...full, tsb: -35 }).fraicheur.etat, 'bad');
  assert.equal(by({ ...full, tsb: null }).fraicheur.etat, 'none');
});

test('Accueil : hausse de charge', () => {
  assert.equal(by({ ...full, acwr: 1.1 }).charge.etat, 'ok');
  assert.equal(by({ ...full, acwr: 1.4 }).charge.etat, 'warn');
  assert.equal(by({ ...full, acwr: 1.6 }).charge.etat, 'bad');
  const c = by({ ...full, acwr: null }).charge;
  assert.equal(c.etat, 'none'); assert.equal(c.valeur, '—');
});

test('Accueil : forme de fond comparée au pic de l’année', () => {
  assert.equal(by({ ...full, ctl: 71, ctlPeak: 75 }).forme.etat, 'ok');
  assert.equal(by({ ...full, ctl: 60, ctlPeak: 75 }).forme.etat, 'warn');
  assert.equal(by({ ...full, ctl: 40, ctlPeak: 75 }).forme.etat, 'bad');
  assert.equal(by({ ...full, ctl: null }).forme.etat, 'none');
});

test('Accueil : cœur au repos et jambes sans données → gris, valeur « — »', () => {
  const c = by({ vdot: 50 });
  assert.equal(c.coeur.etat, 'none'); assert.equal(c.coeur.valeur, '—');
  assert.equal(c.jambes.etat, 'none'); assert.equal(c.jambes.valeur, '—');
  assert.equal(by({ ...full, rhrDelta: 6 }).coeur.etat, 'warn');
  assert.equal(by({ ...full, lab: { decNow: 0.032 } }).jambes.etat, 'warn');
  assert.equal(by({ ...full, lab: { decNow: 0.08 } }).jambes.etat, 'bad');
});

test('Accueil : niveau comparé à ton meilleur', () => {
  assert.equal(by({ ...full, vdot: 52.3, lv: { vPb: 53 } }).niveau.etat, 'ok');
  assert.equal(by({ ...full, vdot: 45, lv: { vPb: 53 } }).niveau.etat, 'bad');
  assert.equal(by({ vdot: 50 }).niveau.etat, 'none');
});

test('Accueil : mots simples et sources connues', () => {
  const ids = new Set(SOURCES.map((s: { id: string }) => s.id));
  for (const c of casesAccueil(full, fmt)) {
    for (const t of [c.titre, c.dit, c.conseil]) assert.doesNotMatch(t, /VDOT|CTL|TSB|ACWR/, c.id);
    assert.ok(c.dit.length > 10 && c.conseil.length > 10 && c.detail.startsWith('d-'), c.id);
    assert.equal(c.point.length, 2);
    for (const s of c.src) assert.ok(ids.has(s), `${c.id} : ${s}`);
  }
});
