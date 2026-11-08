import test from 'node:test';
import assert from 'node:assert/strict';
import { genere, decoupage, rirSemaine, estDecharge, e1rm, chargePour, cible, ajuste, echauffement, disques, records, estRecord, volumeSemaine, recuperation, fatigue, semaineMeso, debutPourDecharge, prochaine, minutes, type Reponses, type SeanceFaite, type Prescrit } from '../src/core/muscu.ts';
import { EXO, EXOS, possibles, MATERIEL } from '../src/core/exosMuscu.ts';
import { intro, exercice, serie, reposTxt, apres, fin, kg } from '../src/core/muscuVoix.ts';

const R = (o: Partial<Reponses> = {}): Reponses => ({ objectif: 'muscle', niveau: 2, jours: [0, 1, 3, 4], duree: 60, materiel: 'salle', priorites: [], genes: [], course: 0, ...o });
const H = 3600e3, DAY = 24 * H;

test('bibliothèque : identifiants uniques, matériel connu, chaque schéma faisable au poids du corps ou presque', () => {
  assert.equal(new Set(EXOS.map((e) => e.id)).size, EXOS.length);
  for (const e of EXOS) { assert.ok(e.m.length && e.cue.endsWith('.'), e.id); for (const q of e.eq) assert.ok(MATERIEL.salle.includes(q)); }
  for (const pat of ['squat', 'charniere', 'poussee_h', 'poussee_v', 'tirage_h', 'tirage_v', 'abdos'] as const) assert.ok(possibles(pat, 'pdc', []).length, pat);
});

test('découpage : 2 à 6 jours, débutant plafonné à 4 séances', () => {
  assert.deepEqual(decoupage(2, 2).types, ['FA', 'FB']);
  assert.deepEqual(decoupage(3, 1).types, ['FA', 'FB', 'FC']);
  assert.deepEqual(decoupage(4, 2).types, ['UA', 'LA', 'UB', 'LB']);
  assert.equal(decoupage(6, 3).types.length, 6);
  assert.equal(decoupage(6, 1).types.length, 4);
});

test('programme : chaque muscle au moins dans la zone basse, durée tenue, pas deux fois le même exercice dans une séance', () => {
  for (const jours of [[0, 3], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4, 5]]) for (const duree of [45, 60, 90]) {
    const p = genere(R({ jours, duree }));
    assert.equal(p.seances.length, jours.length);
    for (const s of p.seances) { assert.ok(s.minutes <= duree + 8, `${s.nom} ${s.minutes} > ${duree}`); assert.equal(new Set(s.exos.map((x) => x.exo.id)).size, s.exos.length); assert.ok(s.exos.length >= 4); }
    if (jours.length >= 3 && duree >= 60) for (const m of ['pecs', 'dos', 'quadriceps', 'epaules'] as const) assert.ok(p.volume[m] >= 6, `${m} ${p.volume[m]} (${jours.length} j, ${duree} min)`);
  }
});

test('programme : matériel, gênes, priorités et course respectés', () => {
  const maison = genere(R({ materiel: 'maison' }));
  for (const s of maison.seances) for (const x of s.exos) assert.ok(x.exo.eq.every((q) => MATERIEL.maison.includes(q)), x.exo.id);
  const dos = genere(R({ genes: ['dos'] }));
  for (const s of dos.seances) for (const x of s.exos) assert.ok(!(x.exo.gene || []).includes('dos'), x.exo.id);
  const base = genere(R()), prio = genere(R({ priorites: ['pecs'] }));
  assert.ok(prio.volume.pecs > base.volume.pecs);
  const coureur = genere(R({ course: 2 }));
  assert.ok(coureur.volume.quadriceps < base.volume.quadriceps);
  assert.ok(coureur.notes.length > 0);
});

test('mésocycle : RIR qui descend, décharge en semaine 5 avec moitié des séries', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map((s) => rirSemaine(s, { niveau: 2, objectif: 'muscle' })), [3, 2, 2, 1, 4]);
  assert.ok(estDecharge(4) && !estDecharge(3) && estDecharge(9));
  const s0 = genere(R(), 0), s4 = genere(R(), 4);
  assert.ok(s4.decharge && s4.volume.pecs <= Math.ceil(s0.volume.pecs / 2) + 2);
  const f = genere(R({ objectif: 'force' }), 3); const main = f.seances[0].exos[0];
  assert.ok(main.main && main.reps[0] === 3 && main.reps[1] === 3 && main.repos === 180);
});

test('1RM estimé (Epley) et charge pour un nombre de répétitions', () => {
  assert.equal(e1rm(100, 1), 100);
  assert.ok(Math.abs(e1rm(100, 10) - 133.33) < 0.01);
  assert.ok(Math.abs(e1rm(100, 8, 2) - e1rm(100, 10)) < 1e-9);
  assert.equal(chargePour(133.33, 10, 0, 2.5), 100);
  assert.equal(chargePour(133.33, 8, 2, 2.5), 100);
  assert.equal(chargePour(133.33, 5, 2, 2.5), 107.5);
});

const P = (id: string, reps: [number, number], rir = 2): Prescrit => ({ exo: EXO[id], cle: 'UA:0', series: 3, reps, rir, repos: 150, main: true, alt: [id] });
const fait = (id: string, sets: [number, number, number][], t = 0): SeanceFaite => ({ t, type: 'UA', idx: 0, sem: 0, duree: 50, exos: [{ id, cle: 'UA:0', series: sets.map(([w, reps, rir]) => ({ w, reps, rir })) }] });

test('double progression : on monte quand tout le haut de la fourchette est fait, on garde sinon, on baisse si c’est trop dur', () => {
  const p = P('dc', [6, 10]);
  assert.deepEqual(cible(p, []), { w: null, reps: 8, note: 'nouveau' });
  assert.deepEqual(cible(p, [fait('dc', [[60, 10, 2], [60, 10, 2], [60, 10, 1]])]), { w: 62.5, reps: 6, note: 'monte' });
  assert.deepEqual(cible(p, [fait('dc', [[60, 8, 2], [60, 7, 1], [60, 6, 1]])]), { w: 60, reps: 9, note: 'garde' });
  assert.equal(cible(p, [fait('dc', [[60, 4, 0], [60, 3, 0]])]).note, 'baisse');
  assert.ok((cible(p, [fait('dc', [[60, 4, 0]])]).w ?? 99) < 60);
  assert.deepEqual(cible(p, [fait('dc', [[60, 8, 2]])], true), { w: 52.5, reps: 6, note: 'decharge' });
  // répétitions fixes (force) : charge tirée du 1RM estimé
  const f = cible(P('squat', [5, 5], 2), [fait('squat', [[100, 6, 2]])]);
  assert.equal(f.note, 'calcul'); assert.equal(f.w, 102.5);
  // poids du corps : on progresse en répétitions
  assert.deepEqual(cible(P('pompes', [8, 20]), [fait('pompes', [[0, 12, 2], [0, 10, 1]])]), { w: 0, reps: 13, note: 'reps' });
});

test('ajustement pendant la séance selon le ressenti', () => {
  const p = P('dc', [6, 10], 2);
  assert.deepEqual(ajuste(p, 60, { w: 60, reps: 8, rir: 3 }, 8), { w: 62.5, note: 'monte' });
  assert.deepEqual(ajuste(p, 60, { w: 60, reps: 8, rir: 2 }, 8), { w: 60, note: 'garde' });
  assert.deepEqual(ajuste(p, 60, { w: 60, reps: 4, rir: 0 }, 8), { w: 57.5, note: 'baisse' });
  assert.deepEqual(ajuste(P('squat', [6, 10]), 140, { w: 140, reps: 10, rir: 3 }, 8), { w: 145, note: 'monte' });
  // première série d'un exercice nouveau : la charge de travail se calcule
  const c = ajuste(p, 50, { w: 50, reps: 12, rir: 1 }, 8, true); assert.equal(c.note, 'calcul'); assert.ok(c.w > 50 && c.w <= 55, String(c.w));
});

test('échauffement et disques', () => {
  assert.deepEqual(echauffement(100, EXO.squat), [{ w: 40, reps: 8 }, { w: 60, reps: 5 }, { w: 80, reps: 3 }]);
  assert.deepEqual(echauffement(30, EXO.squat), [{ w: 20, reps: 8 }, { w: 22.5, reps: 3 }]);
  assert.deepEqual(echauffement(15, EXO['dc-h']), []);
  assert.deepEqual(echauffement(60, EXO['curl-h']), []);
  assert.deepEqual(disques(100), [25, 15]);
  assert.deepEqual(disques(62.5), [20, 1.25]);
  assert.deepEqual(disques(20), []);
  assert.equal(disques(61), null);
});

test('records, volume, récupération, fatigue', () => {
  const now = 100 * DAY;
  const log = [fait('dc', [[60, 8, 2], [60, 8, 1]], now - 3 * DAY), fait('dc', [[62.5, 8, 2]], now - DAY)];
  const r = records(log); assert.equal(r.dc.w, 62.5);
  assert.equal(estRecord([], 'dc', { w: 100, reps: 5, rir: 0 }), null);
  assert.ok(estRecord(log, 'dc', { w: 65, reps: 8, rir: 2 }));
  assert.equal(estRecord(log, 'dc', { w: 50, reps: 8, rir: 2 }), null);
  const v = volumeSemaine(log, now); assert.equal(v.pecs, 3); assert.equal(v.triceps, 1.5);
  const rc = recuperation(log, now); assert.ok(rc.pecs < 100 && rc.pecs > 50 && rc.quadriceps === 100, JSON.stringify(rc));
  assert.equal(recuperation(log, now + 10 * DAY).pecs, 100);
  const deux = (w: number, t: number): SeanceFaite => ({ t, type: 'UA', idx: 0, sem: 0, duree: 50, exos: [{ id: 'dc', cle: 'a', series: [{ w, reps: 8, rir: 2 }] }, { id: 'rowing', cle: 'b', series: [{ w, reps: 8, rir: 2 }] }] });
  assert.equal(fatigue([deux(60, 1), deux(62, 2), deux(64, 3)]), false);
  assert.equal(fatigue([deux(70, 1), deux(64, 2), deux(63, 3)]), true);
});

test('semaines du mésocycle, décharge anticipée, séance suivante, durée', () => {
  assert.equal(semaineMeso(0, 8 * DAY), 1);
  assert.equal(semaineMeso(0, 36 * DAY), 0);
  assert.equal(semaineMeso(debutPourDecharge(50 * DAY), 50 * DAY), 4);
  assert.equal(prochaine([], 4), 0);
  assert.equal(prochaine([{ ...fait('dc', [[60, 8, 2]]), idx: 3 }], 4), 0);
  assert.ok(minutes(genere(R()).seances[0].exos) > 20);
});

test('voix : phrases courtes, charge à la française, tous les cas', () => {
  const p = genere(R()).seances[0].exos[0];
  assert.equal(kg(62.5), '62,5'); assert.equal(kg(60), '60');
  assert.ok(intro('Haut du corps A', 7, 58, 0, 3, false).some((s) => /Semaine 1 sur 5/.test(s)));
  assert.equal(exercice(0, 7, p, 'complet').length, 4);
  assert.deepEqual(serie(0, 3, 8, 62.5, EXO.dc), ['Série 1 sur 3', '8 répétitions', 'À 62,5 kilos', 'C’est parti quand tu es prêt']);
  assert.equal(serie(2, 3, 8, 20, EXO['dc-h'])[0], 'Dernière série');
  assert.match(serie(2, 3, 8, 20, EXO['dc-h'])[2], /par main/);
  assert.equal(serie(0, 3, 12, 0, EXO.pompes).length, 3);
  assert.equal(reposTxt(90), 'Repos : 90 secondes'); assert.equal(reposTxt(150), 'Repos : 2 minutes 30'); assert.equal(reposTxt(180), 'Repos : 3 minutes');
  assert.deepEqual(apres('monte', 62.5, EXO.dc, 0), ['Tu avais de la marge', 'On monte à 62,5 kilos']);
  assert.ok(fin(20, 6.43, 2, 55).includes('6,4 tonnes soulevées'));
});
