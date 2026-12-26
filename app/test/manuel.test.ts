import test from 'node:test';
import assert from 'node:assert/strict';
import { lireSaisie, sansDoublon } from '../src/core/manuel.ts';
import { plafonner } from '../src/core/dispo.ts';
import { phraseSemaine } from '../src/core/phrasesemaine.ts';

const now = new Date(2026, 11, 26, 9, 30).getTime();
test('Sortie à la main : durée obligatoire, distance facultative, virgule acceptée', () => {
  const a: any = lireSaisie({ jour: '2026-12-25', min: '32', km: '5,2', rpe: 2 }, now);
  assert.equal(a.sortie.min, 32); assert.equal(a.sortie.km, 5.2); assert.equal(a.sortie.rpe, 2);
  assert.equal(new Date(a.sortie.date).getDate(), 25);
  assert.equal((lireSaisie({ jour: '2026-12-25', min: 30, km: '' }, now) as any).sortie.km, null);
});
test('Sortie à la main : jamais dans le futur, saisies impossibles refusées', () => {
  assert.ok((lireSaisie({ jour: '2026-12-26', min: 30 }, now) as any).sortie.date <= now);
  for (const x of [{ jour: '2026-12-27', min: 30 }, { jour: '', min: 30 }, { jour: '2026-12-25', min: '' }, { jour: '2026-12-25', min: 'abc' }, { jour: '2026-12-25', min: 30, km: 'x' }, { jour: '2026-12-25', min: 30, km: 52 }, { jour: '2020-01-01', min: 30 }])
    assert.ok('erreur' in lireSaisie(x, now), JSON.stringify(x));
});
test('Sortie à la main : remplacée par la même sortie mesurée, gardée à côté d’une autre', () => {
  const m = [{ id: 'a', date: now, min: 30, km: 5, rpe: null }, { id: 'b', date: now, min: 30, km: null, rpe: null }];
  assert.deepEqual(sansDoublon(m, [{ date: now - 36e5, km: 5.1, mov: 1830 }]), []);
  assert.equal(sansDoublon(m, [{ date: now - 36e5, km: 12, mov: 4000 }]).length, 2);
  assert.equal(sansDoublon(m, [{ date: now - 864e5, km: 5, mov: 1800 }]).length, 2);
  assert.deepEqual(sansDoublon(undefined, []), []);
});
test('Disponibilité : plafonnée par l’avis médical, la douleur et l’arrêt, sinon intacte', () => {
  assert.equal(plafonner(100, {}), null);
  assert.equal(plafonner(100, { medical: true })!.verdict, 'repos');
  const d = plafonner(100, { raison: 'Douleur au genou à 7/10 : pas de course aujourd’hui.', sansCourse: true })!;
  assert.equal(d.titre, 'Pas de course'); assert.equal(d.score, 30);
  assert.equal(plafonner(100, { raison: 'Fatigue déclarée : séance raccourcie.' }), null);
  const a = plafonner(100, { reprise: { mode: 'reprise', pause: 27, semaine: 0, semaines: 2, enCours: true } })!;
  assert.ok(a.score < 70 && a.verdict === 'doucement' && /27 jours/.test(a.phrase));
  assert.equal(plafonner(20, { reprise: { mode: 'reprise', pause: 27, semaine: 0, semaines: 2, enCours: true } })!.score, 20);
});
test('Phrase du coach : ne parle que de ce qui est prévu', () => {
  const j = (f: string, x: any = {}) => ({ f, km: f === 'r' ? 0 : 5, ...x });
  const facile = [j('e'), j('r'), j('e'), j('r'), j('e'), j('r'), j('r')];
  assert.match(phraseSemaine(facile), /Que du facile/);
  assert.doesNotMatch(phraseSemaine(facile), /VO2|seuil|marathon/i);
  assert.match(phraseSemaine([j('q'), j('e'), j('l')]), /Une séance de qualité et une sortie longue/);
  assert.match(phraseSemaine([j('e'), j('race')], { affutage: true }), /Semaine de course/);
  assert.match(phraseSemaine(facile, { medical: true }), /médecin/);
  assert.match(phraseSemaine([j('e', { spec: { seq: [{ k: 'walk' }] } })]), /marche/);
  assert.match(phraseSemaine([j('e', { manual: true }), j('q', { st: 'miss' })], { passee: true }), /1 séance faite sur 2/);
});
