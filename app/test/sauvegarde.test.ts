import test from 'node:test';
import assert from 'node:assert/strict';
import { exporter, lire, plan } from '../src/core/sauvegarde.ts';

const LS = { 'coach-goals': '[{"dist":10000}]', 'coach-sync': '{"token":"secret"}', 'coach-hk': 'cle', 'carnet-session': 's', 'coach-wx-fc': '{}', 'coach-cycle': '{"on":true}', 'autre-appli': 'x' };

test('Sauvegarde : jamais les accès ni les caches, toujours le carnet', () => {
  const s = exporter(LS, { runs: [{ date: 1, km: 5 }], other: [] }, 1000);
  assert.deepEqual(Object.keys(s.ls), ['coach-cycle', 'coach-goals']);
  assert.doesNotMatch(JSON.stringify(s), /secret|"cle"/);
});

test('Restauration : fichier vérifié avant écriture', () => {
  const s = exporter(LS, { runs: [{ date: 1, km: 5 }, { date: 2, km: 8 }] }, 1000);
  const r = lire(JSON.stringify(s)); assert.ok(r.ok);
  if (r.ok) { assert.equal(r.resume.sorties, 2); assert.equal(r.resume.objectifs, 1); }
  assert.equal(lire('pas du json').ok, false);
  assert.equal(lire(JSON.stringify({ format: 'autre' })).ok, false);
  assert.equal(lire(JSON.stringify({ ...s, v: 99 })).ok, false);
  // une clé d'accès glissée dans le fichier n'est pas restaurée
  const pirate = lire(JSON.stringify({ ...s, ls: { ...s.ls, 'coach-sync': '{"token":"x"}', 'ailleurs': '1' } }));
  assert.ok(pirate.ok && !('coach-sync' in pirate.s.ls) && !('ailleurs' in pirate.s.ls));
});

test('Restauration : les données absentes de la sauvegarde sont effacées, les accès gardés', () => {
  const s = exporter({ 'coach-goals': '[]' }, null, 1);
  const p = plan(['coach-goals', 'coach-poids', 'coach-sync', 'coach-hk'], s);
  assert.deepEqual(p.effacer, ['coach-poids']); assert.deepEqual(p.ecrire, [['coach-goals', '[]']]);
});

test('Sauvegarde V2 : profil et test d’effort partent, jamais le code admin, la clé des retours ni la photo', () => {
  const s = exporter({ 'tempo-profil': '{"v":2}', 'tempo-test': '{}', 'tempo-admin': 'code', 'tempo-feedback-mes': 'k', 'tempo-photo': 'data:', 'coach-sync': 't' }, { runs: [] }, 1);
  assert.deepEqual(Object.keys(s.ls), ['tempo-profil', 'tempo-test']);
});
