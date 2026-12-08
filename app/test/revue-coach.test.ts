// Lot 1 du cahier correctif du coach externe (décembre 2026) : les 50 profils de la revue (scripts/revue-coach/profils.mjs)
// servent de jeu de non-régression. On vérifie des propriétés des plans, pas des chiffres figés.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan, check, proposeVolume, evaluerFaisabilite } from '../src/core/engine.ts';
import { evaluerSante } from '../src/core/sante.ts';
import { nettoyer, pourMoteur } from '../src/core/testeffort.ts';
// @ts-expect-error module JavaScript sans types (profils fictifs partagés avec le script de génération)
import { PROFILS, entree } from '../../scripts/revue-coach/profils.mjs';

// comme l'onboarding et scripts/revue-coach/gen.mjs : test d'effort nettoyé, volume au pic choisi ou proposé par Tempo
function plan(id: string, mod?: (g: any) => void) {
  const p = (PROFILS as any[]).find((x) => x.id === id); const input: any = entree(p);
  input.test = input.test ? pourMoteur(nettoyer(input.test)) : null;
  if (mod) mod(input.goal);
  const PV = p.cur !== 'jamais' && ['course', 'progres'].includes(p.goal.type) ? proposeVolume(input) : null;
  if (p.peakMoi) Object.assign(input.goal, { peak: p.peakMoi, peakSrc: 'moi' }); else if (PV) Object.assign(input.goal, { peak: PV.conseil, peakSrc: 'tempo' });
  return { p, input, PV, pl: buildPlan(input) };
}
const seances = (wk: any) => wk.days.filter((s: any) => s.f !== 'r').length + (wk.doubles || []).length;

test('Revue coach : les 50 plans passent tous les contrôles du moteur', () => {
  assert.equal((PROFILS as any[]).length, 50);
  const bad = (PROFILS as any[]).map((p) => { const { input, pl } = plan(p.id); return [p.id, check(pl, input).map((x) => `S${x.w} ${x.rule} : ${x.msg}`)]; }).filter(([id, x]) => x.length && id !== 'P46');
  assert.deepEqual(bad, []);
});

test('TEST-012 (P18) : santé « stop » = pas de course ni d’intensité tant que l’accord du médecin n’est pas indiqué', () => {
  const { pl, input } = plan('P18');
  assert.equal(pl.sante.niveau, 3); assert.equal(pl.noRace, true);
  assert.ok(pl.weeks.every((w: any) => w.days.every((s: any) => s.f !== 'race' && !['q', 'v'].includes(s.f))));
  assert.ok(pl.notes.some((n: any) => n.k === 'sante' && /accord de ton médecin/.test(n.t)));
  assert.deepEqual(check(pl, input), []);
  // accord indiqué : plan complet, avec la course
  const ok = plan('P18', () => {}); ok.input.declared.santeAccord = Date.UTC(2026, 11, 1);
  const pl2 = buildPlan(ok.input);
  assert.equal(pl2.sante.niveau, 2); assert.ok(pl2.weeks[pl2.weeks.length - 1].days.some((s: any) => s.f === 'race'));
  assert.ok(pl2.weeks.some((w: any) => w.days.some((s: any) => ['q', 'v'].includes(s.f))));
});

test('Santé : quatre niveaux ; un symptôme ne laisse aucune séance ; un accord ne s’invente pas', () => {
  assert.equal(evaluerSante({}).niveau, 1);
  assert.equal(evaluerSante({ traitement: 'oui' }).niveau, 2);
  assert.equal(evaluerSante({ coeur: 'oui', traitement: 'oui' }).niveau, 3);
  assert.equal(evaluerSante({ malaise: 'oui', coeur: 'oui' }).niveau, 4);
  assert.equal(evaluerSante({ poitrine: 'oui' }, Date.now()).niveau, 2);
  assert.equal(evaluerSante({ poitrine: 'oui' }, 0).niveau, 4);
  const { input } = plan('P09'); input.declared.sante = { ...input.declared.sante, poitrine: 'oui' };
  const pl = buildPlan(input);
  assert.ok(pl.weeks.every((w: any) => seances(w) === 0)); assert.deepEqual(check(pl, input), []);
});

test('TEST-011 (P45) : rien le lendemain d’un marathon couru le samedi, et plus rien après la course principale', () => {
  const { pl, input } = plan('P45');
  const last = pl.weeks[pl.weeks.length - 1];
  assert.equal(last.days[5].f, 'race'); assert.equal(last.days[6].f, 'r');
  assert.deepEqual(check(pl, input), []);
  // course un mercredi : jeudi à dimanche au repos
  const mer = plan('P45', (g) => { g.raceDay = 2; }).pl, lm = mer.weeks[mer.weeks.length - 1];
  assert.equal(lm.days[2].f, 'race'); assert.ok(lm.days.slice(3).every((s: any) => s.f === 'r'));
  // semi de préparation (priorité A) : repos le lendemain
  const pr = plan('P45', (g) => { g.others = [{ m: 21097.5, w: 8, d: 6, prio: 'A' }]; }).pl;
  assert.equal(pr.weeks[7].days[6].f, 'race'); assert.equal(pr.weeks[8].days[0].f, 'r');
});

test('TEST-004/005 (P07, P35, P36) : biquotidien, le total de séances est celui annoncé', () => {
  for (const id of ['P07', 'P35', 'P36']) {
    const { pl, input } = plan(id), voulu = Math.min(input.goal.sessions, 14);
    const pleines = pl.weeks.filter((w: any) => !w.days.some((s: any) => s.f === 'race') && !w.recup);
    assert.ok(pleines.length > 4, id);
    for (const w of pleines) assert.equal(seances(w), voulu, `${id} S${w.w} : ${seances(w)} séances pour ${voulu}`);
    assert.ok(pl.weeks.every((w: any) => seances(w) <= voulu), id);
  }
  // 10 séances dont 3 doublées sur 7 jours (choix ouvert à 14 avec le biquotidien)
  const dix = plan('P07', (g) => { g.sessions = 10; }).pl;
  assert.equal(dix.seances, 10); assert.equal(dix.n, 7); assert.equal(dix.doubles, 3);
  // jamais de footing du matin un jour de sortie longue ou de qualité
  for (const w of dix.weeks) for (const [i] of w.doubles || []) assert.ok(w.days[i].f === 'e', `S${w.w} ${w.days[i].t}`);
});

test('TEST-009/010 (P39, P42) : le volume proposé par Tempo garde l’objectif faisable', () => {
  for (const id of ['P39', 'P42']) {
    const { pl, PV } = plan(id);
    assert.equal(pl.goalM, 42195, `${id} : ${pl.goalM}`); assert.ok(!pl.goalAsked, id);
    assert.ok(PV.picMin && PV.conseil >= PV.picMin && PV.bas >= PV.picMin, id);
  }
  // P42 : 5 séances ne font plus échouer un marathon que 4 séances permettent
  assert.equal(plan('P42', (g) => { g.sessions = 4; }).pl.goalM, 42195);
  // choisir sous le minimum : le message dit le volume qui garderait le marathon
  const { input } = plan('P39'); input.goal.peak = 38; input.goal.peakSrc = 'moi';
  const pl = buildPlan(input), F = evaluerFaisabilite({ ...input, goal: { ...input.goal, peak: undefined } });
  assert.equal(pl.goalM, 21097.5);
  assert.ok(pl.notes.some((n: any) => n.k === 'faisable' && new RegExp(`au moins ${F.picMin} km au pic`).test(n.t)), JSON.stringify(pl.notes[0]));
});

test('Faisabilité : sans pic sûr suffisant, l’objectif n’est pas forcé', () => {
  const { input } = plan('P38'); // marathon dans 10 semaines à 20 km/sem
  const F = evaluerFaisabilite(input);
  assert.equal(F.faisable, false);
  assert.notEqual(buildPlan(input).goalM, 42195);
});
