import test from 'node:test';
import assert from 'node:assert/strict';
import { nettoyer, controle, zones, zonesDeduites, zonesAllure, lireAllure, lire, pourMoteur, allureTxt } from '../src/core/testeffort.ts';
import { SOURCES } from '../src/core/sources.ts';

const T = nettoyer({ hrMax: 192, hrRest: 48, vt1: 152, vt2: 174, paceVt1: '5:00', paceVt2: '4:05', vma: 17.5 });

test('Test d\'effort : allures saisies en m:ss', () => {
  assert.equal(lireAllure('4:35'), 275);
  assert.equal(lireAllure("4'35"), 275);
  assert.equal(lireAllure('4:75'), null);
  assert.equal(lireAllure('0:50'), null);
  assert.equal(allureTxt(275), '4:35');
});

test('Test d\'effort : valeurs hors bornes écartées', () => {
  const t = nettoyer({ hrMax: 300, hrRest: '52', vma: '16,5' });
  assert.equal(t.hrMax, null);
  assert.equal(t.hrRest, 52);
  assert.equal(t.vma, 16.5);
});

test('Test d\'effort : un test cohérent passe les contrôles et va au moteur', () => {
  assert.deepEqual(controle(T), []);
  assert.ok(pourMoteur(T));
});

test('Test d\'effort : seuils inversés signalés, rien n\'est envoyé au moteur', () => {
  const t = nettoyer({ ...T, vt1: 180, vt2: 170, paceVt1: 240, paceVt2: 250 });
  const m = controle(t);
  assert.ok(m.some((x) => /SV1 doit être plus bas/.test(x)));
  assert.ok(m.some((x) => /allure à SV1/.test(x)));
  assert.equal(pourMoteur(t), null);
});

test('Test d\'effort : zones bornées par SV1 et SV2', () => {
  const z = zonesDeduites(T)!;
  assert.equal(z[1], 152);
  assert.equal(z[2], 174);
  assert.ok(z[0] < 152 && z[3] > 174 && z[3] < 192);
  assert.equal(zones(T)!.main, false);
});

test('Test d\'effort : zones corrigées à la main prioritaires', () => {
  const t = nettoyer({ ...T, zones: [135, 150, 172, 182] });
  assert.deepEqual(zones(t), { bornes: [135, 150, 172, 182], main: true });
  const mauvais = nettoyer({ ...T, zones: [150, 140, 172, 182] });
  assert.equal(zones(mauvais)!.main, false);
  assert.ok(controle(mauvais).length);
});

test('Test d\'effort : allures par zone, de la plus lente à la plus rapide', () => {
  const p = zonesAllure(T)!;
  assert.equal(p.length, 5);
  for (let i = 1; i < 5; i++) assert.ok(p[i][0] <= p[i - 1][0]);
  assert.ok(Math.abs(p[4][1] - 3600 / 17.5) < 0.01);
});

test('Test d\'effort : l\'ancienne FC max saisie (tempo-fcmax) est reprise', () => {
  const t = lire((k) => (k === 'tempo-fcmax' ? '188' : null));
  assert.equal(t!.hrMax, 188);
  assert.equal(lire(() => null), null);
});

test('Test d\'effort : source citée', () => {
  assert.ok(SOURCES.some((s: any) => s.id === 'seiler2010'));
});
