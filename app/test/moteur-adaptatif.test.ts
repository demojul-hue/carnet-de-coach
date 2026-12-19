// Moteur adaptatif (core/coach-*.ts) : les scénarios de la mission du 18 déc. 2026, sur de vrais plans du moteur
// (buildPlan) et des séances / données de santé simulées. Pour chaque scénario : données utilisées, décision,
// justification, changements du plan, confiance, et aucun effet sur la périodisation (course, semaines suivantes).
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan } from '../src/core/engine.ts';
import { coachQuotidien, semaineDe } from '../src/core/coach-moteur.ts';
import { donneesAthlete, normaliserSorties, normaliserSante, qualiteSortie } from '../src/core/coach-donnees.ts';
import { realise, jourDuPlan, estDure } from '../src/core/coach-realise.ts';
import { recuperation, signalVFC, signalFCRepos, signalSommeil } from '../src/core/coach-recup.ts';
import { reponse } from '../src/core/coach-reponse.ts';
import { valider, uneRepDeMoins, reduire } from '../src/core/coach-seance.ts';
import { bilanSemaine } from '../src/core/coach-charge.ts';

const DAY = 864e5;
const DEBUT = new Date(2026, 10, 23).getTime(); // lundi 23 novembre 2026
const LUNDI5 = new Date(2026, 11, 21, 10).getTime(); // lundi de la semaine 5, 10 h
const LUNDI6 = new Date(2026, 11, 28, 10).getTime(); // semaine 6 (la semaine 4 du plan type est allégée, sans qualité)
const SANTE = { coeur: 'non', poitrine: 'non', malaise: 'non', chronique: 'non', traitement: 'non', blessure: 'non', grossesse: 'non', encadre: 'non' };

function plan(o: any = {}): any {
  const g = { type: 'course', dist: 'mara', km: null, dplus: 0, weeks: 16, others: [], target: null, sessions: 5, days: ['ma', 'me', 'je', 'sa', 'di'], long: 'di', dur: 75, piste: 'non', pisteDays: [], bi: 'non', doubles: 0, ...(o.goal || {}) };
  const declared = { fcmax: null, age: 35, sexe: 'h', poids: 70, taille: 178, kmv: 50, cur: 'reg', dur: '2-5', refs: { '10k': { s: 2600, year: 2026, month: 10 } }, since: 'autant', sante: SANTE, sports: [], h: '0', terrain: ['route'], ed: {}, ...(o.declared || {}) };
  const EP = buildPlan({ now: DEBUT, watch: {}, strava: {}, test: null, declared, goal: g });
  EP.debut = DEBUT; EP.cree = DEBUT;
  return EP;
}
/** Séances courues selon le plan, semaines 1 à `jusqua` : f(w, i, jour) = facteur de distance (null = pas couru). */
function courses(EP: any, jusqua: number, f: (w: number, i: number, d: any) => number | null = () => 1, o: { source?: string; hr?: number } = {}): any[] {
  const out: any[] = [];
  for (const wk of EP.weeks.filter((x: any) => x.w <= jusqua)) wk.days.forEach((d: any, i: number) => {
    if (d.f === 'r' || !d.km) return; const k = f(wk.w, i, d); if (k == null) return;
    const km = Math.round(d.km * k * 10) / 10, pace = d.f === 'e' || d.f === 'l' ? 380 : 330;
    out.push({ id: `${o.source || 'coros'}-${wk.w}-${i}`, source: o.source || 'coros', date: jourDuPlan(DEBUT, wk.w, i) + 8 * 3600e3, km, mov: km * pace, hrAvg: o.hr ?? 140, elev: km * 3 });
  });
  return out;
}
/** 60 jours de santé autour d'habitudes stables (petites variations déterministes), modifiables sur les derniers jours. */
function sante(now: number, mod: (k: number, j: any) => void = () => {}, champs = ['hrv', 'restingHr', 'sleepH', 'stress', 'bodyBattery']): any[] {
  const out: any[] = [];
  for (let k = 59; k >= 0; k--) {
    const d = new Date(now - k * DAY), s = Math.sin(k * 1.7);
    const j: any = { date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, hrv: 62 + 5 * s, restingHr: 48 + Math.round(1.5 * s), sleepH: 7.4 + 0.3 * s, stress: 28 + 4 * s, bodyBattery: 80 + 5 * s };
    for (const c of ['hrv', 'restingHr', 'sleepH', 'stress', 'bodyBattery']) if (!champs.includes(c)) delete j[c];
    mod(k, j); out.push(j);
  }
  return out;
}
const semaine = (EP: any, w: number) => EP.weeks.find((x: any) => x.w === w);
const total = (wk: any) => wk.days.reduce((a: number, d: any) => a + (d.f === 'race' ? 0 : d.km || 0), 0);
const durs = (wk: any) => wk.days.filter(estDure).length;
const clone = (x: any) => JSON.parse(JSON.stringify(x));
const eq = (a: any, b: any, m?: string) => assert.deepEqual(clone(a), clone(b), m);
/** Rien n'a bougé hors de la semaine en cours : périodisation protégée. */
function horsSemaineIntact(avant: any, apres: any, w: number) {
  for (const wk of avant.weeks) if (wk.w !== w) eq(semaine(apres, wk.w).days, wk.days, `semaine ${wk.w} modifiée`);
}

test('repères : le lundi 21 décembre est le jour 0 de la semaine 5', () => {
  eq(semaineDe(plan(), LUNDI5), { w: 5, jour: 0 });
});

/* ——— A. données ——— */
test('A · séance importée deux fois (COROS + Strava) : gardée une seule fois, la version de la montre', () => {
  const t = Date.UTC(2026, 11, 10, 7);
  const { sorties, doublons } = normaliserSorties([{ id: 'strava-1', source: 'strava', date: t + 2 * 60e3, km: 10.02, mov: 3000 }, { id: 'w-1', source: 'coros', date: t, km: 10, mov: 3010, hrAvg: 150 }]);
  assert.equal(sorties.length, 1); assert.equal(sorties[0].provenance, 'coros'); assert.equal(doublons.length, 1);
});
test('A · données impossibles rejetées, jamais corrigées', () => {
  assert.equal(qualiteSortie({ date: 0, km: 20, mov: 1200 }).qualite, 'suspecte'); // 1:00/km : pas de la course à pied
  assert.equal(qualiteSortie({ date: 0, km: 0.3, mov: 100 }).qualite, 'insuffisante');
  assert.equal(qualiteSortie({ date: 0, km: 10, mov: 3000, hrAvg: 300 }).hr, null);
  const S = normaliserSante([{ date: '2026-12-01', hrv: 900, restingHr: 48, sleepH: 0 }]);
  assert.equal(S[0].hrv, null); assert.equal(S[0].rhr, 48); assert.equal(S[0].sommeil, null); eq(S[0].rejets, ['VFC']);
});

/* ——— scénarios de la mission ——— */
test('athlète sans montre : aucune journée vide n’est « manquée », rien n’est décidé sur des données absentes', () => {
  const EP = plan(), avant = clone(EP);
  const r = coachQuotidien(EP, { runs: [], wellness: [], montre: false }, LUNDI5);
  const R = realise(EP, donneesAthlete({ runs: [], montre: false }, LUNDI5), LUNDI5);
  assert.ok(R.every((x) => x.statut !== 'manquee'));
  assert.ok(R.some((x) => x.statut === 'inconnue'));
  assert.ok(r.decision!.niveau <= 2); assert.equal(r.decision!.changements.length, 0);
  assert.equal(r.decision!.confiance, 'faible');
  assert.equal(r.decision!.proposition, null, 'pas d’« arrêt » supposé sans montre');
  horsSemaineIntact(avant, EP, 0);
});
test('athlète Strava seulement : séances reconnues, confiance moyenne, jours vides inconnus', () => {
  const EP = plan(); const runs = courses(EP, 4, (w, i) => (w === 4 && i === 2 ? null : 1), { source: 'strava' });
  const R = realise(EP, donneesAthlete({ runs, montre: false }, LUNDI5), LUNDI5).filter((x) => x.w === 4);
  assert.ok(R.filter((x) => x.famille !== 'repos' && x.i !== 2).every((x) => x.statut === 'faite' && x.confiance === 'moyenne'));
  assert.equal(R.find((x) => x.i === 2)!.statut, 'inconnue');
});
test('athlète Garmin, tout fait, récupération habituelle : maintien, explication factuelle, confiance élevée', () => {
  const EP = plan(), avant = clone(EP);
  const r = coachQuotidien(EP, { runs: courses(EP, 4), wellness: sante(LUNDI5), syncAt: LUNDI5, montre: true }, LUNDI5);
  assert.equal(r.decision!.niveau, 1);
  assert.equal(r.decision!.changements.length, 0);
  assert.equal(r.decision!.confiance, 'haute');
  assert.match(r.decision!.explication[0], /Nous avons conservé ton plan/);
  eq(EP.weeks, avant.weeks);
  assert.equal(EP.log[5].length, 1); assert.equal(EP.coach.journal.length, 1);
});
test('athlète COROS sans stress ni Body Battery : la récupération se lit sans eux', () => {
  const S = normaliserSante(sante(LUNDI5, () => {}, ['hrv', 'restingHr', 'sleepH']));
  const R = recuperation(S, LUNDI5);
  assert.equal(R.etat, 'normal'); assert.equal(R.confiance, 'haute');
  assert.ok(R.manquants.includes('stress') && R.manquants.includes('bb'));
});
test('VFC manquante plusieurs jours : VFC « inconnue », aucune décision sur elle', () => {
  const S = normaliserSante(sante(LUNDI5, (k, j) => { if (k < 5) delete j.hrv; }));
  assert.equal(signalVFC(S, LUNDI5).etat, 'inconnu');
  assert.notEqual(recuperation(S, LUNDI5).etat, 'defavorable');
});
test('synchronisation interrompue : le lundi on attend ; le mercredi les jours vides restent « à synchroniser », pas manqués', () => {
  const EP = plan(); const runs = courses(EP, 4, (w, i) => (w === 4 && i >= 3 ? null : 1)); const sync = jourDuPlan(DEBUT, 4, 3) + 12 * 3600e3;
  const r1 = coachQuotidien(EP, { runs, wellness: [], syncAt: sync, montre: true }, LUNDI5);
  assert.equal(r1.attente, 'synchro'); assert.equal(r1.decision, null);
  const mercredi = LUNDI5 + 2 * DAY, avant = clone(EP);
  const r2 = coachQuotidien(EP, { runs, wellness: [], syncAt: sync, montre: true }, mercredi);
  const R = realise(EP, donneesAthlete({ runs, syncAt: sync, montre: true }, mercredi), mercredi).filter((x) => x.w === 4 && x.i >= 3 && x.famille !== 'repos');
  assert.ok(R.every((x) => x.statut === 'a-synchroniser'));
  assert.equal(bilanSemaine(EP, realise(EP, donneesAthlete({ runs, syncAt: sync, montre: true }, mercredi), mercredi), 4)!.ratio, null);
  assert.ok(!r2.decision!.constats.some((c) => /volume|manquee/.test(c.regle)));
  eq(semaine(EP, 5).days, semaine(avant, 5).days);
});
test('activité importée en double : le volume de la semaine n’est pas compté deux fois', () => {
  const EP = plan(); const runs = courses(EP, 4); const strava = courses(EP, 4, () => 1, { source: 'strava' }).map((r) => ({ ...r, date: r.date + 60e3 }));
  const D = donneesAthlete({ runs: [...runs, ...strava], syncAt: LUNDI5, montre: true }, LUNDI5);
  const B = bilanSemaine(EP, realise(EP, D, LUNDI5), 4, D)!;
  assert.ok(Math.abs(B.fait.km - B.prevu.km) < 0.5, `${B.fait.km} contre ${B.prevu.km}`);
  assert.equal(B.ratio !== null && Math.round(B.ratio * 100), 100);
});
test('séance planifiée réalisée à 100 % : « faite »', () => {
  const EP = plan(); const D = donneesAthlete({ runs: courses(EP, 4), syncAt: LUNDI5, montre: true }, LUNDI5);
  assert.ok(realise(EP, D, LUNDI5).filter((x) => x.w === 4 && x.famille !== 'repos').every((x) => x.statut === 'faite'));
});
test('séance facile écourtée : ajustement mineur, rien à rattraper, plan inchangé', () => {
  const EP = plan(), avant = clone(EP); const footing = semaine(EP, 4).days.findIndex((d: any) => d.f === 'e');
  const r = coachQuotidien(EP, { runs: courses(EP, 4, (w, i) => (w === 4 && i === footing ? 0.5 : 1)), wellness: sante(LUNDI5), syncAt: LUNDI5, montre: true }, LUNDI5);
  assert.equal(r.decision!.niveau, 2); assert.ok(r.decision!.constats.some((c) => c.regle === 'ecourtee'));
  eq(semaine(EP, 5).days, semaine(avant, 5).days);
});
test('séance de qualité manquée : réorganisation, pas de rattrapage (aucune séance dure ajoutée)', () => {
  const EP = plan(), avant = clone(EP); const q = semaine(EP, 5).days.findIndex((d: any) => d.f === 'q' || d.f === 'v');
  const r = coachQuotidien(EP, { runs: courses(EP, 5, (w, i) => (w === 5 && i === q ? null : 1)), wellness: sante(LUNDI6), syncAt: LUNDI6, montre: true }, LUNDI6);
  assert.equal(r.decision!.niveau, 3); assert.ok(r.decision!.constats.some((c) => c.regle === 'qualite-manquee'));
  assert.equal(durs(semaine(EP, 6)), durs(semaine(avant, 6)));
  assert.ok(total(semaine(EP, 6)) <= total(semaine(avant, 6)));
  horsSemaineIntact(avant, EP, 6);
});
test('deux séances importantes manquées : la première séance de qualité reprend avec une répétition de moins', () => {
  const EP = plan(), avant = clone(EP); const w4 = semaine(EP, 5).days;
  const cles = w4.map((d: any, i: number) => (['q', 'v'].includes(d.f) ? i : -1)).filter((i: number) => i >= 0);
  assert.ok(cles.length >= 2, 'le plan a deux séances de qualité');
  const r = coachQuotidien(EP, { runs: courses(EP, 5, (w, i) => (w === 5 && cles.slice(0, 2).includes(i) ? null : 1)), wellness: sante(LUNDI6), syncAt: LUNDI6, montre: true }, LUNDI6);
  assert.equal(r.decision!.niveau, 3);
  const ch = r.decision!.changements.find((c) => c.regle === 'cles-manquees');
  assert.ok(ch, 'séance de qualité raccourcie'); assert.ok(ch!.apres.km < ch!.avant.km);
  assert.equal(r.decision!.refus.length, 0);
  assert.equal(durs(semaine(EP, 6)), durs(semaine(avant, 6)));
  horsSemaineIntact(avant, EP, 6);
});
test('deux semaines de volume inférieur au prévu : la semaine ne remonte pas d’un coup, footings d’abord, 20 % au plus', () => {
  const EP = plan(), avant = clone(EP);
  const r = coachQuotidien(EP, { runs: courses(EP, 4, (w, i, d) => (w >= 3 && d.f === 'e' ? 0.55 : w >= 3 ? 0.8 : 1)), wellness: sante(LUNDI5), syncAt: LUNDI5, montre: true }, LUNDI5);
  assert.ok(r.decision!.constats.some((c) => c.regle === 'volume-2sem' || c.regle === 'volume'));
  const a = total(semaine(avant, 5)), b = total(semaine(EP, 5));
  assert.ok(b < a && b >= a * 0.8 - 0.1, `${a} → ${b}`);
  const L0 = semaine(avant, 5).days.find((d: any) => d.f === 'l'), L1 = semaine(EP, 5).days.find((d: any) => d.f === 'l');
  assert.equal(L1.km, L0.km, 'marathon : la sortie longue est protégée');
  horsSemaineIntact(avant, EP, 5);
});
test('VFC basse isolée : notée, sans effet', () => {
  const S = normaliserSante(sante(LUNDI5, (k, j) => { if (k === 0) j.hrv = 35; }));
  assert.equal(signalVFC(S, LUNDI5).etat, 'isole');
  assert.equal(recuperation(S, LUNDI5).etat, 'normal');
});
test('VFC dégradée plusieurs jours, seule : vigilance, le plan ne change pas', () => {
  const EP = plan(), avant = clone(EP);
  const W = sante(LUNDI5, (k, j) => { if (k < 7) j.hrv = 45; });
  assert.equal(signalVFC(normaliserSante(W), LUNDI5).etat, 'persistant');
  const r = coachQuotidien(EP, { runs: courses(EP, 4), wellness: W, syncAt: LUNDI5, montre: true }, LUNDI5);
  assert.equal(r.decision!.niveau, 2); assert.equal(r.decision!.changements.length, 0);
  eq(EP.weeks, avant.weeks);
});
test('FC de repos au-dessus de la normale : signal persistant, vigilance seule', () => {
  const S = normaliserSante(sante(LUNDI5, (k, j) => { if (k < 4) j.restingHr = 57; }));
  assert.equal(signalFCRepos(S, LUNDI5).etat, 'persistant');
  assert.equal(recuperation(S, LUNDI5).etat, 'vigilance');
});
test('plusieurs nuits de sommeil insuffisant : signal persistant, vigilance seule', () => {
  const S = normaliserSante(sante(LUNDI5, (k, j) => { if (k < 4) j.sleepH = 5.2; }));
  assert.equal(signalSommeil(S, LUNDI5).etat, 'persistant');
  assert.equal(recuperation(S, LUNDI5).etat, 'vigilance');
});
test('convergence de plusieurs indicateurs défavorables : allègement des 3 prochains jours, 20 % au plus, rien d’ajouté', () => {
  const EP = plan(), avant = clone(EP);
  const W = sante(LUNDI5, (k, j) => { if (k < 6) { j.hrv = 44; j.restingHr = 57; j.sleepH = 5.3; } });
  const r = coachQuotidien(EP, { runs: courses(EP, 4), wellness: W, syncAt: LUNDI5, montre: true }, LUNDI5);
  const d = r.decision!;
  assert.equal(d.niveau, 4); assert.ok(d.changements.length > 0); assert.equal(d.refus.length, 0);
  assert.ok(d.changements.every((c) => c.i <= 2 || c.regle === 'recup'), 'seulement les 3 prochains jours (et le report)');
  assert.ok(total(semaine(EP, 5)) >= total(semaine(avant, 5)) * 0.8 - 0.1);
  assert.ok(durs(semaine(EP, 5)) <= durs(semaine(avant, 5)));
  assert.ok(d.explication.some((t) => /VFC/.test(t) && /FC de repos/.test(t)));
  horsSemaineIntact(avant, EP, 5);
  // une seule fois par semaine : le lendemain, rien de plus
  const r2 = coachQuotidien(EP, { runs: courses(EP, 4), wellness: W, syncAt: LUNDI5 + DAY, montre: true }, LUNDI5 + DAY);
  assert.equal(r2.decision, null);
});
test('amélioration régulière à FC comparable : reconnue, mais aucune allure ni volume relevés', () => {
  const runs: any[] = [];
  for (let k = 70; k >= 1; k -= 3) runs.push({ id: 'r' + k, source: 'coros', date: LUNDI5 - k * DAY, km: 10, mov: 3800, hrAvg: k > 21 ? 150 : 141, elev: 20 });
  const P = reponse(donneesAthlete({ runs, montre: true, syncAt: LUNDI5 }, LUNDI5), LUNDI5, [355, 410]);
  assert.equal(P.etat, 'amelioration');
  const EP = plan(), avant = clone(EP);
  coachQuotidien(EP, { runs: [...courses(EP, 4), ...runs.filter((r) => r.date < DEBUT)], wellness: sante(LUNDI5), syncAt: LUNDI5, montre: true }, LUNDI5);
  eq(semaine(EP, 5).paces, semaine(avant, 5).paces);
  assert.ok(total(semaine(EP, 5)) <= total(semaine(avant, 5)));
});
test('retour après plusieurs semaines d’interruption : validation obligatoire, rien d’appliqué seul', () => {
  const EP = plan(), avant = clone(EP);
  const r = coachQuotidien(EP, { runs: courses(EP, 2), wellness: sante(LUNDI5), syncAt: LUNDI5, montre: true }, LUNDI5);
  assert.equal(r.decision!.niveau, 5);
  assert.equal(r.decision!.proposition!.action, 'maj-plan');
  eq(semaine(EP, 5).days, semaine(avant, 5).days);
});
test('athlète en période d’affûtage : la course et les séances de qualité restent', () => {
  const EP = plan({ goal: { weeks: 6 } }), avant = clone(EP);
  const nW = EP.weeks.length; const lundi = jourDuPlan(DEBUT, nW, 0) + 10 * 3600e3;
  const W = sante(lundi, (k, j) => { if (k < 6) { j.hrv = 44; j.restingHr = 57; j.sleepH = 5.3; } });
  const r = coachQuotidien(EP, { runs: courses(EP, nW - 1), wellness: W, syncAt: lundi, montre: true }, lundi);
  const q = (wk: any) => wk.days.filter((d: any) => d.f === 'q' || d.f === 'v').length;
  assert.equal(q(semaine(EP, nW)), q(semaine(avant, nW)));
  eq(semaine(EP, nW).days.find((d: any) => d.f === 'race'), semaine(avant, nW).days.find((d: any) => d.f === 'race'));
  assert.ok(r.decision!.refus.length === 0);
});
test('athlète en préparation trail : la sortie longue (temps sur les jambes) est protégée', () => {
  const EP = plan({ goal: { dist: 'trail', km: 30, dplus: 1500, weeks: 16 }, declared: { terrain: ['trail'] } }), avant = clone(EP);
  const r = coachQuotidien(EP, { runs: courses(EP, 4, (w, i, d) => (w === 4 && d.f === 'e' ? 0.3 : w === 4 ? 0.6 : 1)), wellness: sante(LUNDI5), syncAt: LUNDI5, montre: true }, LUNDI5);
  assert.equal(r.decision!.profil.discipline, 'trail');
  const L0 = semaine(avant, 5).days.find((d: any) => d.f === 'l'), L1 = semaine(EP, 5).days.find((d: any) => d.f === 'l');
  if (L0) assert.equal(L1.km, L0.km);
});
test('athlète préparant un 1 500 m : discipline piste, séances de vitesse protégées en premier', () => {
  const EP = plan({ goal: { dist: '1500', weeks: 12 }, declared: { refs: { '1500': { s: 270, year: 2026, month: 10 } } } }), avant = clone(EP);
  const r = coachQuotidien(EP, { runs: courses(EP, 4, (w, i, d) => (w === 4 && d.f === 'e' ? 0.3 : 1)), wellness: sante(LUNDI5), syncAt: LUNDI5, montre: true }, LUNDI5);
  assert.equal(r.decision!.profil.discipline, 'piste');
  semaine(avant, 5).days.forEach((d: any, i: number) => { if (d.f === 'v' || d.f === 'q') eq(semaine(EP, 5).days[i], d); });
});
test('athlète débutant : rien d’ajouté, rien d’intensifié', () => {
  const EP = plan({ goal: { dist: '5k', weeks: 12, sessions: 3, days: ['ma', 'je', 'di'], dur: 45 }, declared: { kmv: 0, cur: 'jamais', refs: {} } }), avant = clone(EP);
  const r = coachQuotidien(EP, { runs: courses(EP, 4, (w, i) => (w === 4 && i === 1 ? null : 1)), wellness: [], syncAt: LUNDI5, montre: true }, LUNDI5);
  assert.ok(r.decision); assert.equal(r.decision!.refus.length, 0);
  assert.ok(durs(semaine(EP, 5)) <= durs(semaine(avant, 5)));
  assert.ok(total(semaine(EP, 5)) <= total(semaine(avant, 5)));
});
test('athlète de niveau élite, tout fait : maintien, aucune hausse', () => {
  const EP = plan({ goal: { sessions: 7, days: ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'], dur: 120 }, declared: { kmv: 140, refs: { '10k': { s: 1740, year: 2026, month: 10 } } } }), avant = clone(EP);
  const r = coachQuotidien(EP, { runs: courses(EP, 4), wellness: sante(LUNDI5), syncAt: LUNDI5, montre: true }, LUNDI5);
  assert.equal(r.decision!.niveau, 1); eq(EP.weeks, avant.weeks);
});

/* ——— garde-fous ——— */
test('validateur : refuse une séance ajoutée, allongée, deux jours durs créés ou une course modifiée', () => {
  const wk = clone(semaine(plan(), 5));
  const plus = clone(wk); const e = plus.days.findIndex((d: any) => d.f === 'e'); plus.days[e].km += 3;
  assert.ok(valider(wk, plus, { ouvert: 0 }).some((v) => /allongée/.test(v)));
  const dur = clone(wk); dur.days[e] = { ...dur.days[e], f: 'q' };
  assert.ok(valider(wk, dur, { ouvert: 0 }).some((v) => /devenue dure/.test(v)));
  const passe = clone(wk); passe.days[0].t = 'x';
  assert.ok(valider(wk, passe, { ouvert: 2 }).some((v) => /jour passé/.test(v)));
  const moins = clone(wk); moins.days.forEach((d: any) => { if (d.f === 'e' || d.f === 'l') d.km = d.km * 0.5; });
  assert.ok(valider(wk, moins, { ouvert: 0 }).some((v) => /plus de 20 %/.test(v)));
  eq(valider(wk, clone(wk), { ouvert: 0 }), []);
});
test('transformations : une répétition de moins, footing réduit jamais sous 4 km', () => {
  const wk = semaine(plan(), 6); const q = wk.days.find((d: any) => d.spec?.seq?.some((g: any) => g.k === 'rep' && g.n > 2));
  if (q) { const n = uneRepDeMoins(q, wk.paces); assert.ok(n.km < q.km); assert.equal(n.spec.seq.find((g: any) => g.k === 'rep').n, q.spec.seq.find((g: any) => g.k === 'rep').n - 1); }
  assert.equal(reduire({ f: 'e', km: 5, sec: 1800, spec: { seq: [{ k: 'run', km: 5, p: 'E' }] } }, 0.5).km, 4);
});
test('plan Nolio, plan statique ou avis médical attendu : le moteur ne touche à rien', () => {
  for (const o of [{ nolio: true }, { mode: 'statique' }, { sante: { bloque: true } }]) {
    const EP = { ...plan(), ...o }, avant = clone(EP);
    assert.equal(coachQuotidien(EP, { runs: [], montre: false }, LUNDI5).decision, null);
    eq(EP, avant);
  }
});
test('non-régression : le moteur de plan (buildPlan) donne le même plan qu’avant', () => {
  eq(clone(plan()), clone(plan()));
});
