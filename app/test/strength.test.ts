import test from 'node:test';
import assert from 'node:assert/strict';
import { EXERCISES, EX, SESSION_KEYS, buildSession, sessionKeyFor, figureSvg, figureJoints } from '../src/core/strength.ts';
import { SOURCES } from '../src/core/sources.ts';

test('Renforcement : chaque exercice est complet et ses sources existent', () => {
  const ids = new Set(SOURCES.map((s: { id: string }) => s.id));
  assert.equal(EXERCISES.length, new Set(EXERCISES.map((e) => e.id)).size, 'identifiants uniques');
  for (const e of EXERCISES) {
    assert.ok(e.how.length >= 3 && e.why.length > 20 && e.muscles, e.id);
    for (const s of e.src) assert.ok(ids.has(s), `${e.id} : source ${s} inconnue`);
  }
});

test('Renforcement : le matériel et le niveau choisissent la bonne variante', () => {
  const salle = buildSession('spec-A', 2, 2), haltères = buildSession('spec-A', 1, 1), rien = buildSession('spec-A', 0, 1);
  assert.equal(salle.items[0].ex.id, 'squat-barre'); assert.equal(salle.items[0].dose, '4 × 4 à 6');
  assert.equal(haltères.items[0].ex.id, 'squat-goblet', 'débutant : pas de barre même en salle');
  assert.equal(rien.items[0].ex.id, 'squat-pdc'); assert.equal(rien.items[0].dose, '4 × 12 lentes', 'sans charge : plus de répétitions, descente lente');
  assert.match(rien.load, /Sans matériel/);
  for (const k of SESSION_KEYS) for (const eq of [0, 1, 2] as const) for (const lv of [1, 2] as const) {
    const its = buildSession(k, eq, lv).items;
    assert.equal(new Set(its.map((i) => i.ex.id)).size, its.length, `${k} : exercice en double`);
    assert.ok(its.length >= 3, `${k} : séance trop courte`);
    for (const it of its) { assert.ok(it.ex.eq <= eq, `${k} : ${it.ex.id} demande plus de matériel`); assert.ok(it.ex.level <= lv, `${k} : ${it.ex.id} trop difficile`); }
  }
});

test('Renforcement : séances selon la phase du plan', () => {
  assert.equal(sessionKeyFor('développement', 0, null), 'base-A'); assert.equal(sessionKeyFor('développement', 1, null), 'base-B');
  assert.equal(sessionKeyFor('spécifique', 1, 40), 'spec-B');
  assert.equal(sessionKeyFor('affûtage', 0, 9), 'taper'); assert.equal(sessionKeyFor('affûtage', 0, 3), null, 'pas à moins de 4 jours de la course');
  assert.equal(sessionKeyFor('course', 0, 2), null); assert.equal(sessionKeyFor('récup', 0, null), null);
});

test('Renforcement : illustrations — personnage dans le cadre, SVG animé ou immobile', () => {
  for (const e of EXERCISES) for (const p of e.poses) {
    const J = figureJoints(e, p);
    for (const [k, [x, y]] of Object.entries(J)) assert.ok(x >= -2 && x <= 102 && y >= -3 && y <= 100, `${e.id} : ${k} hors cadre (${x.toFixed(0)}, ${y.toFixed(0)})`);
  }
  const svg = figureSvg(EX['squat-goblet'], 100, true);
  assert.match(svg, /^<svg[^>]+viewBox="0 -8 100 108"/); assert.match(svg, /<animate /);
  assert.doesNotMatch(figureSvg(EX['squat-goblet'], 100, false), /<animate /, 'immobile si animations réduites');
  assert.equal((svg.match(/<line [^>]*[^/]>/g) || []).length, (svg.match(/<\/line>/g) || []).length, 'balises équilibrées');
});
