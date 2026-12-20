import test from 'node:test';
import assert from 'node:assert/strict';
import { dispo, VERDICT_TXT } from '../src/core/dispo.ts';
import { SOURCES } from '../src/core/sources.ts';

const s = (x: Parameters<typeof dispo>[0]) => dispo(x).score as number;

test('Disponibilité : frais et charge normale → prêt à courir', () => {
  const d = dispo({ tsb: 10, acwr: 1.0 });
  assert.ok((d.score as number) >= 70);
  assert.equal(d.verdict, 'pret');
});

test('Disponibilité : très fatigué → repos conseillé', () => {
  const d = dispo({ tsb: -30 });
  assert.ok((d.score as number) < 40);
  assert.equal(d.verdict, 'repos');
});

test('Disponibilité : la hausse de charge retire 10 puis 25 points', () => {
  const base = s({ tsb: 5, acwr: 1.0 });
  assert.equal(base - s({ tsb: 5, acwr: 1.4 }), 10);
  assert.equal(base - s({ tsb: 5, acwr: 1.6 }), 25);
});

test('Disponibilité : variabilité cardiaque basse −20, cœur au repos +5 bpm −10', () => {
  const base = s({ tsb: 5 });
  assert.equal(base - s({ tsb: 5, hrv: 'low' }), 20);
  assert.equal(base - s({ tsb: 5, rhrDelta: 6 }), 10);
  assert.equal(base - s({ tsb: 5, hrv: 'ok', rhrDelta: 2 }), 0);
});

test('Disponibilité : sans fraîcheur, pas de score ni de verdict inventé', () => {
  for (const tsb of [undefined, null, NaN, Infinity]) {
    const d = dispo({ tsb: tsb as number | null | undefined, acwr: 1 });
    assert.equal(d.score, null);
    assert.equal(d.verdict, 'inconnu');
  }
});

test('Disponibilité : le score reste entre 0 et 100', () => {
  for (const tsb of [1e9, -1e9]) {
    const v = s({ tsb, acwr: 9, hrv: 'low', rhrDelta: 50 });
    assert.ok(v >= 0 && v <= 100);
  }
  assert.equal(s({ tsb: 1e9 }), 100);
});

test('Disponibilité : sans montre, on le dit', () => {
  const d = dispo({ tsb: 0, acwr: 1 });
  assert.deepEqual(d.missing, ['hrv', 'rhr', 'sommeil', 'stress']);
  assert.deepEqual(d.used, ['tsb', 'acwr']);
  const w = dispo({ tsb: 0, acwr: 1, hrv: 'ok', rhrDelta: 0, sommeil: 'normal', stress: 'normal' });
  assert.deepEqual(w.missing, []);
  assert.deepEqual(w.used, ['tsb', 'acwr', 'hrv', 'rhr', 'sommeil', 'stress']);
});

test('Disponibilité : sources connues, gabbett2016 seulement si la charge compte', () => {
  const ids = new Set(SOURCES.map((x: { id: string }) => x.id));
  const a = dispo({ tsb: 0, acwr: 1, hrv: 'ok' });
  for (const id of a.src) assert.ok(ids.has(id), id);
  assert.ok(a.src.includes('banister1991') && a.src.includes('gabbett2016') && a.src.includes('plews2013'));
  assert.ok(!dispo({ tsb: 0 }).src.includes('gabbett2016'));
});

test('Disponibilité : chaque verdict a un titre et une phrase', () => {
  for (const v of ['pret', 'doucement', 'repos', 'inconnu'] as const) assert.ok(VERDICT_TXT[v].titre && VERDICT_TXT[v].phrase.length > 10);
  assert.equal(VERDICT_TXT.pret.titre, 'Prêt à courir');
});

test('Sortie du jour : comptée sur le jour local, plus de « prêt à courir » après', async () => {
  const { sortieDuJour, texteApres } = await import('../src/core/dispo.ts');
  const j0 = new Date(2026, 11, 5).getTime();
  const runs = [{ date: j0 - 3600e3, km: 8, mov: 2400 }, { date: j0 + 10 * 3600e3, km: 11, mov: 3300 }];
  assert.deepEqual(sortieDuJour(runs, j0), { km: 11, min: 55, n: 1 });
  assert.equal(sortieDuJour(runs, j0 + 864e5), null);
  for (const v of ['pret', 'doucement', 'repos'] as const) assert.equal(texteApres(v).titre, 'Séance faite');
});

test('Disponibilité : nuits courtes et stress au-dessus de l’habitude retirent des points, jamais le VDOT', () => {
  const base = dispo({ tsb: 0, acwr: 1, sommeil: 'normal', stress: 'normal' }).score!;
  assert.equal(dispo({ tsb: 0, acwr: 1, sommeil: 'persistant', stress: 'normal' }).score, base - 15);
  assert.equal(dispo({ tsb: 0, acwr: 1, sommeil: 'normal', stress: 'persistant' }).score, base - 10);
  assert.equal(dispo({ tsb: 0, acwr: 1, sommeil: 'isole', stress: 'normal' }).score, base);
});
