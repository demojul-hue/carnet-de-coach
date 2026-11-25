import test from 'node:test';
import assert from 'node:assert/strict';
import { ECHELLE, etageDepart, planDebutant, semaineDe, consigne, OBJECTIFS, type Pref } from '../src/core/beginner.ts';

const lundi = '2026-11-02'; // un lundi
const P = (o: Partial<Pref> = {}): Pref => ({ kind: '30min', niveau: 0, parSemaine: 3, debut: lundi, ...o });

test('Débutant : étage de départ selon ce que tu sais courir sans t’arrêter', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map((n) => etageDepart(n as 0)), [0, 2, 3, 5, 7]);
});

test('Débutant : l’échelle va de la course-marche à la course continue, de plus en plus dure', () => {
  assert.equal(ECHELLE[0].course, 1); assert.equal(ECHELLE[0].marche, 2);
  const cont = ECHELLE.filter((e) => e.marche === 0);
  assert.deepEqual(cont.map((e) => e.course), [20, 25, 30, 35, 40, 45, 50, 60]);
});

test('Débutant : durée du plan depuis zéro — 30 min en 10 semaines, 5 km en 11, 10 km en 17', () => {
  assert.equal(planDebutant(P()).semaines.length, 10);
  assert.equal(planDebutant(P({ kind: '5k' })).semaines.length, 11);
  assert.equal(planDebutant(P({ kind: '10k' })).semaines.length, 17);
});

test('Débutant : la première semaine est très douce, la dernière atteint l’objectif', () => {
  const p = planDebutant(P());
  assert.equal(p.semaines[0].etage, 0);
  const fin = p.semaines[p.semaines.length - 1];
  assert.equal(fin.etage, OBJECTIFS['30min'].cible);
  assert.ok(fin.seances.some((s) => s.blocs.some((b) => b.type === 'course' && b.min === 30)));
});

test('Débutant : jamais plus d’un étage de plus par semaine ; une semaine allégée toutes les 4 semaines', () => {
  const p = planDebutant(P({ kind: '10k' }));
  for (let i = 1; i < p.semaines.length; i++) assert.ok(p.semaines[i].etage - p.semaines[i - 1].etage <= 1, `semaine ${i}`);
  for (const i of [3, 7, 11]) {
    assert.equal(p.semaines[i].type, 'allegee', `semaine ${i + 1}`);
    assert.equal(p.semaines[i].etage, p.semaines[i - 1].etage);
    assert.ok(p.semaines[i].minutes < p.semaines[i - 1].minutes);
  }
});

test('Débutant : un petit test toutes les 6 semaines', () => {
  const p = planDebutant(P({ kind: '10k' }));
  for (const i of [5, 12]) assert.ok(p.semaines[i].seances.some((s) => s.test), `semaine ${i + 1}`);
  assert.ok(!p.semaines[11].seances.some((s) => s.test), 'pas de test pendant une semaine allégée');
  assert.ok(!p.semaines[0].seances.some((s) => s.test));
});

test('Débutant : au moins un jour de repos entre deux séances, 2 ou 3 par semaine', () => {
  for (const n of [2, 3] as const) {
    const p = planDebutant(P({ parSemaine: n }));
    for (const w of p.semaines) {
      assert.equal(w.seances.length, n);
      const j = w.seances.map((s) => s.jour);
      for (let k = 1; k < j.length; k++) assert.ok(j[k] - j[k - 1] >= 2, `jours ${j}`);
      assert.ok(j[0] + 7 - j[j.length - 1] >= 2, 'entre la dernière séance et la première de la semaine suivante');
    }
  }
});

test('Débutant : déjà plus de 30 min sans s’arrêter, objectif 30 min : on entretient', () => {
  const p = planDebutant(P({ niveau: 4 }));
  assert.equal(p.atteint, true); assert.equal(p.semaines.length, 4);
});

test('Débutant : la semaine d’une date, et rien hors du plan', () => {
  const p = planDebutant(P());
  const t0 = Date.parse(lundi + 'T00:00:00Z');
  assert.equal(semaineDe(p, t0 + 3 * 86400000)!.i, 0);
  assert.equal(semaineDe(p, t0 + 8 * 86400000)!.i, 1);
  assert.equal(semaineDe(p, t0 - 86400000), null);
  assert.equal(semaineDe(p, t0 + 400 * 86400000), null);
});

test('Débutant : un début en milieu de semaine commence le lundi de cette semaine', () => {
  const p = planDebutant(P({ debut: '2026-11-05' }));
  assert.equal(p.semaines[0].t, Date.parse('2026-11-02T00:00:00Z'));
});

test('Débutant : refaire une semaine la répète sans avancer', () => {
  const p = planDebutant(P({ repetes: [2] }));
  assert.equal(p.semaines.length, 11);
  assert.equal(p.semaines[3].etage, p.semaines[2].etage);
  assert.equal(p.semaines[3].type, 'repetee');
  assert.equal(p.semaines[3].base, 2); assert.equal(p.semaines[4].base, 3);
});

test('Débutant : minutes cohérentes, consignes lisibles, jamais de NaN', () => {
  for (const kind of ['30min', '5k', '10k', 'forme', 'regul'] as const) for (const niveau of [0, 1, 2, 3, 4] as const) {
    const p = planDebutant(P({ kind, niveau }));
    assert.ok(p.semaines.length >= 4);
    for (const w of p.semaines) for (const s of w.seances) {
      assert.equal(s.minutes, s.blocs.reduce((a, b) => a + b.min, 0));
      const c = consigne(s); assert.ok(c.length > 10 && !/NaN|undefined/.test(c), c);
    }
  }
});

import { normaliserProg } from '../src/core/beginner.ts';

test('Débutant : une préférence enregistrée est vérifiée avant usage', () => {
  const ok = normaliserProg({ kind: '5k', niveau: 2, parSemaine: 2, debut: '2026-11-02', repetes: [1, 1, -3, 'x', 4.5, 2], prenom: '  Léa  ' });
  assert.deepEqual(ok, { kind: '5k', niveau: 2, parSemaine: 2, debut: '2026-11-02', repetes: [1, 2], prenom: 'Léa' });
  for (const bad of [null, undefined, 3, 'x', {}, { kind: 'marathon', niveau: 0, parSemaine: 3, debut: '2026-11-02' }, { kind: '30min', niveau: 9, parSemaine: 3, debut: '2026-11-02' },
    { kind: '30min', niveau: 0, parSemaine: 5, debut: '2026-11-02' }, { kind: '30min', niveau: 0, parSemaine: 3, debut: 'demain' }]) assert.equal(normaliserProg(bad), null);
  assert.deepEqual(normaliserProg({ kind: '30min', niveau: 0, parSemaine: 3, debut: '2026-11-02' })!.repetes, []);
});

test('Débutant : jours choisis, jamais deux jours de suite', async () => {
  const { joursValides, planDebutant, normaliserProg } = await import('../src/core/beginner.ts');
  assert.deepEqual(joursValides([3, 1], 2), [1, 3]);
  assert.equal(joursValides([1, 2], 2), null); assert.equal(joursValides([0, 6], 2), null, 'dimanche puis lundi'); assert.equal(joursValides([0, 2, 4], 2), null);
  assert.deepEqual(joursValides([0, 2, 4], 3), [0, 2, 4]);
  const p = planDebutant({ kind: '5k', niveau: 1, parSemaine: 3, debut: '2026-11-02', jours: [1, 3, 5] });
  assert.deepEqual(p.semaines[0].seances.map((x) => x.jour), [1, 3, 5]);
  assert.deepEqual(normaliserProg({ kind: '5k', niveau: 1, parSemaine: 2, debut: '2026-11-02', jours: [2, 6] })!.jours, [2, 6]);
  assert.equal(normaliserProg({ kind: '5k', niveau: 1, parSemaine: 2, debut: '2026-11-02', jours: [2, 3] })!.jours, undefined);
});

test('débutant : objectif sur une distance libre (15 km, 20 km)', async () => {
  const { objectifDe, planDebutant, normaliserProg } = await import('../src/core/beginner.ts');
  assert.equal(objectifDe({ kind: '5k' }).titre, 'Finir mon premier 5 km');
  const o15 = objectifDe({ kind: 'dist', km: 15 }); assert.equal(o15.titre, 'Finir un 15 km'); assert.equal(o15.cible, 12); // ≈ 112 min, plafonné à 60 min
  assert.equal(objectifDe({ kind: 'dist', km: 4 }).cible, 7); // 30 min de course continue
  const p = planDebutant({ kind: 'dist', km: 20, niveau: 1, parSemaine: 3, debut: '2026-11-23' });
  assert.ok(p.semaines.length >= 10 && p.cible === 12);
  assert.equal(normaliserProg({ kind: 'dist', niveau: 1, parSemaine: 3, debut: '2026-11-23', repetes: [] }), null);
  assert.equal(normaliserProg({ kind: 'dist', km: 20, niveau: 1, parSemaine: 3, debut: '2026-11-23', repetes: [] })?.km, 20);
});
