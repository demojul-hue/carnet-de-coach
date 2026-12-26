import test from 'node:test';
import assert from 'node:assert/strict';
import { vdotOf, timeOf, pacesOf, merge, buildPlan, check, mmss, proposeVolume, fvdotPause } from '../src/core/engine.ts';
import { PROFILS } from './profils200.ts';

test('Moteur : VDOT de Daniels (10 km en 45:10 → 45,1 ; 2:00:35 au marathon → ≈ 85,5)', () => {
  assert.equal(Math.round(vdotOf(10000, 2710) * 10) / 10, 45.1);
  assert.ok(Math.abs(vdotOf(42195, 7235) - 85.5) < 0.3);
  assert.ok(Math.abs(timeOf(45.1, 10000) - 2710) < 5);
  const P = pacesOf(50); assert.ok(P.E[1] > P.E[0] && P.E[0] > P.M && P.M > P.T && P.T > P.I && P.I > P.R);
});

test('Moteur : 200 profils simulés, du débutant au niveau mondial, passent toutes les règles', () => {
  assert.equal(PROFILS.length, 200);
  const bad = PROFILS.map((p) => [p.id, check(buildPlan(p.input), p.input)]).filter(([, x]) => (x as any[]).length);
  assert.deepEqual(bad, []);
});

test('Moteur : un débutant qui vise un marathon garde sa course, avec un statut honnête, et le message le dit', () => {
  // audit du 18 déc. 2026 (choix de judo) : plus de déclassement, la vraie course reste le jour J avec son statut
  const p = PROFILS.find((x) => x.ci === 0 && x.input.goal.dist === 'mara');
  const pl = buildPlan(p.input);
  assert.equal(pl.goalM, 42195);
  assert.ok(['non', 'conditions'].includes(pl.statut), pl.statut);
  assert.ok(pl.notes.some((n: any) => n.k === 'faisable' && /marathon/i.test(n.t)));
  assert.ok(pl.weeks.slice(0, 4).every((w: any) => w.days.every((s: any) => !['q', 'v'].includes(s.f))));
});

test('Moteur : volume et chronos réglés dans l’onboarding prioritaires ; un chrono déclaré qui ne colle pas reste signalé', () => {
  const r = merge({ year: 2026, watch: { km4w: 40, perfs: [{ m: 10000, s: 2710, year: 2026, month: 11 }] }, declared: { kmv: 20, refs: { '10k': { s: 2500, year: 2026, month: 11 } } } });
  assert.equal(r.profile.kmWeek, 20); assert.equal(r.src.kmWeek, 'déclaré');
  assert.equal(r.profile.vdot, 49.5); assert.match(r.src.vdot, /^déclaré/); assert.equal(r.warn.length, 1); assert.match(r.warn[0], /garde ta saisie/);
});

test('Moteur : une performance ancienne n’est pas périmée d’office ; elle suit l’entraînement depuis', () => {
  const DAY = 864e5, now = Date.UTC(2026, 11, 3);
  const runs = (fn: (d: number) => number) => { const r = []; for (let d = 360; d >= 0; d -= 2) { const s = fn(d); if (s) r.push({ t: now - d * DAY, km: 10, sec: 10 * s, hr: 150 }); } return r; };
  const base = { year: 2026, declared: { refs: { '10k': { s: 2710, year: 2026, month: 5 } } } };
  assert.equal(merge(base).profile.vdot, 45.1); // sans données : gardée telle quelle
  // le cardio de la montre ne corrige plus le chrono (choix de Julien, 7 déc. 2026 : cardio souvent faux)
  assert.equal(merge({ ...base, watch: { hrMaxMeasured: 190, hrRest: 50, runs: runs((d) => (d > 200 ? 330 : d > 100 ? 320 : 310)) } }).profile.vdot, 45.1);
  assert.ok(merge({ ...base, watch: { runs: runs((d) => (d < 60 && d > 25 ? 0 : 330)) } }).profile.vdot < 45.1); // pause de 5 semaines
  // pause, mais une séance depuis vaut autant que le chrono : pas de baisse (choix de judo, 12 déc. 2026)
  const conf = merge({ ...base, watch: { runs: [...runs((d) => (d < 60 && d > 25 ? 0 : 330)), { t: now - 10 * DAY, km: 10, sec: 2700, hr: 170 }] } });
  assert.equal(conf.profile.vdot, 45.1); assert.match(conf.src.vdot, /confirmé/);
  // une séance aberrante (vélo, GPS : +8 points et plus) ne confirme rien
  assert.ok(merge({ ...base, watch: { runs: [...runs((d) => (d < 60 && d > 25 ? 0 : 330)), { t: now - 10 * DAY, km: 10, sec: 1500 }] } }).profile.vdot < 45.1);
});

test('Moteur : baisse après une pause = tableau de Daniels (FVDOT-1, FVDOT-2 avec sport croisé)', () => {
  assert.equal(fvdotPause(3), 1); assert.equal(fvdotPause(5), 1);
  assert.equal(fvdotPause(28), 0.931); assert.equal(fvdotPause(28, true), 0.965);
  assert.ok(Math.abs(fvdotPause(17.5) - (0.973 + 0.952) / 2) < 1e-9);
  assert.equal(fvdotPause(200), 0.8); assert.equal(fvdotPause(200, true), 0.9);
  for (let j = 5; j < 80; j++) assert.ok(fvdotPause(j + 1) <= fvdotPause(j) && fvdotPause(j + 1, true) <= fvdotPause(j, true), 'jamais de remontée');
});

test('Moteur : pause comptée sur toutes les sorties, marche en montagne = sport croisé (Daniels FVDOT-2)', () => {
  const DAY = 864e5, now = Date.UTC(2026, 11, 3), t0 = Date.UTC(2026, 6, 15);
  const base = { now, declared: { refs: { '5k': { s: 968, year: 2026, month: 7 } } } }, raw = merge(base).profile.vdot;
  // séances avec cardio des 120 derniers jours seulement, mais sorties tout l'été : pas de pause inventée
  const runs = [] as any[]; for (let d = 110; d >= 0; d -= 2) runs.push({ t: now - d * DAY, km: 10, sec: 2700, hr: 150 });
  const jours = [] as number[]; for (let x = t0 + DAY; x < now; x += 2 * DAY) jours.push(x);
  assert.equal(merge({ ...base, watch: { runs, jours } }).profile.vdot, raw);
  // 4 semaines sans courir en août : FVDOT-1 = 0,931 ; avec 3 h de marche en montagne par semaine : FVDOT-2 = 0,965
  const trou = jours.filter((x) => x < Date.UTC(2026, 7, 1) || x > Date.UTC(2026, 7, 29));
  const v1 = merge({ ...base, watch: { runs, jours: trou, croise: [] } }).profile.vdot;
  const marche = [] as any[]; for (let x = Date.UTC(2026, 7, 2); x < Date.UTC(2026, 7, 28); x += 2 * DAY) marche.push({ t: x, sport: 'rando', sec: 3600 * 1.5 });
  const v2 = merge({ ...base, watch: { runs, jours: trou, croise: marche } });
  // pause d'environ 31 jours (sorties un jour sur deux autour du trou)
  assert.ok(v1 >= raw * fvdotPause(33) - 0.1 && v1 <= raw * fvdotPause(28) + 0.1, `sans sport croisé ${v1}`);
  assert.ok(v2.profile.vdot >= raw * fvdotPause(33, true) - 0.1 && v2.profile.vdot <= raw * fvdotPause(28, true) + 0.1 && v2.profile.vdot > v1 + 1, `avec marche ${v2.profile.vdot}`);
  assert.match(v2.src.vdot, /sport croisé/);
});

test('Moteur : un temps mesuré à deux fois le chrono visé est écarté (bug du 12 déc. 2026 : 49:00 visé, estimé à 25 min)', () => {
  const now = Date.UTC(2026, 11, 12), goal = { type: 'course', dist: '10k', target: 2940 };
  // une activité aberrante donne des « meilleurs temps » sur plusieurs distances à la fois (l'isolement ne les voit pas)
  const perfs = [{ m: 5000, s: 760, year: 2026, month: 11 }, { m: 10000, s: 1560, year: 2026, month: 11 }, { m: 3000, s: 440, year: 2026, month: 11 }];
  const r = merge({ now, goal, watch: { perfs }, declared: { niveauConnu: 81 } });
  assert.ok(!(r.profile.vdot > 55), `niveau ${r.profile.vdot}`);
  assert.ok(r.warn.some((w) => /erreur de mesure/.test(w)));
  // sans chrono visé : rien ne change
  assert.ok(merge({ now, goal: { type: 'course', dist: '10k' }, watch: { perfs } }).profile.vdot > 75);
  // un vrai coureur rapide qui vise large garde son niveau (dans les 12 points)
  assert.equal(merge({ now, goal: { ...goal, target: 2400 }, watch: { perfs: [{ m: 10000, s: 2010, year: 2026, month: 11 }] } }).profile.vdot, 63.9);
});

test('Moteur : objectif hors de portée, la course choisie reste le jour J (jamais de déclassement)', () => {
  const pls = PROFILS.map((p) => buildPlan({ ...p.input, goal: { ...p.input.goal, target: 3000 } })).filter((pl: any) => pl.course);
  assert.ok(pls.some((pl: any) => pl.statut === 'non' || pl.statut === 'conditions'), 'au moins un objectif hors de portée');
  for (const pl of pls) { assert.ok(!pl.goalAsked || pl.goalAsked === pl.goalM, `${pl.goalAsked} → ${pl.goalM}`); }
});

test('Moteur : 1 000 profils tirés au hasard ne font rien planter', () => {
  let seed = 3; const r = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; const pick = <T,>(a: T[]): T => a[Math.floor(r() * a.length)];
  const D = ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'];
  for (let i = 0; i < 1000; i++) {
    let days = D.filter(() => r() < 0.5); if (!days.length) days = ['di'];
    const inp = { year: 2026, watch: r() < 0.3 ? { km4w: Math.round(r() * 120), long30: Math.round(r() * 30) } : {}, declared: { kmv: pick([null, 0, 5, 40]), cur: pick([null, 'jamais', 'rep', 'reg']), sante: pick([{}, { coeur: 'oui' }, { blessure: 'oui' }]) }, goal: { type: pick(['course', 'regulier']), dist: pick(['5k', '10k', 'semi', 'mara']), weeks: pick([2, 8, 20]), sessions: pick([1, 3, 5, 7]), days, long: pick(days), dur: pick([30, 60, 90]) } };
    const pl = buildPlan(inp);
    assert.ok(pl.weeks.length >= 1 && pl.weeks.every((w: any) => w.days.every((s: any) => s.km >= 0 && !Number.isNaN(s.sec))));
  }
});

test('Moteur : plan 5 km varié — plusieurs formes de séance, jamais la même deux semaines de suite au même jour', () => {
  const input = { year: 2026, declared: { kmv: 85, refs: { '5k': { s: 16 * 60 + 30, year: 2026 } } }, goal: { type: 'course', dist: '5k', weeks: 12, sessions: 6, days: ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'], long: 'di', dur: 90 } };
  const pl = buildPlan(input);
  assert.deepEqual(check(pl, input), []);
  const q = pl.weeks.filter((w: any) => !w.light && w.ph < 3).map((w: any) => w.days.map((s: any) => (['q', 'v'].includes(s.f) ? s.t.replace(/\d+ ×/g, '# ×') : '')));
  const formes = new Set(q.flat().filter(Boolean));
  assert.ok(formes.size >= 6, `${formes.size} formes : ${[...formes].join(' | ')}`);
  for (let i = 1; i < q.length; i++) q[i].forEach((t: string, d: number) => { if (t) assert.notEqual(t, q[i - 1][d], `semaine ${i + 1}, jour ${d} : ${t}`); });
  assert.ok([...formes].some((t: any) => /Pyramide|Échelle|30\/30|Mona/.test(t)));
});

test('Moteur : la course principale est posée le jour choisi, pas forcément le jour de la sortie longue', () => {
  const input = { year: 2026, declared: { kmv: 50, refs: { '10k': { s: 2700, year: 2026 } } }, goal: { type: 'course', dist: '10k', weeks: 10, raceDay: 5, sessions: 4, days: ['ma', 'je', 'sa', 'di'], long: 'di', dur: 60 } };
  const pl = buildPlan(input), last = pl.weeks[pl.weeks.length - 1];
  assert.equal(last.days.findIndex((s: any) => s.f === 'race'), 5);
  assert.notEqual(last.days[6].f, 'l');
  assert.deepEqual(check(pl, input), []);
});

test('Moteur : courses intermédiaires — posées à leur date, allégé avant, récupération après, plan toujours sûr', () => {
  const input = { year: 2026, declared: { kmv: 60, refs: { semi: { s: 5700, year: 2026 } } }, goal: { type: 'course', dist: 'mara', weeks: 18, sessions: 5, days: ['ma', 'me', 'je', 'sa', 'di'], long: 'di', dur: 75,
    others: [{ m: 10000, w: 6, d: 6, prio: 'B', name: '10 km du parc' }, { m: 21097.5, w: 12, d: 6, prio: 'A', name: 'Semi de printemps', target: 5500 }] } };
  const pl = buildPlan(input);
  const r1 = pl.weeks[5].days[6], r2 = pl.weeks[11].days[6];
  assert.equal(r1.f, 'race'); assert.equal(r1.t, '10 km du parc'); assert.equal(r1.prio, 'B');
  assert.equal(r2.f, 'race'); assert.equal(r2.sec, 5500); assert.equal(r2.prio, 'A');
  // veille facile, et 7 jours sans intensité après le semi (21 km / 3)
  assert.ok(!['q', 'v', 'l'].includes(pl.weeks[11].days[5].f));
  for (let g = 11 * 7 + 7; g <= 11 * 7 + 6 + 7; g++) { const s = pl.weeks[Math.floor(g / 7)].days[g % 7]; assert.ok(!['q', 'v', 'l'].includes(s.f), `jour ${g}`); }
  assert.ok(pl.notes.some((x: any) => x.k === 'courses'));
  assert.deepEqual(check(pl, input), []);
  assert.equal(pl.weeks[pl.weeks.length - 1].days.filter((s: any) => s.f === 'race').length, 1);
});

test('Moteur : 200 profils avec une course intermédiaire (5 km, 10 km ou semi) et un jour de course choisi passent toutes les règles', () => {
  const bad: string[] = [];
  for (const p of PROFILS) {
    const G = (p.input as any).goal || {}; if (G.type !== 'course' || !(G.weeks >= 8)) continue;
    for (const [m, prio, f] of [[10000, 'B', 0.5], [21097.5, 'A', 0.6], [5000, 'B', 0.3]] as const) {
      const input = { ...p.input, goal: { ...G, others: [{ m, w: Math.max(1, Math.floor(G.weeks * f)), d: 6, prio }], raceDay: (String(p.id).length * 3) % 7 } };
      const c = check(buildPlan(input), input); if (c.length) bad.push(`${p.id} ${m} ${c[0].msg}`);
    }
  }
  assert.deepEqual(bad, []);
});

test('Moteur : le volume réglé dans l’onboarding est le volume de départ, devant la mesure', () => {
  const base = { year: 2026, watch: { km4w: 40, long30: 12 }, declared: { kmv: 85, refs: { '10k': { s: 37 * 60, year: 2026 } } }, goal: { type: 'course', dist: '5k', weeks: 6, sessions: 6, days: ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'], long: 'di', dur: 90 } };
  const a = buildPlan(base), b = buildPlan({ ...base, declared: { ...base.declared, kmv: null } });
  assert.equal(a.kmNow, 85); assert.equal(a.src.kmWeek, 'déclaré'); assert.ok(a.weeks[0].vol >= 80, `semaine 1 : ${a.weeks[0].vol} km`);
  assert.equal(b.kmNow, 40); assert.equal(b.src.kmWeek, 'montre');
  assert.deepEqual(check(a, base), []);
});

test('Moteur : une performance mesurée aberrante (GPS, vélo) ne fixe pas le niveau ; elle est signalée', () => {
  const input = { year: 2026, watch: { km4w: 80, perfs: [
    { m: 1500, s: 245, year: 2026, month: 11 }, // 1500 m en 4:05 « mesuré » : erreur (VDOT ≈ 70+)
    { m: 5000, s: 18 * 60 + 23, year: 2026, month: 10 }, { m: 10000, s: 37 * 60 + 40, year: 2026, month: 9 } ] },
    declared: { kmv: 80, refs: { '3k': { s: 10 * 60 + 29, year: 2025 } } } };
  const r = merge(input);
  assert.ok(r.profile.vdot < 62, `VDOT ${r.profile.vdot}`);
  assert.ok(r.warn.some((w: string) => /1 500 m|1500/.test(w) && /erreur de mesure/.test(w)), r.warn.join(' | '));
  const ok = merge({ ...input, watch: { ...input.watch, perfs: input.watch.perfs.slice(1) } });
  assert.equal(ok.warn.filter((w: string) => /erreur de mesure/.test(w)).length, 0);
});

test('Moteur : une séance aberrante qui donne des « meilleurs temps » sur plusieurs distances ne fixe pas le niveau', () => {
  const input = { year: 2026, watch: { km4w: 80, perfs: [{ m: 1500, s: 230, year: 2026, month: 11 }, { m: 3000, s: 480, year: 2026, month: 11 }, { m: 5000, s: 820, year: 2026, month: 11 }] },
    declared: { kmv: 80, refs: { '5k': { s: 18 * 60 + 23, year: 2025 }, '3k': { s: 10 * 60 + 29, year: 2025 } } } };
  const r = merge(input);
  assert.ok(r.profile.vdot < 62, `VDOT ${r.profile.vdot}`);
  assert.equal(r.warn.filter((w: string) => /erreur de mesure/.test(w)).length, 3);
});

test('date du jour : une performance de 3 mois n’est pas décotée en janvier (date passée par l’appli)', () => {
  const perfs = [{ m: 10000, s: 2400, year: 2026, month: 10 }];
  const dec = merge({ now: Date.UTC(2026, 11, 5), watch: { perfs } });
  const jan = merge({ now: Date.UTC(2027, 0, 15), watch: { perfs } });
  assert.equal(jan.profile.vdot, dec.profile.vdot);
  assert.match(jan.src.vdot, /il y a environ 3 mois/);
  assert.doesNotMatch(jan.src.vdot, /plus d’un an/);
});

test('FC max : une valeur vue trop basse (sans effort à fond) est remplacée par la formule ; la saisie passe devant', () => {
  const a = merge({ now: Date.UTC(2026, 11, 5), watch: { hrMaxMeasured: 160, hrRest: 50 }, declared: { age: 40 } });
  assert.equal(a.profile.hrMax, 180); assert.equal(a.src.hrMax, 'formule de Tanaka');
  const b = merge({ now: Date.UTC(2026, 11, 5), watch: { hrMaxMeasured: 176 }, declared: { age: 40 } });
  assert.equal(b.profile.hrMax, 176); assert.equal(b.src.hrMax, 'mesurée dans tes sorties');
  const c = merge({ now: Date.UTC(2026, 11, 5), watch: { hrMaxMeasured: 176 }, declared: { age: 40, fcmax: 168 } });
  assert.equal(c.profile.hrMax, 168); assert.equal(c.src.hrMax, 'saisie');
});

test('allure R = allure du mile (Daniels) : 400 m en ≈ 1:14 à VDOT 60, pas plus vite que le 1 500 m', () => {
  const P = pacesOf(60);
  assert.ok(P.R * 0.4 > 73 && P.R * 0.4 < 75, `R/400 = ${P.R * 0.4}`);
  assert.ok(P.R > timeOf(60, 1500) / 1.5);
});

test('Moteur : footings tirés du chrono, l’allure courue en Z2 n’est qu’un repère (choix de Julien, 7 déc. 2026)', () => {
  const now = Date.UTC(2026, 11, 5);
  const runs = Array.from({ length: 12 }, (_, i) => ({ t: now - (i + 1) * 4 * 864e5, km: 12, sec: 12 * 342, hr: 140 })); // Z2 : 140 bpm, 5:42/km
  const refs = { semi: { s: 4440, year: 2026 } };
  const input = { year: 2026, now, watch: { km4w: 90, hrMaxMeasured: 193, hrRest: 55, runs }, declared: { kmv: 90, refs }, goal: { type: 'course', dist: '10k', weeks: 8, sessions: 6, days: ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'], long: 'di', dur: 120 } };
  const pl = buildPlan(input);
  // 70–80 % de la vitesse au seuil du plan (65–75 % jusqu'au 25 déc. 2026), et non 5:27–5:57 autour de l'allure de la montre
  assert.ok(Math.abs(pl.paces.E[0] - pl.paces.T / 0.8) < 1 && Math.abs(pl.paces.E[1] - pl.paces.T / 0.7) < 1, pl.paces.E.map(mmss).join('–'));
  assert.ok(pl.paces.REC >= pl.paces.E[1] + 9.5);
  assert.ok(pl.notes.some((n: any) => n.k === 'allures' && /Repère/.test(n.t) && /5:42/.test(n.t)));
  assert.deepEqual(check(pl, input), []);
  // sans montre : semi en 1:14 → 4:21–4:59 (choix de judo, 25 déc. 2026, après la revue coach des 1000 plans)
  const sans = buildPlan({ ...input, watch: { km4w: 90 } });
  assert.deepEqual(sans.paces.E.map(mmss), ['4:21', '4:59']);
});

test('Moteur : sans temps déclarés, une sortie à vélo enregistrée en course est écartée grâce au cardio', () => {
  const now = Date.UTC(2026, 11, 5);
  const runs = Array.from({ length: 20 }, (_, i) => ({ t: now - (i + 1) * 3 * 864e5, km: 10, sec: 10 * 300, hr: 145 }));
  const input = { year: 2026, now, watch: { km4w: 60, hrMaxMeasured: 190, hrRest: 50, runs,
    perfs: [{ m: 1500, s: 260, year: 2026, month: 11 }, { m: 3000, s: 530, year: 2026, month: 11 }, { m: 5000, s: 900, year: 2026, month: 11 }, { m: 10000, s: 1840, year: 2026, month: 11 }] }, declared: { kmv: 60 } };
  const r = merge(input);
  assert.ok(!r.profile.vdot || r.profile.vdot < 62, `VDOT ${r.profile.vdot}`);
  assert.ok(r.warn.filter((w: string) => /erreur de mesure/.test(w)).length >= 3, r.warn.join(' | '));
});

test('Objectif plus rapide que le niveau : volume au pic pour l’objectif, allures du niveau actuel toutes les semaines', () => {
  // audit du 18 déc. 2026 (choix de judo) : les allures ne glissent plus vers le chrono visé ; elles montent quand une course,
  // un test ou les séances le prouvent (Daniels). Le volume au pic reste dosé pour l'objectif.
  const now = Date.UTC(2026, 11, 5);
  const base = { now, declared: { kmv: 50, refs: { '10k': { s: 38 * 60 + 30, year: 2026 } } }, goal: { type: 'course', dist: '10k', weeks: 14, sessions: 5, days: ['ma', 'me', 'je', 'sa', 'di'], long: 'di', dur: 90 } };
  const sans = buildPlan(base);
  const avec = buildPlan({ ...base, goal: { ...base.goal, target: 36 * 60 } });
  assert.ok(avec.vdotBut > avec.vdot + 3, `${avec.vdot} → ${avec.vdotBut}`);
  assert.ok(avec.peak >= sans.peak, `pic ${sans.peak} → ${avec.peak}`);
  assert.ok(avec.notes.some((n: any) => n.k === 'cible' && /niveau actuel/.test(n.t)));
  for (const w of avec.weeks) assert.equal(Math.round(w.paces.T), Math.round(avec.paces.T), `S${w.w}`);
  assert.deepEqual(check(avec, { ...base, goal: { ...base.goal, target: 36 * 60 } }), []);
  const lent = buildPlan({ ...base, goal: { ...base.goal, target: 40 * 60 } });
  assert.equal(lent.vdotBut, lent.vdot); assert.equal(lent.peak, sans.peak);
});

test('Volume : plus de plafond à 1,7 × le volume actuel, la hausse reste de 10 % par semaine au plus (Buist 2008, Nielsen 2014)', () => {
  const now = Date.UTC(2026, 11, 5);
  const input = { now, declared: { kmv: 30, refs: { '10k': { s: 37 * 60, year: 2026 } } }, goal: { type: 'course', dist: '10k', weeks: 20, sessions: 6, days: ['lu', 'ma', 'me', 'je', 'sa', 'di'], long: 'di', dur: 120, target: 34 * 60 } };
  const pl = buildPlan(input);
  assert.ok(pl.peak > 30 * 1.7 + 10, `pic ${pl.peak}`);
  const full = pl.weeks.filter((w: any) => w.ph < 3 && !w.light).map((w: any) => w.vol);
  for (let i = 1; i < full.length; i++) assert.ok(full[i] <= Math.max(full[i - 1] * 1.12 + 1, full[i - 1] + 3), `${full[i - 1]} → ${full[i]}`);
  assert.ok(pl.notes.some((n: any) => n.k === 'volume'), 'le plan dit qu’il n’atteint pas le volume visé');
  assert.deepEqual(check(pl, input), []);
});

test('Moteur : le jour de piste choisi ne porte que des séances sur la piste', () => {
  const D = ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'];
  let n = 0; const bad: string[] = [];
  for (const p of PROFILS) {
    const g = p.input.goal; if (g.piste !== 'oui' || !g.pisteDays.length || g.pisteDays[0] === g.long) continue;
    const sante = (p.input.declared && p.input.declared.sante) || {};
    if (Object.values(sante).includes('oui')) continue; // blessure, cœur… : pas d'intensité au départ, voulu
    const pl = buildPlan(p.input), d = D.indexOf(g.pisteDays[0]);
    for (const wk of pl.weeks) { const s = wk.days[d]; n++; if (s.f === 'race' || s.f === 'r' || /lignes droites$|course/.test(s.t) && !s.spec.piste && wk.days.some((x: any) => x.f === 'race')) continue; if (!s.spec || !s.spec.piste) bad.push(`${p.id} s${wk.w} ${s.t}`); }
  }
  assert.ok(n > 300); assert.deepEqual(bad, []);
});

test('Moteur : le jour de piste reste sur la piste même à côté de la sortie longue', () => {
  const p = PROFILS.find((x) => x.ci >= 4 && !Object.values((x.input.declared && x.input.declared.sante) || {}).includes('oui'))!;
  const input = { ...p.input, goal: { ...p.input.goal, days: ['ma', 'je', 'sa', 'di'], sessions: 4, long: 'di', piste: 'oui', pisteDays: ['sa'] } };
  const pl = buildPlan(input);
  const q = pl.weeks.filter((w: any) => !w.light && w.ph < 3).map((w: any) => w.days[5]);
  assert.ok(q.length && q.every((s: any) => s.spec && s.spec.piste && s.spec.seq.some((g: any) => g.k === 'rep' || g.k === 'strides')), q.map((s: any) => s.t).join(' | '));
});

test('Moteur : « Changer de séance » propose d’autres séances de qualité qui gardent toutes les règles', () => {
  let n = 0; const bad: string[] = [];
  for (const p of PROFILS) {
    const pl = buildPlan(p.input);
    for (const wk of pl.weeks) wk.days.forEach((s: any, i: number) => {
      if (!s.alt) return;
      for (const a of s.alt) {
        n++;
        if (a.t === s.t) bad.push(`${p.id} même titre ${a.t}`);
        if (!!a.spec.piste !== !!s.spec.piste) bad.push(`${p.id} piste ${a.t}`);
        if (!a.spec.seq.some((g: any) => g.k === 'rep' || ['M', 'T'].includes(g.p))) bad.push(`${p.id} pas de qualité ${a.t}`);
        wk.days[i] = a; const c = check(pl, p.input); wk.days[i] = s;
        if (c.length) bad.push(`${p.id} ${a.t} : ${c[0]}`);
      }
    });
  }
  assert.ok(n > 1000, String(n)); assert.deepEqual(bad.slice(0, 5), []);
});

// 100 min par jour : à 65–75 % du seuil (footings plus lents, 7 déc. 2026), 90 min ne portaient plus 110 km
const marathonien = (o: any = {}) => ({ year: 2026, now: Date.UTC(2026, 11, 6), watch: { km4w: 85, long30: 26, perfs: [], hrMaxMeasured: 188, hrRest: 48, age: 35, sexe: 'h', volAn: { moy: 80, haut: 90, sem: 26 } }, strava: {},
  declared: { age: 35, sexe: 'h', kmv: 85, cur: 'reg', refs: { semi: { s: 4800, year: 2026 } }, sante: {}, sports: [] },
  goal: { type: 'course', dist: 'mara', weeks: 16, sessions: 6, days: ['lu', 'ma', 'me', 'je', 'sa', 'di'], long: 'di', dur: 100, piste: 'non', pisteDays: [], bi: 'non', doubles: 0, ...o } });

test('Moteur : le volume au pic choisi par le coureur est respecté (dans les limites de sécurité)', () => {
  const p110 = buildPlan(marathonien({ peak: 110 })), max = Math.max(...p110.weeks.map((w: any) => w.vol));
  // lot 3 du cahier du coach : la charge mécanique monte de 10 % au plus par semaine, l'entrée dans le travail spécifique
  // (VMA, seuil) ralentit la montée : le pic arrive à 5 % près au lieu de 3 km
  assert.ok(max <= 113 && max >= 110 * 0.95, `pic ${max}`); assert.deepEqual(check(p110, marathonien({ peak: 110 })), []);
  const p80 = buildPlan(marathonien({ peak: 80 }));
  assert.ok(Math.max(...p80.weeks.map((w: any) => w.vol)) <= 83, 'un pic plus bas que le volume actuel est respecté aussi');
  const p300 = buildPlan(marathonien({ peak: 300 }));
  assert.ok(Math.max(...p300.weeks.map((w: any) => w.vol)) <= 85 * 1.7 + 10);
  assert.ok(p300.notes.some((n: any) => n.k === 'volume' && /Tu vises 300/.test(n.t)), 'la note dit pourquoi le plan s’arrête plus bas');
});

test('Moteur : proposition de volume (6 mois, niveau, sécurité) que le plan sait atteindre', () => {
  const pr = proposeVolume(marathonien());
  assert.ok(pr && pr.hautAn === 90 && pr.bas <= pr.conseil && pr.conseil <= pr.haut && pr.haut <= pr.secu, JSON.stringify(pr));
  const pl = buildPlan(marathonien({ peak: pr.conseil, peakSrc: 'tempo' }));
  assert.ok(Math.abs(Math.max(...pl.weeks.map((w: any) => w.vol)) - pr.conseil) <= 3);
  assert.ok(pl.notes.some((n: any) => n.k === 'volume' && /proposition de Tempo/.test(n.t)));
  let n = 0;
  for (const p of PROFILS) { const q = proposeVolume(p.input); if (!q) continue; n++; const i2 = { ...p.input, goal: { ...p.input.goal, peak: q.conseil } }; const c = check(buildPlan(i2), i2); assert.deepEqual(c, [], `profil ${p.id} : ${c[0] && c[0].msg}`); }
  assert.ok(n > 120, String(n));
});

test('Moteur : marathon, allure marathon dans les sorties longues et répétition générale 3 semaines avant', () => {
  const pl = buildPlan(marathonien({ peak: 110 }));
  const spe = pl.weeks.filter((w: any) => w.ph === 2 && !w.light);
  // chaque semaine spécifique a de l'allure marathon : dans la sortie longue, ou (coureur confirmé, une semaine sur deux) dans
  // le tempo du jeudi, la longue restant facile pour que la séance du samedi soit vraie (Hansons, Pfitzinger ; 9 déc. 2026)
  assert.ok(spe.length >= 3 && spe.every((w: any) => w.days.some((s: any) => /allure marathon/.test(s.t))), spe.map((w: any) => w.days[6].t).join(' | '));
  assert.ok(spe.filter((w: any) => w.days.some((s: any) => s.f === 'l' && /allure marathon/.test(s.t))).length >= spe.length / 2);
  const rep = pl.weeks[pl.weeks.length - 4].days.find((s: any) => s.f === 'l');
  assert.match(rep.t, /Répétition générale/);
  const mp = rep.spec.seq.filter((g: any) => g.k === 'rep' && g.p === 'M').reduce((a: number, g: any) => a + g.n * g.d / 1000, 0);
  assert.ok(mp >= 18 && mp <= Math.min(Math.max(...pl.weeks.map((w: any) => w.vol)) * 0.2, 29) + 0.2, `${mp} km à l’allure marathon`);
  assert.ok(pl.weeks.filter((w: any) => w.ph === 1).some((w: any) => w.days.some((s: any) => /fin à l’allure marathon/.test(s.t))));
});

test('Moteur : semaine avec piste, l’autre séance de qualité se fait au temps ou à l’allure de course, pas en mètres', () => {
  let n = 0; const bad: string[] = [];
  for (const p of PROFILS) {
    const g = p.input.goal; if (g.piste !== 'oui' || !g.pisteDays.length) continue;
    for (const wk of buildPlan(p.input).weeks) {
      if (!wk.days.some((s: any) => s.spec && s.spec.piste && s.k)) continue;
      const dist = (x: any) => x.spec.seq.some((q: any) => q.k === 'rep' && q.d && !['M', 'T'].includes(q.p)) || (x.k === 'T' && x.spec.seq.some((q: any) => q.k === 'rep' && q.d));
      for (const s of wk.days) {
        if (!s.k || (s.spec && s.spec.piste)) continue; n++;
        if (['I', 'R'].includes(s.k) || dist(s)) bad.push(`${p.id} s${wk.w} ${s.t}`);
        for (const a of s.alt || []) if (['I', 'R'].includes(a.k) || dist(a)) bad.push(`${p.id} s${wk.w} autre : ${a.t}`);
      }
    }
  }
  assert.ok(n > 50, String(n)); assert.deepEqual(bad.slice(0, 6), []);
});

test('Moteur : après un changement sur la piste, l’autre séance de qualité a toujours une autre forme à proposer', () => {
  let n = 0; const bad: string[] = [];
  for (const p of PROFILS) {
    const g = p.input.goal; if (g.piste !== 'oui' || !g.pisteDays.length) continue;
    for (const wk of buildPlan(p.input).weeks) {
      const tr = wk.days.find((s: any) => s.spec && s.spec.piste && s.alt), ro = wk.days.find((s: any) => s.k && !(s.spec && s.spec.piste) && ['q', 'v'].includes(s.f));
      if (!tr || !ro) continue;
      for (const a of tr.alt) { if (a.k !== ro.k) continue; n++; if (!(ro.alt || []).some((x: any) => x.k && x.k !== a.k)) bad.push(`${p.id} s${wk.w} ${a.t} / ${ro.t}`); }
    }
  }
  assert.deepEqual(bad.slice(0, 5), []); assert.ok(n > 10, String(n));
});

test('Moteur : marathon, sortie longue jusqu’à 35 km dès VDOT 55 (choix de Julien, déc. 2026)', () => {
  const now = Date.UTC(2026, 11, 7);
  const input = { now, watch: { km4w: 90, long30: 25 }, declared: { kmv: 90, refs: { '10k': { s: 2220, year: 2026 } } }, goal: { type: 'course', dist: 'mara', weeks: 16, sessions: 6, days: ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'], long: 'di', dur: 180 } };
  const pl = buildPlan(input);
  const longs = pl.weeks.map((w: any) => Math.max(0, ...w.days.filter((s: any) => s.f !== 'race').map((s: any) => s.km || 0)));
  assert.ok(pl.vdot >= 55 && Math.max(...longs) >= 34 && Math.max(...longs) <= 35.5, `plus longue sortie ${Math.max(...longs)} km`);
});

test('Moteur : test d’effort saisi (input.test) prioritaire sur Karvonen et Daniels', () => {
  const now = Date.UTC(2026, 11, 7);
  const base = { now, watch: { km4w: 60, hrRest: 50, hrMaxMeasured: 188 }, declared: { kmv: 60, refs: { '10k': { s: 2400, year: 2026 } } }, goal: { type: 'course', dist: '10k', weeks: 12, sessions: 5, days: ['lu', 'ma', 'je', 'sa', 'di'], long: 'di', dur: 75 } };
  const sans = buildPlan(base);
  const test = { hrMax: 194, hrRest: 44, vt1: 158, vt2: 176, paceVt1: 300, paceVt2: 232, vma: 18.5, date: now - 30 * 864e5 };
  const avec = buildPlan({ ...base, test });
  assert.equal(avec.profile.hrMax, 194); assert.equal(avec.src.hrMax, 'test d’effort');
  assert.equal(avec.profile.hrRest, 44);
  assert.deepEqual(avec.hr, { vt1: 158, vt2: 176 });
  assert.ok(avec.paces.E[0] >= 305 && avec.paces.REC > avec.paces.E[1], 'footing plus lent que le 1er seuil');
  assert.equal(avec.paces.T, 232);
  assert.equal(avec.paces.I, Math.round(3600 / 18.5));
  assert.ok(avec.notes.some((n: any) => n.k === 'test'));
  assert.notDeepEqual(sans.hr, avec.hr);
  // première semaine : allures du test (le niveau visé fait ensuite progresser)
  assert.ok(Math.abs(avec.weeks[0].paces.T - 232) < 1 && Math.abs(avec.weeks[0].paces.I - 3600 / 18.5) < 1.5);
  assert.deepEqual(check(avec, { ...base, test }).filter((c: any) => c.rule === 'allures'), []);
  // test de plus d'un an : FC gardée, allures ignorées
  const vieux = buildPlan({ ...base, test: { ...test, date: now - 400 * 864e5 } });
  assert.equal(vieux.profile.hrMax, 194); assert.equal(vieux.paces.T, sans.paces.T);
  assert.ok(vieux.notes.some((n: any) => n.k === 'test' && /plus d’un an/.test(n.t)));
  // seuils incohérents : ignorés, avec un avertissement
  const faux = buildPlan({ ...base, test: { vt1: 180, vt2: 170 } });
  assert.deepEqual(faux.hr, sans.hr); assert.ok(faux.warn.some((w: string) => /2e seuil/.test(w)));
});

test('Moteur : affûtage du 10 km sur 2 semaines, 70 puis 50 % (choix de Julien, déc. 2026)', () => {
  const input: any = { year: 2026, declared: { kmv: 60, refs: { '10k': { s: 2400, year: 2026 } } }, goal: { type: 'course', dist: '10k', weeks: 12, sessions: 5, days: ['ma', 'me', 'je', 'sa', 'di'], long: 'di', dur: 90 } };
  const plan: any = buildPlan(input);
  const W = plan.weeks;
  assert.equal(W[10].ph, 3); assert.equal(W[11].ph, 3); assert.notEqual(W[9].ph, 3);
  assert.deepEqual(check(plan, input), []);
});

test('Moteur : allures variées (choix de Julien, déc. 2026) : pyramide et échelle selon la longueur, seuil qui finit plus vite, fin de sortie longue', () => {
  // allures voisines rangées : allure 3 km < I < allure 5 km < allure 10 km < seuil
  for (const vd of [35, 45, 55, 65, 75]) { const P: any = pacesOf(vd); assert.ok(P.R < P.K3 && P.K3 < P.I && P.I < P.K5 && P.K5 < P.K10 && P.K10 < P.T, `VDOT ${vd}`); }
  // l'allure 5 km reste celle de Daniels (VDOT 60 : 5 km en ≈ 16:39)
  assert.ok(Math.abs((pacesOf(60) as any).K5 * 5 - timeOf(60, 5000)) < 1 && Math.abs((pacesOf(60) as any).K3 * 3 - timeOf(60, 3000)) < 1);
  const kinds = new Set<string>(), longs: string[] = [];
  for (const dist of ['5k', '10k', 'semi']) {
    // 55 ans : pas « confirmé » au sens du moteur, donc les formes de seuil de Daniels (le confirmé fait du seuil fractionné
    // à la norvégienne depuis le 26 déc. 2026)
    const input: any = { year: 2026, declared: { age: 55, kmv: 90, refs: { semi: { s: 4440, year: 2026 } } }, goal: { type: 'course', dist, weeks: 14, sessions: 6, days: ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'], long: 'di', dur: 120 } };
    const plan: any = buildPlan(input);
    assert.deepEqual(check(plan, input), []);
    for (const wk of plan.weeks) for (const s of wk.days) {
      const reps = (s.spec?.seq || []).filter((g: any) => g.k === 'rep');
      if (/Pyramide|Échelle/.test(s.t)) for (const g of reps) assert.equal(g.p, g.d <= 400 ? 'K3' : g.d >= 1000 ? 'K5' : 'I', `${s.t} ${g.d} m`);
      reps.forEach((g: any) => kinds.add(g.p));
      if (s.f === 'l' && reps.length) { longs.push(`${dist} ${s.t}`); assert.ok(wk.paces[reps[0].p] > 0); }
      if (/le dernier à l’allure 10 km|les 5 dernières/.test(s.t)) assert.equal(reps[reps.length - 1].p, 'K10');
    }
    for (const wk of plan.weeks) assert.ok(wk.paces.K3 < wk.paces.I && wk.paces.K10 < wk.paces.T, `semaine ${wk.w}`);
  }
  for (const k of ['K3', 'K5', 'K10']) assert.ok(kinds.has(k), k);
  assert.ok(longs.some((t) => /^10k .*de fin au seuil/.test(t)) && longs.some((t) => /^10k .*de fin à l’allure marathon/.test(t)), longs.join(' / '));
  assert.ok(longs.some((t) => /^semi /.test(t)));
});

// jour de piste (e2e, 11 déc. 2026) : une course le vendredi (en charge, puis la course principale) ne fait plus passer
// le mercredi de piste en footing libre : le footing d'avant course reste sur la piste
test('jour de piste gardé avant une course posée en semaine', () => {
  const input = {"now": 1797011247372, "watch": {"km4w": 30, "long30": 22, "volAn": {"moy": 53, "haut": 61, "sem": 52}}, "strava": {}, "test": null, "declared": {"fcmax": null, "age": 30, "sexe": "h", "poids": 64, "taille": 178, "kmv": 70, "km": "60", "cur": "reg", "dur": "6-24", "refs": {"3000": {"s": 808, "year": 2026}, "10k": {"s": 2220, "year": 2025}, "semi": {"s": 6644, "year": 2026}}, "sante": {"coeur": "non", "poitrine": "non", "malaise": "non", "chronique": "non", "traitement": "non", "blessure": "non", "grossesse": "non", "encadre": "non"}, "santeAccord": null, "niveauConnu": 38.6, "sports": ["velo", "natation", "rando"], "h": "6", "ed": {"naiss": false, "sexe": false, "poids": false}}, "goal": {"type": "course", "dist": "semi", "km": null, "dplus": 0, "weeks": 13, "raceDay": 4, "others": [{"m": 10000, "w": 7, "d": 4, "prio": "C", "target": null, "name": "10 km du parc"}], "target": null, "sessions": 5, "days": ["lu", "me", "je", "ve", "di"], "long": "di", "dur": 60, "piste": "oui", "pisteDays": ["me"], "bi": "non", "doubles": 0}};
  const EP = buildPlan(input);
  const flat = EP.weeks.flatMap((w: any) => w.days);
  const hors = EP.weeks.map((w: any, k: number) => ({ s: w.days[2], g: k * 7 + 2 }))
    .filter(({ s, g }: any) => s.f !== 'race' && !flat.slice(Math.max(0, g - 4), g).some((x: any) => x.f === 'race'))
    .filter(({ s }: any) => !(s.spec && s.spec.piste)).map(({ s }: any) => s.t);
  assert.deepEqual(hors, []);
});

test('Seuil à la norvégienne (choix de judo, 26 déc. 2026) : le confirmé du 10 km fait 2 séances de seuil fractionné par semaine en développement', () => {
  const input: any = { year: 2026, declared: { age: 32, kmv: 70, refs: { '10k': { s: 2160, year: 2026 } } }, goal: { type: 'course', dist: '10k', weeks: 14, sessions: 6, days: ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'], long: 'di', dur: 90, durWe: 120 } };
  const plan: any = buildPlan(input);
  assert.deepEqual(check(plan, input), []);
  const dev = plan.weeks.filter((w: any) => w.ph === 1 && !w.light);
  assert.ok(dev.length >= 2);
  for (const w of dev) {
    const tn = w.days.filter((s: any) => /^Seuil fractionné/.test(s.t));
    assert.equal(tn.length, 2, `S${w.w} : ${w.days.map((s: any) => s.t).join(' | ')}`);
    // jamais la veille ni le lendemain de la sortie longue, jamais deux jours de suite
    const idx = w.days.map((s: any, i: number) => /^Seuil fractionné/.test(s.t) ? i : -1).filter((i: number) => i >= 0);
    assert.ok(idx.every((i: number) => i !== 5 && i !== 0) && idx[1] - idx[0] >= 2, idx.join(','));
    for (const s of tn) assert.ok(s.spec.seq.filter((g: any) => g.k === 'rep').every((g: any) => g.p === 'T'));
  }
});
