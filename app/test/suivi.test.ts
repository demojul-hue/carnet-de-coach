import test from 'node:test';
import assert from 'node:assert/strict';
import { planDebutant } from '../src/core/beginner.ts';
import { suivi, type Sortie } from '../src/core/suivi.ts';

const plan = planDebutant({ kind: '30min', niveau: 0, parSemaine: 3, debut: '2026-11-02' });
const at = (iso: string) => Date.parse(iso + 'T12:00:00Z');
const run = (date: string, min = 20, rpe: number | null = 4): Sortie => ({ id: date, date, min, rpe });

test('Suivi : semaine en cours, séance du jour, rien de fait', () => {
  const s = suivi(plan, [], at('2026-11-04')); // mercredi de la semaine 1
  assert.equal(s.index, 0); assert.equal(s.prevues, 3); assert.equal(s.faites, 0);
  assert.equal(s.aujourdhui?.jour, 2); assert.equal(s.faiteAujourdhui, false);
  assert.equal(s.prochaine?.seance, plan.semaines[0].seances[0]);
});

test('Suivi : une sortie faite avance la prochaine séance, et celle du jour est repérée', () => {
  const s = suivi(plan, [run('2026-11-02'), run('2026-11-04')], at('2026-11-04'));
  assert.equal(s.faites, 2); assert.equal(s.faiteAujourdhui, true);
  assert.equal(s.prochaine?.seance, plan.semaines[0].seances[2]);
  const fin = suivi(plan, [run('2026-11-02'), run('2026-11-04'), run('2026-11-07')], at('2026-11-07'));
  assert.equal(fin.prochaine, null);
});

test('Suivi : avant le début et après la fin du plan', () => {
  assert.equal(suivi(plan, [], at('2026-10-20')).avant, true);
  const f = suivi(plan, [], at('2027-03-01')); assert.equal(f.fini, true); assert.equal(f.semaine, null);
});

test('Suivi : semaine précédente manquée, on propose de la refaire — la personne décide', () => {
  const s = suivi(plan, [run('2026-11-02')], at('2026-11-11')); // semaine 2, une seule sortie sur 3 la semaine 1
  assert.deepEqual(s.proposition, { type: 'refaire', raison: 'manquee' });
});

test('Suivi : semaine précédente trop dure (ressenti 8 ou plus)', () => {
  const sorties = [run('2026-11-02', 20, 9), run('2026-11-04', 20, 8), run('2026-11-07', 20, 8)];
  assert.deepEqual(suivi(plan, sorties, at('2026-11-11')).proposition, { type: 'refaire', raison: 'dure' });
});

test('Suivi : bonne semaine précédente, aucune proposition', () => {
  const sorties = [run('2026-11-02'), run('2026-11-04'), run('2026-11-07')];
  assert.equal(suivi(plan, sorties, at('2026-11-11')).proposition, null);
  assert.equal(suivi(plan, [], at('2026-11-04')).proposition, null, 'première semaine : rien avant');
});

test('Suivi : une semaine déjà refaite ne redéclenche pas la proposition', () => {
  const p = planDebutant({ kind: '30min', niveau: 0, parSemaine: 3, debut: '2026-11-02', repetes: [0] });
  assert.equal(p.semaines[1].type, 'repetee');
  assert.equal(suivi(p, [run('2026-11-02')], at('2026-11-11')).proposition, null);
});

test('Suivi : série de semaines tenues et totaux', () => {
  const sorties = [run('2026-11-02', 20), run('2026-11-04', 25), run('2026-11-07', 30), run('2026-11-09', 22), run('2026-11-11', 22)];
  const s = suivi(plan, sorties, at('2026-11-12'));
  assert.equal(s.serie, 1);
  assert.deepEqual(s.total, { sorties: 5, minutes: 119, plusLongue: 30 });
});

test('Suivi : ressenti absent ou valeurs étranges, pas de NaN', () => {
  const s = suivi(plan, [{ id: 'a', date: '2026-11-02', min: 20 }, { id: 'b', date: 'oups', min: NaN, rpe: NaN }], at('2026-11-11'));
  assert.ok(Number.isFinite(s.total.minutes) && s.total.sorties >= 1);
  assert.equal(s.proposition?.raison ?? 'manquee', 'manquee');
});

test('Suivi : export CSV des sorties notées', async () => {
  const { csvSorties } = await import('../src/core/suivi.ts');
  assert.equal(csvSorties([{ id: 'b', date: '2026-11-03', min: 25, km: 3.2, rpe: 5 }, { id: 'a', date: '2026-11-01', min: 20 }]), 'date;minutes;km;ressenti (1 à 10)\r\n2026-11-01;20;;\r\n2026-11-03;25;3,2;5\r\n');
});
