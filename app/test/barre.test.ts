import test from 'node:test';
import assert from 'node:assert/strict';
import { barreSeance } from '../src/ui/debutant/barre.ts';
import { planDebutant } from '../src/core/beginner.ts';

test('Barre de séance : une part par bloc, de largeur proportionnelle, 100 % au total', () => {
  const s = planDebutant({ kind: '30min', niveau: 0, parSemaine: 3, debut: '2026-11-02' }).semaines[0].seances[0];
  const h = barreSeance(s);
  const w = [...h.matchAll(/style="width:([\d.]+)%/g)].map((m) => Number(m[1]));
  assert.equal(w.length, s.blocs.length);
  assert.ok(Math.abs(w.reduce((a, b) => a + b, 0) - 100) < 0.5);
  assert.equal([...h.matchAll(/class="bs-course"/g)].length, s.blocs.filter((b) => b.type === 'course').length);
});

test('Barre de séance : le test libre est marqué, une séance vide ne casse pas', () => {
  const p = planDebutant({ kind: '10k', niveau: 0, parSemaine: 3, debut: '2026-11-02' });
  const t = p.semaines[5].seances.find((s) => s.test)!;
  assert.match(barreSeance(t), /bs-libre/);
  assert.equal(barreSeance({ jour: 0, titre: 'x', blocs: [], minutes: 0 }), '');
});
