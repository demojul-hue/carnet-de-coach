import test from 'node:test';
import assert from 'node:assert/strict';
import { aujourdhui, changerJours, demarrer, ecoule, effacer, fait, lireEtat, noter, nouveau, ou, passer, pauser, permis, plusLongCouru, position, programme, progres, reculer, refaire, resume, terminer, type Etat, type Reglages } from '../src/core/debutant.ts';

const LUN = new Date(2026, 11, 28, 9).getTime(), DAY = 864e5; // lundi 28 décembre 2026
const R = (x: Partial<Reglages> = {}): Reglages => ({ prenom: 'Nadia', but: '30min', niveau: 0, jours: [0, 2, 5], sante: [], accord: null, cree: LUN, voix: true, ...x });
const faire = (e: Etat, t: number, part = 1): Etat => { const P = position(e), b = P.semaines[P.i].blocs, s = resume(b).min * 60 * part; return terminer(e, { date: t, blocs: b, faitS: s, longMin: plusLongCouru(b, s), marche: false }); };
const semaine = (e: Etat, t: number) => [0, 2, 5].reduce((a, d) => faire(a, t + d * DAY), e);

test('programme : de 1 min de course à 30 min sans marcher, un cran à la fois', () => {
  const S = programme({ R: R(), refaites: [] });
  assert.equal(S[0].long, 1); assert.equal(S[S.length - 1].long, 30);
  S.forEach((w, i) => { if (i) assert.ok(w.etage - S[i - 1].etage <= 1); assert.ok(w.minutes >= 20 && w.minutes <= 45, `${w.minutes} min`); });
  assert.deepEqual(resume(S[0].blocs), { course: 1, marche: 2, fois: 8, avant: 5, apres: 5, min: 32 });
});
test('on avance par séances faites, jamais par le calendrier', () => {
  let e = nouveau(R()); assert.equal(position(e).i, 0);
  e = faire(e, LUN);
  // trois semaines sans courir : toujours la deuxième séance de la première semaine
  const j = aujourdhui(e, LUN + 10 * DAY); assert.ok(j.type === 'seance' && j.semaine === 0 && j.k === 1 && j.retard && j.recul === 0);
  e = faire(faire(e, LUN + 10 * DAY), LUN + 12 * DAY); assert.deepEqual([position(e).i, position(e).k], [1, 0]);
});
test('un jour de repos entre deux séances ; la prochaine tombe un jour choisi', () => {
  const e = faire(nouveau(R()), LUN);
  const soir = aujourdhui(e, LUN + 8 * 36e5); assert.ok(soir.type === 'repos' && soir.faite && !soir.possible && new Date(soir.prochaine).getDay() === 3);
  const mardi = aujourdhui(e, LUN + DAY); assert.ok(mardi.type === 'repos' && !mardi.faite && !mardi.possible);
  assert.equal(aujourdhui(e, LUN + 2 * DAY).type, 'seance');
  // séance du lundi faite le mardi : pas mercredi, samedi
  const t = aujourdhui(faire(nouveau(R()), LUN + DAY), LUN + 3 * DAY); assert.ok(t.type === 'repos' && t.possible && new Date(t.prochaine).getDay() === 6);
});
test('séance arrêtée tôt : gardée dans le journal, refaite la fois d’après', () => {
  const e = faire(nouveau(R()), LUN, 0.4); assert.equal(e.F.length, 1); assert.equal(e.F[0].compte, false); assert.equal(position(e).k, 0); assert.equal(progres(e).seances, 1);
  assert.equal(position(faire(nouveau(R()), LUN, 0.7)).k, 1);
});
test('refaire la semaine : au milieu, ou juste après sa dernière séance', () => {
  let e = faire(nouveau(R()), LUN); e = refaire(e); let S = position(e).semaines; assert.ok(S[1].refaite && S[1].base === 0); assert.equal(position(e).k, 1);
  e = refaire(semaine(nouveau(R()), LUN)); assert.ok(position(e).i === 1 && position(e).semaines[1].refaite);
  e = refaire(semaine(e, LUN + 7 * DAY)); assert.ok(position(e).i === 2 && position(e).semaines[2].refaite && position(e).semaines[2].base === 0);
});
test('long arrêt : retour en arrière proposé, jamais avant la première semaine', () => {
  let e = nouveau(R()); for (let w = 0; w < 4; w++) e = semaine(e, LUN + w * 7 * DAY);
  const der = LUN + 26 * DAY; assert.equal(position(e).i, 4);
  const rec = (d: number) => { const j = aujourdhui(e, der + d * DAY); return j.type === 'seance' ? j.recul : -1; };
  assert.deepEqual([rec(9), rec(15), rec(30), rec(70)], [0, 1, 2, 4]);
  e = reculer(e, 2); assert.deepEqual([position(e).i, position(e).k], [2, 0]);
});
test('fin du programme, puis entretien ; 2 ou 3 séances', () => {
  for (const jours of [[1, 5], [0, 2, 5]]) {
    let e = nouveau(R({ jours, niveau: 3 })); let t = LUN, n = 0;
    while (!position(e).fini && n++ < 100) { e = faire(e, t); t += 2 * DAY; }
    assert.equal(n, programme(e).length * jours.length); assert.equal(progres(e).longue, 30);
    assert.equal(aujourdhui(e, t).type, 'fini');
    const s = aujourdhui({ ...e, entretien: true }, t + 6 * DAY); assert.ok(s.type === 'seance' && resume(s.blocs).course === 30);
    assert.equal(position(changerJours(e, jours.length === 2 ? [0, 2, 5] : [1, 5])).fini, true);
  }
});
test('changer de jours : la semaine en cours ne saute pas', () => {
  let e = semaine(nouveau(R()), LUN); e = faire(e, LUN + 7 * DAY);
  assert.deepEqual([position(changerJours(e, [1, 3, 6])).i, position(changerJours(e, [1, 3, 6])).k], [1, 1]);
  assert.deepEqual([position(changerJours(e, [1, 5])).i, position(changerJours(e, [1, 5])).k], [1, 0]);
  assert.equal(changerJours(e, [1, 2]), e, 'deux jours de suite : refusé');
});
test('santé : symptôme = rien, cœur ou grossesse = marche, le reste = course avec un conseil', () => {
  assert.equal(permis(R({ sante: ['poitrine'] })).quoi, 'rien'); assert.equal(permis(R({ sante: ['malaise', 'coeur'] })).quoi, 'rien');
  assert.equal(permis(R({ sante: ['coeur'] })).quoi, 'marche'); assert.equal(permis(R({ sante: ['grossesse'] })).quoi, 'marche');
  assert.deepEqual(permis(R({ sante: ['chronique'] })), { quoi: 'course', conseil: true });
  assert.equal(permis(R({ sante: ['poitrine'], accord: LUN })).quoi, 'course'); assert.equal(permis(R({ sante: ['grossesse'], accord: LUN })).quoi, 'course');
  assert.equal(aujourdhui(nouveau(R({ sante: ['poitrine'] })), LUN).type, 'medecin');
  const m = aujourdhui(nouveau(R({ sante: ['coeur'] })), LUN); assert.ok(m.type === 'seance' && m.marche && m.blocs.every((b) => b.type === 'marche'));
  // la marche ne fait pas avancer le programme de course
  const e = terminer(nouveau(R({ sante: ['coeur'] })), { date: LUN, blocs: m.type === 'seance' ? m.blocs : [], faitS: 1800, longMin: 0, marche: true }); assert.equal(position(e).k, 0); assert.equal(progres(e).minutes, 30);
});
test('douleur : plus de séance tant qu’elle dure', () => {
  const e = { ...faire(nouveau(R()), LUN), douleur: LUN }; const j = aujourdhui(e, LUN + 8 * DAY); assert.ok(j.type === 'douleur' && j.jours === 8);
});
test('séance guidée : l’horloge fait foi, la pause et les blocs passés ne comptent pas', () => {
  const b = programme({ R: R(), refaites: [] })[0].blocs; let c = demarrer(b, false, 0);
  assert.equal(ou(c, 0).i, 0); assert.equal(ou(c, 300e3).i, 1); assert.equal(ou(c, 360e3).i, 2); assert.equal(ou(c, 330e3).reste, 30);
  c = pauser(c, 330e3); assert.equal(ecoule(c, 900e3), 330); c = pauser(c, 900e3); assert.equal(ou(c, 900e3).reste, 30);
  c = passer(c, 900e3); assert.equal(ou(c, 900e3).i, 2); assert.equal(fait(c, 900e3), 330);
  assert.ok(ou(demarrer(b, false, 0), 9e6).fini); assert.equal(fait(demarrer(b, false, 0), 9e6), 32 * 60);
});
test('journal : noter, effacer ; état relu du téléphone', () => {
  let e = semaine(nouveau(R()), LUN); e = noter(e, e.F[1].id, 'dur'); assert.equal(e.F[1].ressenti, 'dur');
  assert.equal(position(effacer(e, e.F[1].id)).k, 2);
  const r = reculer(e, 0); assert.deepEqual([position(effacer(r, r.F[0].id)).i, position(effacer(r, r.F[0].id)).k], [1, 0], 'effacer une séance ancienne ne déplace pas la position');
  assert.deepEqual(lireEtat(JSON.parse(JSON.stringify(e))), e);
  for (const x of [null, {}, { R: {} }, { R: { ...R(), jours: [1, 2] } }, { R: { ...R(), but: 'x' } }]) assert.equal(lireEtat(x), null);
});
