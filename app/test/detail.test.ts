import test from 'node:test';
import assert from 'node:assert/strict';
import { detailSeance, duree, allure } from '../src/core/detail.ts';

test('Détail : durées et allures au format de la montre', () => {
  assert.equal(duree(315.7, true), '5:15,7');
  assert.equal(duree(35.6, true), '0:35,6');
  assert.equal(duree(3723), '1:02:03');
  assert.equal(allure(315.7, 1000), '5:16');
  assert.equal(allure(46.3, 200), '3:52');
  assert.equal(allure(10, 0), '—');
});

test('Détail : les tours de la montre, avec les répétitions rapides repérées', () => {
  // la séance de la capture : 4 × 1 km d'échauffement, puis 200 m rapides / 200 m lents
  const laps = [[315.7, 1000], [302.2, 1000], [308.5, 1000], [293.2, 1000], [35.6, 40], [43.1, 210], [90.7, 200], [46.3, 200], [92, 200], [46.6, 200], [92.2, 200]].map(([t, d]) => ({ t, d, hr: 150 }));
  const D = detailSeance({ name: 'Running', date: 0, km: 5.65, mov: 1666, hrAvg: 151, laps });
  assert.equal(D.source, 'tours');
  assert.equal(D.tours.length, 11);
  assert.deepEqual([D.tours[0].temps, D.tours[0].dist, D.tours[0].allure, D.tours[0].fc], ['5:15,7', '1,00', '5:16', '150']);
  assert.deepEqual(D.tours.filter((t) => t.rapide).map((t) => t.n), [6, 8, 10]);
  assert.ok(D.resume.some(([k, v]) => k === 'Cardio moyen' && v === '151 bpm'));
});

test('Détail : sans tours, les temps au kilomètre ; sans rien, aucune valeur inventée', () => {
  const D = detailSeance({ date: 0, km: 3, mov: 900, splits: [300, 290, 310] });
  assert.equal(D.source, 'km');
  assert.deepEqual(D.km.map((k) => k.ecart), [0, -10, 10]);
  const E = detailSeance({ date: 0 });
  assert.equal(E.source, 'aucun'); assert.equal(E.resume.length, 0);
});

test('Allures : 239,6 s/km s’écrit 4:00, jamais 3:60', async () => {
  const { allure: a2 } = await import('../src/core/guide.ts');
  assert.equal(a2(239.6), '4:00'); assert.equal(a2(239.4), '3:59');
  assert.equal(allure(239.6, 1000), '4:00');
});
