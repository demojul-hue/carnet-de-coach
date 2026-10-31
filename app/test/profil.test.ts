import test from 'node:test';
import assert from 'node:assert/strict';
import { pagesCachees, profilDe, zonesPuissance, zonesNatation, wkg, allure100 } from '../src/core/profil.ts';

test('Profil : choix, puis bilan, puis sport de l’objectif ; coureur par défaut', () => {
  assert.equal(profilDe('nageur', 'coureur', { kind: 'bike' }), 'nageur');
  assert.equal(profilDe(null, 'cycliste', { kind: 'tri' }), 'cycliste');
  assert.equal(profilDe(undefined, undefined, { kind: 'tri' }), 'triathlete');
  assert.equal(profilDe('n’importe quoi', null, null), 'coureur');
});

test('Profil : pas de VDOT, VMA ni projections de course pour un nageur ou un rouleur', () => {
  for (const p of ['cycliste', 'nageur'] as const) for (const t of ['reference', 'projections', 'labo', 'stats']) assert.ok(pagesCachees(p).includes(t), `${p} ${t}`);
  assert.deepEqual(pagesCachees('triathlete'), []); assert.deepEqual(pagesCachees('coureur'), ['sport']);
});

test('Profil : zones de puissance, de natation, W/kg et allure au 100 m', () => {
  const z = zonesPuissance(250); assert.deepEqual(z[1], { nom: 'Endurance', de: 140, a: 188 }); assert.equal(z[3].de, 228); assert.equal(z[6].a, null);
  const n = zonesNatation(100); assert.equal(n[3].nom, 'Seuil (CSS)'); assert.equal(n[3].rapide, 98); assert.equal(n[3].lent, 103);
  assert.equal(wkg(250, 70), 3.57); assert.equal(wkg(null, 70), null);
  assert.equal(allure100(1800, 2), 90);
});

test('Illustrations : chaque recette a un dessin de sa famille', async () => {
  const { RECIPES } = await import('../src/core/foods.ts');
  const { familleDe, platSvg, FAMILLES } = await import('../src/ui/nutrition/plats.ts');
  const used = new Set(RECIPES.map((r) => familleDe(r.name))); assert.ok(used.size >= 15, `${used.size} familles utilisées`);
  assert.equal(familleDe('Pâtes au thon et à la tomate'), 'pates'); assert.equal(familleDe('Saumon, patate douce et épinards'), 'poisson'); assert.equal(familleDe('Smoothie de récupération'), 'verre');
  for (const f of FAMILLES) assert.match(platSvg(f), /^<svg[^>]*aria-hidden="true"/);
});
