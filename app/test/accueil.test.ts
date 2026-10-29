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
  assert.equal(by({ ...full, lab: { decNow: 0.06 } }).jambes.etat, 'warn');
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

import { readFileSync } from 'node:fs';
import { TEXTES, entreesAccueil } from '../src/core/accueil.ts';
import { VERDICT_TXT } from '../src/core/dispo.ts';

test('Accueil : une semaine très légère n’est pas « comme d’habitude »', () => {
  const c = by({ ...full, acwr: 0.5 }).charge;
  assert.equal(c.etat, 'ok');
  assert.match(c.dit, /moins que d’habitude/);
});

test('Accueil : jambes, même seuil que le reste de l’appli (5 %)', () => {
  assert.equal(by({ ...full, lab: { decNow: 0.04 } }).jambes.etat, 'ok');
  assert.equal(by({ ...full, lab: { decNow: 0.06 } }).jambes.etat, 'warn');
  assert.equal(by({ ...full, lab: { decNow: 0.09 } }).jambes.etat, 'bad');
});

test('Accueil : les seuils propres au carnet sont marqués comme estimations', () => {
  const c = by(full);
  for (const id of ['forme', 'coeur', 'jambes', 'niveau']) assert.equal(c[id].estime, true, id);
  for (const id of ['fraicheur', 'charge']) assert.equal(c[id].estime, false, id);
});

test('Accueil : la fraîcheur de l’accueil est celle de la page Détails (la veille)', () => {
  const pmc = Array.from({ length: 60 }, () => ({}));
  const e = entreesAccueil({ vdot: 50, tsb: -12, ctl: 70, ctlPeak: 75, pmc }, { tsb: -25, acwr: 1.0 });
  assert.equal(e.accueil.tsb, -12);
  assert.equal(e.dispo.tsb, -12);
});

test('Accueil : moins de 42 jours de charge, ni verdict ni cases de charge (le modèle démarre à zéro)', () => {
  const pmc = Array.from({ length: 35 }, () => ({}));
  const e = entreesAccueil({ vdot: 50, tsb: -25, ctl: 30, ctlPeak: 30, pmc }, { tsb: -25, acwr: 1.0 });
  assert.equal(e.dispo.tsb, null);
  assert.equal(e.accueil.tsb, null); assert.equal(e.accueil.acwr, null); assert.equal(e.accueil.ctl, null);
  const none = entreesAccueil({ vdot: 50, tsb: 3, pmc: Array.from({ length: 60 }, () => ({})) }, {});
  assert.equal(none.dispo.tsb, null, 'sans fraîcheur calculée par adapt, pas de verdict');
});

test('Accueil : toutes les phrases ont une traduction EN et PT', () => {
  const dict = (l: string) => JSON.parse(readFileSync(new URL(`../../i18n/${l}.json`, import.meta.url), 'utf8')) as Record<string, string>;
  const phrases = new Set<string>();
  for (const etats of Object.values(TEXTES)) for (const [a, b] of Object.values(etats)) { phrases.add(a); phrases.add(b); }
  for (const v of Object.values(VERDICT_TXT)) { phrases.add(v.titre); phrases.add(v.phrase); }
  for (const l of ['en', 'pt']) { const d = dict(l); for (const p of phrases) assert.ok(p in d, `${l} : « ${p} » sans traduction`); }
});
