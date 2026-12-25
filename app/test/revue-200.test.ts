// Revue des 200 plans (docs/revue-coach-200, 12 déc. 2026) : les anomalies relevées servent de jeu de non-régression.
// On vérifie des propriétés des plans (pas des chiffres figés) sur les profils où elles avaient été vues.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan, check, proposeVolume } from '../src/core/engine.ts';
import { nettoyer, pourMoteur } from '../src/core/testeffort.ts';
// @ts-expect-error module JavaScript sans types (profils fictifs partagés avec le script de génération)
import { PROFILS, entree } from '../../scripts/revue-coach/profils-200.mjs';

// comme l'onboarding et scripts/revue-coach/gen.mjs : test d'effort nettoyé, volume au pic choisi ou proposé par Tempo
function plan(id: string) {
  const p = (PROFILS as any[]).find((x) => x.id === id); const input: any = entree(p);
  input.test = input.test ? pourMoteur(nettoyer(input.test)) : null;
  const PV = p.cur !== 'jamais' && ['course', 'progres'].includes(p.goal.type) ? proposeVolume(input) : null;
  if (p.peakMoi) Object.assign(input.goal, { peak: p.peakMoi, peakSrc: 'moi' }); else if (PV) Object.assign(input.goal, { peak: PV.conseil, peakSrc: 'tempo' });
  return { p, input, PV, pl: buildPlan(input) };
}
const pleines = (pl: any) => pl.weeks.filter((w: any) => w.ph < 3 && !w.light && !w.days.some((s: any) => s.f === 'race'));
const longue = (w: any) => Math.max(0, ...w.days.filter((s: any) => s.f === 'l').map((s: any) => s.km));

test('Revue 200 · course le jour de la sortie longue (samedi) : rien le lendemain', () => {
  for (const id of ['P067', 'P073', 'P088', 'P142', 'P146', 'P161', 'P162']) {
    const { pl, input } = plan(id);
    assert.deepEqual(check(pl, input).filter((x: any) => x.rule === 'après-course'), [], id);
    const last = pl.weeks[pl.weeks.length - 1], i = last.days.findIndex((s: any) => s.f === 'race');
    assert.ok(i >= 0 && last.days.slice(i + 1).every((s: any) => s.f === 'r'), id);
  }
});

test('Revue 200 · « Mon volume » au-dessus du conseil : aucun footing plus long que la sortie longue ni que 150 min', () => {
  for (const id of ['P106', 'P140', 'P143']) {
    const { pl } = plan(id);
    for (const w of pleines(pl)) for (const s of w.days.filter((x: any) => x.f === 'e')) {
      assert.ok(s.km <= longue(w), `${id} S${w.w} : footing ${s.km} km, sortie longue ${longue(w)} km`);
      assert.ok(s.sec <= 150 * 60 + 60, `${id} S${w.w} : footing de ${Math.round(s.sec / 60)} min`);
    }
  }
});

test('Revue 200 · le plan atteint le volume actuel quand le temps le permet (sortie longue qui progresse)', () => {
  // P081 et P192 (blessure déclarée) sortent de la liste : depuis le retour du coach (19 déc. 2026), une reprise après blessure repart
  // vers 50 % du volume et ne remonte pas d'office au volume d'avant
  for (const id of ['P054', 'P069', 'P104', 'P109', 'P126', 'P140']) {
    const { pl } = plan(id);
    const pic = Math.max(...pleines(pl).map((w: any) => w.vol));
    // P069 (4 × 60 min) a 2 séances de qualité depuis la revue des 500 plans (25 déc. 2026) : 8 km au lieu d'un footing de 10 km,
    // le plan dit que le temps manque pour garder les 49 km
    assert.ok(pic >= pl.kmNow * (id === 'P069' ? 0.8 : 0.85), `${id} : pic ${pic} km pour ${pl.kmNow} km actuels`);
  }
  // P109 : un semi en 19 semaines, 3 × 90 min : plus déclassé (avant : 19 km par semaine pendant 19 semaines)
  assert.equal(plan('P109').pl.goalM, 21097.5);
});

test('Revue 200 · sortie longue sur route : 3 h au plus sous VDOT 55, 35 km au plus', () => {
  for (const p of PROFILS as any[]) {
    if (p.goal.dist !== 'mara') continue;
    const { pl } = plan(p.id); if (pl.trail) continue;
    for (const w of pl.weeks) for (const s of w.days.filter((x: any) => x.f === 'l')) {
      assert.ok(s.km <= 35, `${p.id} S${w.w} : ${s.km} km`);
      if (pl.vdot < 55) assert.ok(s.sec <= 3 * 3600 + 120, `${p.id} S${w.w} : ${Math.round(s.sec / 60)} min`);
    }
  }
});

test('Revue 200 · objectif déclassé : le remède dit ce qui manque (séances de semaine trop courtes)', () => {
  // P074 (semi, sorties de 45 min) ; P019 le remplaçait depuis la revue des 500 plans, mais il est réalisable depuis les
  // footings à 70–80 % du seuil (25 déc. 2026 : plus de km dans le même temps)
  const { pl } = plan('P074');
  const n = pl.notes.find((x: any) => x.k === 'faisable');
  assert.ok(pl.statut === 'conditions' && n && /allonge tes séances de semaine à \d+ min/.test(n.t), n && n.t);
});
