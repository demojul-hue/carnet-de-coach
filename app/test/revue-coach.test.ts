// Lot 1 du cahier correctif du coach externe (décembre 2026) : les 50 profils de la revue (scripts/revue-coach/profils.mjs)
// servent de jeu de non-régression. On vérifie des propriétés des plans, pas des chiffres figés.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan, check, proposeVolume, evaluerFaisabilite, pacesOf, ecartsPlan, niveauTexte, vdotEstime } from '../src/core/engine.ts';
import { chargeSemaine } from '../src/core/charge.ts';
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
  const bad = (PROFILS as any[]).map((p) => { const { input, pl } = plan(p.id); return [p.id, check(pl, input).map((x) => `S${x.w} ${x.rule} : ${x.msg}`)]; }).filter(([, x]) => x.length);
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
    // une semaine légère peut retirer une sortie plutôt qu'émietter les footings (moinsUne, règle du moteur)
    const pleines = pl.weeks.filter((w: any) => !w.days.some((s: any) => s.f === 'race') && !w.recup && !w.moinsUne);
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
  // P39 (10 km en 50:00, marathon visé en 3:15, séances de 60 min) n'atteint plus les 28 km de longue exigés depuis la revue
  // coach des 500 plans (25 déc. 2026) : la vraie course reste, « sous conditions », et le plan dit ce qui manque
  const p39 = plan('P39').pl;
  assert.equal(p39.goalM, 42195); assert.ok(['conditions', 'non'].includes(p39.statut), p39.statut);
  assert.ok(p39.notes.some((n: any) => n.k === 'faisable'));
  for (const id of ['P42']) {
    const { pl, PV } = plan(id);
    assert.equal(pl.goalM, 42195, `${id} : ${pl.goalM}`); assert.ok(!pl.goalAsked, id);
    assert.ok(PV.picMin && PV.conseil >= PV.picMin && PV.bas >= PV.picMin, id);
  }
  // P42 : 5 séances ne font plus échouer un marathon que 4 séances permettent
  assert.equal(plan('P42', (g) => { g.sessions = 4; }).pl.goalM, 42195);
  // choisir sous le minimum : le message dit le volume qui garderait le marathon
  const { input } = plan('P42'); input.goal.peak = 38; input.goal.peakSrc = 'moi';
  const pl = buildPlan(input), F = evaluerFaisabilite({ ...input, goal: { ...input.goal, peak: undefined } });
  assert.equal(pl.goalM, 42195); assert.equal(pl.statut, 'conditions'); // la vraie course reste (audit du 18 déc. 2026)
  assert.ok(pl.notes.some((n: any) => n.k === 'faisable' && new RegExp(`au moins ${F.picMin} km au pic`).test(n.t)), JSON.stringify(pl.notes[0]));
});

test('Faisabilité : sans pic sûr suffisant, l’objectif n’est pas forcé', () => {
  const { input } = plan('P38'); // marathon dans 10 semaines à 20 km/sem
  const F = evaluerFaisabilite(input);
  assert.equal(F.faisable, false);
  const pl = buildPlan(input); assert.equal(pl.goalM, 42195); assert.ok(['non', 'conditions'].includes(pl.statut), pl.statut); // signalé, pas déclassé
});

/* ═════════ Lot 2 : trail, débutants et reprises, sorties longues, allures par spécialité ═════════ */
const longues = (pl: any) => pl.weeks.flatMap((w: any) => w.days.filter((s: any) => s.f === 'l').map((s: any) => ({ w, s })));

test('Lot 2 · trail (P47, P48) : côtes et descentes, D+ dans la sortie longue, course sous son vrai nom, pas d’allure marathon', () => {
  for (const id of ['P47', 'P48']) {
    const { pl, input, p } = plan(id);
    assert.ok(pl.trail, id);
    const tous = pl.weeks.flatMap((w: any) => w.days);
    assert.ok(tous.some((s: any) => s.spec && s.spec.seq.some((g: any) => g.p === 'hill')), `${id} : côtes`);
    assert.ok(tous.some((s: any) => /^Côtes longues/.test(s.t)), `${id} : côtes longues en spécifique`);
    assert.ok(tous.some((s: any) => /descentes/i.test(s.t)), `${id} : descentes`);
    assert.ok(longues(pl).some(({ s }: any) => s.dplus > 0 && /D\+/.test(s.t)), `${id} : D+ en sortie longue`);
    assert.ok(!tous.some((s: any) => /allure marathon/i.test(s.t)), `${id} : pas d’allure marathon`);
    const race = tous.find((s: any) => s.f === 'race');
    assert.equal(race.t, `Trail ${p.goal.km} km · ${p.goal.dplus.toLocaleString('fr-FR')} m D+`); assert.equal(race.km, p.goal.km);
    assert.deepEqual(check(pl, input), []);
  }
});

test('Lot 2 · débutant (P01) : le 5 km se prépare en course-marche étirée sur le plan, jusqu’à 30 min sans marcher', () => {
  const { pl } = plan('P01');
  assert.equal(pl.goalM, 5000); assert.ok(!pl.goalAsked); assert.ok(pl.beginner);
  const avant = pl.weeks.filter((w: any) => w.ph < 3);
  assert.ok(avant[avant.length - 1].days.some((s: any) => /Footing 30 min sans marcher/.test(s.t)), avant[avant.length - 1].days.map((s: any) => s.t).join(' | '));
  assert.ok(pl.weeks[0].days.some((s: any) => s.spec && s.spec.seq.some((g: any) => g.k === 'walk')));
});

test('Lot 2 · reprise (P30) : un ancien coureur à 6 km/sem repart en footing continu, pas en course-marche', () => {
  const { pl, input } = plan('P30');
  assert.ok(!pl.beginner); assert.ok(pl.reprise);
  assert.ok(pl.weeks.every((w: any) => w.days.every((s: any) => !(s.spec && s.spec.seq.some((g: any) => g.k === 'walk')))));
  assert.ok(pl.weeks.slice(0, 2).every((w: any) => w.days.every((s: any) => !['q', 'v'].includes(s.f))), 'pas d’intensité les 2 premières semaines');
  assert.ok(pl.notes.some((n: any) => n.k === 'reprise'));
  assert.ok(pl.goalM >= 10000, String(pl.goalM));
  assert.deepEqual(check(pl, input), []);
});

test('Lot 2 · débutant sans course possible (P46) : la progression continue en minutes, sans affûtage d’un plan sans course', () => {
  const { pl } = plan('P46');
  const mins = pl.weeks.filter((w: any) => w.ph < 3 && !w.light).map((w: any) => w.days.reduce((a: number, s: any) => a + (s.f === 'race' ? 0 : s.sec), 0) / 60);
  assert.ok(mins[mins.length - 1] > mins[0] * 2, mins.map(Math.round).join(' '));
  const base = buildPlan({ ...plan('P46').input, noRace: true });
  assert.ok(base.weeks.every((w: any) => w.ph < 3), 'pas d’affûtage sans course');
});

test('Lot 2 · sorties longues : 35 km au plus partout, jamais une trop grosse part de la semaine (P19, P27, P36, P41)', () => {
  for (const p of PROFILS as any[]) { const { pl } = plan(p.id); if (pl.trail) continue; longues(pl).forEach(({ s, w }: any) => assert.ok(s.km <= 35, `${p.id} S${w.w} : ${s.km} km`)); }
  for (const id of ['P19', 'P27', 'P36', 'P41']) {
    // semaine pleine les autres jours (partTemps) : la longue prend le temps du week-end, jusqu'à 55 % avec 3 sorties
    // (revue coach des 1000 plans, 25 déc. 2026)
    const { pl } = plan(id);
    longues(pl).filter(({ w }: any) => w.ph < 3 && !w.light).forEach(({ s, w }: any) => assert.ok(s.km <= w.vol * (pl.n <= 2 ? 0.62 : w.partTemps && pl.n <= 3 ? 0.55 : 0.5) + 1.5, `${id} S${w.w} : ${s.km} km pour ${w.vol} km`));
  }
  // P07 : sa plus longue sortie estimée (30 % de 110 km) ne fait plus de plancher : la sortie longue suit un plan de 5 km
  assert.ok(Math.max(...longues(plan('P07').pl).map(({ s }: any) => s.km)) <= 27);
});

test('Lot 2 · allures : endurance tirée des chronos de 3 km et plus, vitesse du meilleur chrono ; le marathon suit le seuil du test', () => {
  const p50 = plan('P50').pl, p07 = plan('P07').pl;
  for (const pl of [p50, p07]) {
    const e = pl.profile.vdotE; assert.ok(e && e < pl.profile.vdot - 1, String(e));
    assert.ok(Math.abs(pl.paces.T - pacesOf(e).T) < 1, 'seuil du VDOT d’endurance');
    assert.ok(Math.abs(pl.paces.I - pacesOf(pl.profile.vdot).I) < 1, 'VMA du meilleur chrono');
  }
  const p29 = plan('P29').pl, Pd = pacesOf(p29.vdot);
  assert.ok(Math.abs(p29.paces.M - p29.paces.T * Pd.M / Pd.T) < 1, `M ${p29.paces.M} T ${p29.paces.T}`);
});

// —— lots 3 et 4 ——
const dure = (s: any) => ['q', 'v'].includes(s.f) || !!(s.spec && s.spec.test);

test('TEST-018 (P08, objectif « Progresser » en 30 min) : de la qualité chaque semaine, cycles de 6 semaines avec un test', () => {
  const { pl } = plan('P08');
  assert.ok(pl.cycle); assert.ok(pl.notes.some((n: any) => n.k === 'cycle'));
  const tests = pl.weeks.filter((wk: any) => wk.days.some((s: any) => s.spec && s.spec.test)).map((wk: any) => wk.w);
  assert.deepEqual(tests, [6, 12]);
  for (const wk of pl.weeks) assert.ok(wk.days.some((s: any) => dure(s) || /×/.test(s.t || '')), `S${wk.w} sans qualité`);
  for (const wk of pl.weeks) for (const s of wk.days) if (s.spec && s.spec.court) assert.ok((s.sec || 0) <= 32 * 60 || s.f === 'l', `S${wk.w} ${s.t} trop longue`);
});

test('TEST-019 (P32, triathlète : plus de 10 h de sport, course comprise) : une seule séance dure à pied, allégée toutes les 3 semaines, vélo compté dans la charge', () => {
  const { pl } = plan('P32');
  assert.ok(pl.autres.heures >= 6 && pl.autres.heures < 12, 'les heures de course sont retirées de la tranche'); assert.ok(pl.notes.some((n: any) => n.k === 'multisport'));
  for (const wk of pl.weeks) { assert.ok(wk.days.filter(dure).length <= 1, `S${wk.w}`); assert.ok(wk.charge && wk.charge.autres > 0); }
  assert.ok(pl.weeks[2].light && pl.weeks[5].light, 'semaines 3 et 6 allégées');
  assert.ok(pl.weeks[1].days.some((s: any) => s.f === 'r' && s.autre), 'jour de repos : vélo ou natation faciles possibles');
});

test('TEST-020 (P24, aucun chrono) : niveau estimé affiché en entier et marqué « estimé »', () => {
  const { pl } = plan('P24');
  assert.ok(vdotEstime(pl.src.vdot)); assert.match(niveauTexte(pl.vdot, true), /^≈ \d+ \(estimé\)$/);
  assert.equal(niveauTexte(48.25, false), '48,3');
});

test('Lot 3 · semaines légères : la charge de course baisse vraiment ; l’affûtage garde de la qualité', () => {
  for (const p of PROFILS as any[]) {
    const { pl } = plan(p.id); if (pl.beginner || !pl.paces) continue;
    for (const wk of pl.weeks) {
      if (!wk.allegee || !wk.chargeRef || wk.days.some((s: any) => s.spec && s.spec.test)) continue;
      const auMin = wk.days.every((s: any) => s.f === 'r' || s.f === 'l' || (s.f === 'e' && s.km <= 3.2));
      const c = chargeSemaine(wk.days, pl.paces, wk.doubles || []).course.interne;
      if (!auMin) assert.ok(c <= wk.chargeRef * (wk.allegee === 'intensite' ? 0.9 : 0.85) + 2, `${p.id} S${wk.w} : ${c} pour ${wk.chargeRef}`);
    }
    const tp = pl.weeks.filter((wk: any) => wk.ph === 3 && !wk.days.some((s: any) => s.f === 'race'));
    if (!pl.sante || pl.sante.niveau < 2) for (const wk of tp) assert.ok(wk.days.some(dure) || wk.days.some((s: any) => /×/.test(s.t || '')), `${p.id} S${wk.w} : affûtage sans qualité`);
  }
});

test('Lot 4 · renfo sans sauts pour une reprise (P30) ; aucun écart muet entre l’onboarding et le plan', () => {
  assert.ok(plan('P30').pl.renfo.sautsDes > 1);
  assert.equal(plan('P01').pl.renfo.sautsDes, null, 'débutant : pas de pliométrie');
  for (const p of PROFILS as any[]) { const { pl, input } = plan(p.id); assert.deepEqual(ecartsPlan(pl, input).filter((x) => !x.explique), [], p.id); }
});

test('« Mon volume » : le temps déclaré n’est jamais dépassé, la note dit où le plan s’arrête (audit du 18 déc. 2026, choix de judo)', () => {
  const p = { ...(PROFILS as any[]).find((x) => x.id === 'P11'), kmv: 90, goal: { type: 'course', dist: '10k', weeks: 12, sessions: 6, days: ['lu', 'ma', 'me', 'je', 've', 'di'], long: 'di', dur: 60, piste: 'non' } };
  const input: any = entree(p); Object.assign(input.goal, { peak: 120, peakSrc: 'moi' });
  const pl = buildPlan(input), pic = Math.max(...pl.weeks.map((w: any) => w.vol));
  assert.ok(pic < 120, `pic ${pic}`);
  assert.ok(!pl.volumeLibre || pl.volumeLibre.dur <= 60);
  for (const w of pl.weeks) w.days.forEach((s: any, i: number) => { if (i < 5 && s.f !== 'r' && s.f !== 'race') assert.ok(s.sec <= 60 * 60 + 30, `S${w.w} ${s.t} ${Math.round(s.sec / 60)} min`); });
  assert.ok(pl.notes.some((n: any) => n.k === 'volume' && /Tu vises 120/.test(n.t)), JSON.stringify(pl.notes.filter((n: any) => n.k === 'volume')));
  assert.deepEqual(check(pl, input).map((x: any) => x.rule), []);
});
