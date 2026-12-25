// 50 profils de coureurs FICTIFS, très différents, pour faire relire par un coach externe les plans produits par le moteur
// de Tempo (app/src/core/engine.ts). Chaque profil = exactement les réponses que l'onboarding transmet au moteur
// (voir engineInput() dans app/web/onboarding.js). Rien n'est retouché à la main après le moteur.
// Date de référence fixe pour que tout soit reproductible : 8 décembre 2026.
export const NOW = Date.UTC(2026, 11, 8, 9, 0, 0);
const DAY = 864e5;
export const sec = (s) => { const p = String(s).split(':').map(Number); return p.reduce((a, x) => a * 60 + x, 0); };
const ref = (t, year, month) => ({ s: sec(t), year, ...(month ? { month } : {}) });
// séances de la montre, régulières (déterministes) : `semaines` dernières semaines, `parSem` sorties, `km` moyen, allure s/km,
// FC moyenne, et une éventuelle pause [débutJours, finJours] avant aujourd'hui sans aucune sortie
function seances({ semaines, parSem, km, allure, fc, pause = null }) {
  const out = []; let k = 0;
  for (let d = semaines * 7; d >= 1; d--) {
    if (pause && d <= pause[0] && d >= pause[1]) continue;
    if ((d * parSem) % 7 >= parSem) continue; // parSem jours sur 7, étalés
    const f = 0.8 + ((k * 37) % 9) / 20; k++;
    const kmx = Math.round(km * f * 10) / 10;
    out.push({ t: NOW - d * DAY, km: kmx, sec: Math.round(kmx * allure * (1 + ((k * 13) % 7 - 3) / 100)), hr: fc + ((k * 7) % 9) - 4 });
  }
  return out;
}
const S0 = { coeur: 'non', poitrine: 'non', malaise: 'non', chronique: 'non', traitement: 'non', blessure: 'non', grossesse: 'non', encadre: 'non' };
const sante = (o = {}) => ({ ...S0, ...o });
// p = { id, titre, sexe, age, poids, taille, cur, dur, kmv, refs, since, sante, sports, h, terrain, test, watch, goal, peakMoi }
export const PROFILS = [
  // ——— 5 km ———
  { id: 'P01', titre: 'Débutante absolue, premier 5 km', sexe: 'f', age: 34, poids: 68, taille: 165, cur: 'jamais', dur: null, kmv: 0, refs: {}, sports: ['yoga'], h: '1', terrain: ['route'],
    goal: { type: 'course', dist: '5k', weeks: 12, sessions: 3, days: ['ma', 'je', 'sa'], long: 'sa', dur: 45 } },
  { id: 'P02', titre: 'Reprise après 10 ans d’arrêt, ancien 5 km en 22:30', sexe: 'h', age: 52, poids: 84, taille: 178, cur: 'rep', dur: '5p', kmv: 8, refs: { '5k': ref('22:30', 2014) }, since: 'moins', sports: ['velo'], h: '1', terrain: ['route'],
    goal: { type: 'course', dist: '5k', weeks: 8, target: sec('25:00'), sessions: 3, dur: 45 } },
  { id: 'P03', titre: 'Lycéenne de 16 ans, piste le mardi', sexe: 'f', age: 16, poids: 52, taille: 162, cur: 'occ', dur: '6-24', kmv: 10, refs: { '5k': ref('26:00', 2026, 6) }, since: 'autant', sports: ['collectif'], h: '3', terrain: ['route', 'piste'],
    goal: { type: 'course', dist: '5k', weeks: 10, target: sec('24:00'), sessions: 3, days: ['ma', 'je', 'di'], long: 'di', dur: 45, piste: 'oui', pisteDays: ['ma'] } },
  { id: 'P04', titre: 'Coureur confirmé, 5 km en 18:30, vise 17:45', sexe: 'h', age: 28, poids: 70, taille: 180, cur: 'reg', dur: '5p', kmv: 45, refs: { '5k': ref('18:30', 2026, 9), '10k': ref('38:40', 2026, 4) }, since: 'autant', sports: [], h: '0', terrain: ['route', 'piste'],
    goal: { type: 'course', dist: '5k', weeks: 10, target: sec('17:45'), sessions: 5, days: ['lu', 'ma', 'je', 've', 'di'], long: 'di', dur: 90, piste: 'oui', pisteDays: ['je'] } },
  { id: 'P05', titre: 'Objectif 5 km hors de portée (−9 %)', sexe: 'f', age: 41, poids: 60, taille: 168, cur: 'reg', dur: '2-5', kmv: 30, refs: { '5k': ref('23:10', 2026, 10) }, since: 'autant', sports: ['muscu'], h: '1', terrain: ['route'],
    goal: { type: 'course', dist: '5k', weeks: 8, target: sec('21:00'), sessions: 4, dur: 60 } },
  { id: 'P06', titre: 'Senior de 67 ans avec test d’effort en labo', sexe: 'h', age: 67, poids: 72, taille: 172, cur: 'reg', dur: '5p', kmv: 25, refs: { '5k': ref('24:30', 2026, 9) }, since: 'autant', sports: ['rando'], h: '3', terrain: ['route'],
    test: { date: NOW - 40 * DAY, hrMax: 158, hrRest: 58, vt1: 124, vt2: 145, paceVt1: sec('6:05'), paceVt2: sec('5:05'), vma: 13.2 },
    goal: { type: 'course', dist: '5k', weeks: 12, target: sec('24:00'), sessions: 4, dur: 60 } },
  { id: 'P07', titre: 'Élite 5 km (14:05), 110 km/sem, biquotidien', sexe: 'h', age: 23, poids: 62, taille: 176, cur: 'reg', dur: '5p', kmv: 110, refs: { '5k': ref('14:05', 2026, 7), '1500': ref('3:42', 2026, 6), '10k': ref('29:30', 2026, 4) }, since: 'autant', sports: [], h: '0', terrain: ['route', 'piste'],
    goal: { type: 'course', dist: '5k', weeks: 12, target: sec('13:50'), sessions: 7, days: ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'], long: 'di', dur: 90, piste: 'oui', pisteDays: ['ma', 've'], bi: 'oui', doubles: 3 } },
  { id: 'P08', titre: 'Progresser sur 5 km sans date, 40 min par séance', sexe: 'f', age: 30, poids: 64, taille: 170, cur: 'occ', dur: '6-24', kmv: 15, refs: { '5k': ref('30:00', 2026, 9) }, since: 'autant', sports: ['natation'], h: '1', terrain: ['route'],
    goal: { type: 'progres', dist: '5k', sessions: 3, dur: 30 } },
  // ——— 10 km ———
  { id: 'P09', titre: 'Coureur loisir, 10 km en 52:00, vise 48:00', sexe: 'h', age: 35, poids: 80, taille: 182, cur: 'reg', dur: '2-5', kmv: 25, refs: { '10k': ref('52:00', 2025, 10) }, since: 'autant', sports: ['collectif'], h: '1', terrain: ['route'],
    goal: { type: 'course', dist: '10k', weeks: 12, target: sec('48:00'), sessions: 4, dur: 60 } },
  { id: 'P10', titre: 'FC max et FC repos saisies (Karvonen), 10 km 47:30', sexe: 'f', age: 45, poids: 58, taille: 163, cur: 'reg', dur: '5p', kmv: 35, refs: { '10k': ref('47:30', 2026, 5) }, since: 'autant', sports: ['velo'], h: '1', terrain: ['route'],
    test: { hrMax: 182, hrRest: 52 },
    goal: { type: 'course', dist: '10k', weeks: 10, target: sec('45:00'), sessions: 4, dur: 60 } },
  { id: 'P11', titre: 'Junior de 19 ans, 10 km 33:40, deux jours de piste', sexe: 'h', age: 19, poids: 63, taille: 178, cur: 'reg', dur: '2-5', kmv: 60, refs: { '10k': ref('33:40', 2026, 10), '5k': ref('16:10', 2026, 6) }, since: 'plus', sports: [], h: '0', terrain: ['route', 'piste'],
    goal: { type: 'course', dist: '10k', weeks: 14, target: sec('32:30'), sessions: 6, days: ['lu', 'ma', 'me', 'je', 've', 'di'], long: 'di', dur: 90, piste: 'oui', pisteDays: ['ma', 'je'] } },
  { id: 'P12', titre: 'Femme de 58 ans, 3 séances fixes lu/me/sa', sexe: 'f', age: 58, poids: 66, taille: 160, cur: 'reg', dur: '2-5', kmv: 20, refs: { '10k': ref('1:02:00', 2026, 5) }, since: 'autant', sports: ['rando', 'yoga'], h: '3', terrain: ['route'],
    goal: { type: 'course', dist: '10k', weeks: 16, target: sec('1:00:00'), sessions: 3, days: ['lu', 'me', 'sa'], long: 'sa', dur: 60 } },
  { id: 'P13', titre: '10 km d’il y a 2 ans, s’entraîne moins depuis', sexe: 'h', age: 40, poids: 77, taille: 176, cur: 'reg', dur: '5p', kmv: 40, refs: { '10k': ref('41:00', 2024, 11) }, since: 'moins', sports: [], h: '0', terrain: ['route'],
    goal: { type: 'course', dist: '10k', weeks: 12, target: sec('40:00'), sessions: 4, dur: 60 } },
  { id: 'P14', titre: 'Objectif 10 km très ambitieux (45:00 → 38:00)', sexe: 'h', age: 31, poids: 75, taille: 179, cur: 'reg', dur: '2-5', kmv: 30, refs: { '10k': ref('45:00', 2026, 9) }, since: 'autant', sports: ['muscu'], h: '3', terrain: ['route'],
    goal: { type: 'course', dist: '10k', weeks: 12, target: sec('38:00'), sessions: 4, dur: 60 } },
  { id: 'P15', titre: '10 km dans 4 semaines seulement', sexe: 'f', age: 26, poids: 55, taille: 166, cur: 'reg', dur: '2-5', kmv: 50, refs: { '10k': ref('38:30', 2026, 9) }, since: 'autant', sports: [], h: '0', terrain: ['route'],
    goal: { type: 'course', dist: '10k', weeks: 4, target: sec('37:30'), sessions: 5, dur: 60 } },
  { id: 'P16', titre: 'Blessure déclarée en cours, 10 km', sexe: 'h', age: 48, poids: 79, taille: 180, cur: 'reg', dur: '5p', kmv: 30, refs: { '10k': ref('44:00', 2026, 6) }, since: 'autant', sante: sante({ blessure: 'oui' }), sports: ['velo'], h: '3', terrain: ['route'],
    goal: { type: 'course', dist: '10k', weeks: 12, target: sec('43:00'), sessions: 4, dur: 60 } },
  { id: 'P17', titre: 'Post-partum (accouchement < 6 mois), reprise en douceur', sexe: 'f', age: 33, poids: 70, taille: 168, cur: 'rep', dur: '2-5', kmv: 10, refs: { '10k': ref('50:00', 2024, 9) }, since: 'moins', sante: sante({ grossesse: 'oui' }), sports: ['yoga'], h: '1', terrain: ['route'],
    goal: { type: 'reprise', sessions: 3, dur: 45 } },
  { id: 'P18', titre: 'Hypertension diagnostiquée (réponse santé « stop »)', sexe: 'h', age: 55, poids: 88, taille: 175, cur: 'reg', dur: '2-5', kmv: 25, refs: { '10k': ref('50:00', 2026, 4) }, since: 'autant', sante: sante({ coeur: 'oui', traitement: 'oui' }), sports: [], h: '0', terrain: ['route'],
    goal: { type: 'course', dist: '10k', weeks: 12, target: sec('49:00'), sessions: 4, dur: 60 } },
  { id: 'P19', titre: 'Deux séances par semaine seulement', sexe: 'h', age: 37, poids: 73, taille: 177, cur: 'reg', dur: '5p', kmv: 22, refs: { '10k': ref('48:00', 2026, 6) }, since: 'autant', sports: ['collectif'], h: '3', terrain: ['route'],
    goal: { type: 'course', dist: '10k', weeks: 12, target: sec('46:00'), sessions: 2, days: ['me', 'di'], long: 'di', dur: 60 } },
  { id: 'P20', titre: 'Aucun chrono déclaré : tout vient de la montre', sexe: 'f', age: 29, poids: 57, taille: 167, cur: 'reg', dur: '2-5', kmv: null, refs: {}, since: null, sports: [], h: '0', terrain: ['route', 'trail'],
    watch: { km4w: 42, long30: 15, hrRest: 48, hrMaxMeasured: 191, hrMaxMontre: 190, age: 29, sexe: 'f', perfs: [{ m: 10000, s: sec('44:00'), t: NOW - 50 * DAY }, { m: 5000, s: sec('21:05'), t: NOW - 20 * DAY }],
      runs: seances({ semaines: 16, parSem: 4, km: 10, allure: sec('5:35'), fc: 150 }) },
    goal: { type: 'course', dist: '10k', weeks: 10, target: sec('42:30'), sessions: 4, dur: 60 } },
  // ——— semi ———
  { id: 'P21', titre: 'Semi en 2:05, vise 1:59', sexe: 'f', age: 38, poids: 63, taille: 164, cur: 'reg', dur: '2-5', kmv: 30, refs: { semi: ref('2:05:00', 2026, 4) }, since: 'autant', sports: [], h: '0', terrain: ['route'],
    goal: { type: 'course', dist: 'semi', weeks: 14, target: sec('1:59:00'), sessions: 4, dur: 60 } },
  { id: 'P22', titre: 'Semi 1:32 et 10 km 42:30, vise 1:28', sexe: 'h', age: 44, poids: 74, taille: 181, cur: 'reg', dur: '5p', kmv: 50, refs: { semi: ref('1:32:00', 2026, 3), '10k': ref('42:30', 2026, 9) }, since: 'autant', sports: ['velo'], h: '1', terrain: ['route'],
    goal: { type: 'course', dist: 'semi', weeks: 16, target: sec('1:28:00'), sessions: 5, dur: 90 } },
  { id: 'P23', titre: 'Semi 1:12, 80 km/sem, piste le mardi', sexe: 'h', age: 26, poids: 64, taille: 175, cur: 'reg', dur: '5p', kmv: 80, refs: { semi: ref('1:12:00', 2026, 10) }, since: 'autant', sports: [], h: '0', terrain: ['route', 'piste'],
    goal: { type: 'course', dist: 'semi', weeks: 16, target: sec('1:09:30'), sessions: 6, dur: 90, piste: 'oui', pisteDays: ['ma'] } },
  { id: 'P24', titre: 'Courir régulièrement, sans objectif ni chrono', sexe: 'f', age: 50, poids: 71, taille: 162, cur: 'occ', dur: '6-24', kmv: 15, refs: {}, since: null, sports: ['rando'], h: '1', terrain: ['route', 'trail'],
    goal: { type: 'regulier', sessions: 3, dur: 45 } },
  { id: 'P25', titre: 'Semi 1:45 → vise 1:30 en 12 semaines (hors de portée)', sexe: 'h', age: 33, poids: 82, taille: 185, cur: 'reg', dur: '2-5', kmv: 40, refs: { semi: ref('1:45:00', 2026, 5) }, since: 'autant', sports: [], h: '0', terrain: ['route'],
    goal: { type: 'course', dist: 'semi', weeks: 12, target: sec('1:30:00'), sessions: 4, dur: 60 } },
  { id: 'P26', titre: 'Semi dans 6 semaines (préparation courte)', sexe: 'f', age: 24, poids: 54, taille: 160, cur: 'reg', dur: '2-5', kmv: 45, refs: { semi: ref('1:38:00', 2026, 3) }, since: 'autant', sports: [], h: '0', terrain: ['route'],
    goal: { type: 'course', dist: 'semi', weeks: 6, target: sec('1:36:00'), sessions: 5, dur: 60 } },
  { id: 'P27', titre: 'Homme de 61 ans, 3 séances de 45 min', sexe: 'h', age: 61, poids: 76, taille: 174, cur: 'reg', dur: '5p', kmv: 35, refs: { semi: ref('1:50:00', 2026, 4) }, since: 'autant', sports: ['velo', 'natation'], h: '3', terrain: ['route'],
    goal: { type: 'course', dist: 'semi', weeks: 16, target: sec('1:48:00'), sessions: 3, dur: 45 } },
  { id: 'P28', titre: 'Élite féminine, semi 1:12, 110 km/sem, biquotidien', sexe: 'f', age: 35, poids: 50, taille: 164, cur: 'reg', dur: '5p', kmv: 110, refs: { semi: ref('1:12:00', 2026, 10), '10k': ref('33:20', 2026, 6) }, since: 'autant', sports: [], h: '0', terrain: ['route', 'piste'],
    goal: { type: 'course', dist: 'semi', weeks: 14, target: sec('1:10:30'), sessions: 7, dur: 90, bi: 'oui', doubles: 2, piste: 'oui', pisteDays: ['ma'] } },
  { id: 'P29', titre: 'Test d’effort complet (seuils, allures, VMA)', sexe: 'h', age: 42, poids: 75, taille: 178, cur: 'reg', dur: '5p', kmv: 45, refs: { semi: ref('1:35:00', 2026, 4) }, since: 'autant', sports: [], h: '0', terrain: ['route'],
    test: { date: NOW - 30 * DAY, hrMax: 186, hrRest: 50, vt1: 148, vt2: 168, paceVt1: sec('5:30'), paceVt2: sec('4:30'), vma: 16.5 },
    goal: { type: 'course', dist: 'semi', weeks: 14, target: sec('1:32:00'), sessions: 4, dur: 60 } },
  { id: 'P30', titre: 'Bon chrono (semi 1:40) mais 6 km/sem aujourd’hui', sexe: 'h', age: 30, poids: 71, taille: 180, cur: 'reg', dur: '2-5', kmv: 6, refs: { semi: ref('1:40:00', 2026, 2) }, since: 'moins', sports: ['muscu'], h: '3', terrain: ['route'],
    goal: { type: 'course', dist: 'semi', weeks: 16, target: sec('1:45:00'), sessions: 3, dur: 60 } },
  { id: 'P31', titre: 'Semi avec un 10 km de préparation en semaine 8', sexe: 'f', age: 47, poids: 59, taille: 169, cur: 'reg', dur: '5p', kmv: 45, refs: { semi: ref('1:48:00', 2026, 4) }, since: 'autant', sports: [], h: '0', terrain: ['route'],
    goal: { type: 'course', dist: 'semi', weeks: 18, target: sec('1:44:00'), sessions: 5, dur: 60, raceDay: 6, others: [{ m: 10000, w: 8, d: 6, prio: 'B', target: sec('48:00'), name: '10 km de préparation' }] } },
  { id: 'P32', titre: 'Triathlète (6–10 h d’autres sports, plus de 10 h avec la course), 3 sorties à pied', sexe: 'h', age: 39, poids: 73, taille: 180, cur: 'reg', dur: '5p', kmv: 25, refs: { semi: ref('1:38:00', 2026, 6) }, since: 'autant', sports: ['triathlon', 'velo', 'natation'], h: '10', terrain: ['route'],
    goal: { type: 'course', dist: 'semi', weeks: 12, target: sec('1:35:00'), sessions: 3, days: ['ma', 'je', 'di'], long: 'di', dur: 60 } },
  // ——— marathon ———
  { id: 'P33', titre: 'Marathon 3:45 → vise 3:30', sexe: 'h', age: 45, poids: 78, taille: 178, cur: 'reg', dur: '5p', kmv: 50, refs: { mara: ref('3:45:00', 2025, 10) }, since: 'autant', sports: [], h: '0', terrain: ['route'],
    goal: { type: 'course', dist: 'mara', weeks: 18, target: sec('3:30:00'), sessions: 5, dur: 60 } },
  { id: 'P34', titre: 'Premier marathon, semi 1:55, vise 4:00', sexe: 'f', age: 32, poids: 60, taille: 167, cur: 'reg', dur: '2-5', kmv: 35, refs: { semi: ref('1:55:00', 2026, 9) }, since: 'autant', sports: ['muscu'], h: '1', terrain: ['route'],
    goal: { type: 'course', dist: 'mara', weeks: 16, target: sec('4:00:00'), sessions: 4, dur: 60 } },
  { id: 'P35', titre: 'Marathon 2:38, montre avec FC repos, biquotidien', sexe: 'h', age: 29, poids: 66, taille: 177, cur: 'reg', dur: '5p', kmv: 90, refs: { mara: ref('2:38:00', 2026, 4), semi: ref('1:14:00', 2026, 10) }, since: 'autant', sports: [], h: '0', terrain: ['route'],
    watch: { km4w: 92, long30: 30, hrRest: 44, hrMaxMeasured: 192, hrMaxMontre: 190, age: 29, sexe: 'h' },
    goal: { type: 'course', dist: 'mara', weeks: 18, target: sec('2:32:00'), sessions: 6, days: ['lu', 'ma', 'me', 'je', 'sa', 'di'], long: 'di', dur: 90, bi: 'oui', doubles: 2 } },
  { id: 'P36', titre: 'Marathonien élite 2:12, 170 km/sem', sexe: 'h', age: 27, poids: 60, taille: 172, cur: 'reg', dur: '5p', kmv: 170, refs: { mara: ref('2:12:00', 2026, 4), semi: ref('1:03:10', 2026, 9) }, since: 'autant', sports: [], h: '0', terrain: ['route', 'piste'],
    goal: { type: 'course', dist: 'mara', weeks: 16, target: sec('2:09:00'), sessions: 7, days: ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'], long: 'di', dur: 90, bi: 'oui', doubles: 5, piste: 'oui', pisteDays: ['ma'] } },
  { id: 'P37', titre: 'Femme de 55 ans, marathon 4:20', sexe: 'f', age: 55, poids: 62, taille: 165, cur: 'reg', dur: '5p', kmv: 40, refs: { mara: ref('4:20:00', 2025, 11) }, since: 'autant', sports: ['rando'], h: '1', terrain: ['route'],
    goal: { type: 'course', dist: 'mara', weeks: 20, target: sec('4:15:00'), sessions: 4, dur: 60 } },
  { id: 'P38', titre: 'Marathon dans 10 semaines à 20 km/sem, sans chrono', sexe: 'h', age: 36, poids: 85, taille: 183, cur: 'occ', dur: '6-24', kmv: 20, refs: {}, since: null, sports: [], h: '0', terrain: ['route'],
    goal: { type: 'course', dist: 'mara', weeks: 10, sessions: 4, dur: 60 } },
  { id: 'P39', titre: '10 km en 50:00, vise un marathon en 3:15', sexe: 'h', age: 50, poids: 80, taille: 179, cur: 'reg', dur: '2-5', kmv: 30, refs: { '10k': ref('50:00', 2026, 9) }, since: 'autant', sports: [], h: '0', terrain: ['route'],
    goal: { type: 'course', dist: 'mara', weeks: 24, target: sec('3:15:00'), sessions: 4, dur: 60 } },
  { id: 'P40', titre: 'Marathon dans 40 semaines (au-delà de 30)', sexe: 'f', age: 28, poids: 56, taille: 168, cur: 'reg', dur: '2-5', kmv: 60, refs: { mara: ref('3:10:00', 2026, 4) }, since: 'autant', sports: [], h: '0', terrain: ['route'],
    goal: { type: 'course', dist: 'mara', weeks: 40, target: sec('3:05:00'), sessions: 5, dur: 90 } },
  { id: 'P41', titre: 'Marathon 3:20 avec 3 sorties de 45 min en semaine', sexe: 'h', age: 41, poids: 74, taille: 177, cur: 'reg', dur: '5p', kmv: 55, refs: { mara: ref('3:20:00', 2026, 4) }, since: 'autant', sports: [], h: '0', terrain: ['route'],
    goal: { type: 'course', dist: 'mara', weeks: 16, target: sec('3:10:00'), sessions: 3, days: ['ma', 'je', 'di'], long: 'di', dur: 45 } },
  { id: 'P42', titre: 'Femme de 62 ans, FC max 165 / repos 55 saisies', sexe: 'f', age: 62, poids: 57, taille: 161, cur: 'reg', dur: '5p', kmv: 45, refs: { mara: ref('4:05:00', 2026, 4) }, since: 'autant', sports: ['velo'], h: '1', terrain: ['route'],
    test: { hrMax: 165, hrRest: 55 },
    goal: { type: 'course', dist: 'mara', weeks: 18, target: sec('4:00:00'), sessions: 5, dur: 60 } },
  { id: 'P43', titre: 'Marathon 2:58 en avril, pause de 6 semaines vue par la montre', sexe: 'h', age: 34, poids: 70, taille: 176, cur: 'reg', dur: '5p', kmv: 50, refs: { mara: ref('2:58:00', 2026, 4) }, since: 'autant', sports: [], h: '0', terrain: ['route'],
    watch: { km4w: 50, long30: 18, hrRest: 47, hrMaxMeasured: 188, age: 34, sexe: 'h', runs: seances({ semaines: 30, parSem: 5, km: 12, allure: sec('4:55'), fc: 146, pause: [100, 58] }) },
    goal: { type: 'course', dist: 'mara', weeks: 16, target: sec('2:55:00'), sessions: 5, dur: 90 } },
  { id: 'P44', titre: 'Pic de volume choisi par le coureur : 100 km', sexe: 'h', age: 38, poids: 69, taille: 178, cur: 'reg', dur: '5p', kmv: 60, refs: { mara: ref('3:05:00', 2026, 4) }, since: 'autant', sports: [], h: '0', terrain: ['route'],
    peakMoi: 100,
    goal: { type: 'course', dist: 'mara', weeks: 18, target: sec('2:59:00'), sessions: 6, dur: 90 } },
  { id: 'P45', titre: 'Marathon un samedi, sortie longue le dimanche', sexe: 'f', age: 40, poids: 58, taille: 166, cur: 'reg', dur: '5p', kmv: 50, refs: { mara: ref('3:35:00', 2025, 10) }, since: 'autant', sports: [], h: '0', terrain: ['route'],
    goal: { type: 'course', dist: 'mara', weeks: 16, target: sec('3:30:00'), sessions: 5, days: ['ma', 'me', 'je', 've', 'di'], long: 'di', dur: 60, raceDay: 5 } },
  { id: 'P46', titre: 'N’a jamais couru, vise un marathon dans 26 semaines', sexe: 'h', age: 25, poids: 90, taille: 186, cur: 'jamais', dur: null, kmv: 0, refs: {}, since: null, sports: ['collectif'], h: '3', terrain: ['route'],
    goal: { type: 'course', dist: 'mara', weeks: 26, sessions: 4, dur: 60 } },
  // ——— trail, autre distance, demi-fond ———
  { id: 'P47', titre: 'Trail 30 km et 1 500 m D+', sexe: 'h', age: 37, poids: 72, taille: 175, cur: 'reg', dur: '5p', kmv: 45, refs: { '10k': ref('44:00', 2026, 5) }, since: 'autant', sports: ['rando'], h: '1', terrain: ['trail', 'route'],
    goal: { type: 'course', dist: 'trail', km: 30, dplus: 1500, weeks: 14, sessions: 4, dur: 90 } },
  { id: 'P48', titre: 'Ultra-trail 80 km et 4 500 m D+', sexe: 'f', age: 42, poids: 58, taille: 166, cur: 'reg', dur: '5p', kmv: 70, refs: { mara: ref('3:30:00', 2026, 4) }, since: 'autant', sports: ['rando', 'skidefond'], h: '3', terrain: ['trail'],
    goal: { type: 'course', dist: 'trail', km: 80, dplus: 4500, weeks: 24, sessions: 5, dur: 90 } },
  { id: 'P49', titre: 'Distance libre : 15 km en 1:20:00', sexe: 'f', age: 36, poids: 65, taille: 170, cur: 'reg', dur: '2-5', kmv: 30, refs: { '10k': ref('52:00', 2026, 9) }, since: 'autant', sports: [], h: '0', terrain: ['route'],
    goal: { type: 'course', dist: 'autre', km: 15, weeks: 10, target: sec('1:20:00'), sessions: 4, days: ['lu', 'me', 've', 'sa', 'di'], long: 'any', dur: 60 } },
  { id: 'P50', titre: 'Demi-fondeur 1 500 m (4:05 → 3:58)', sexe: 'h', age: 21, poids: 64, taille: 179, cur: 'reg', dur: '2-5', kmv: 60, refs: { '1500': ref('4:05', 2026, 7), '800': ref('1:58', 2026, 6), '5k': ref('15:50', 2026, 5) }, since: 'autant', sports: [], h: '0', terrain: ['piste', 'route'],
    goal: { type: 'course', dist: '1500', weeks: 10, target: sec('3:58'), sessions: 6, dur: 90, piste: 'oui', pisteDays: ['ma', 'je'] } }
];
// jours cochés quand le profil n'en précise pas : répartis dans la semaine, sortie longue le dimanche (l'onboarding exige
// au moins « séances − jours doublés » jours, et le jour de la sortie longue parmi eux)
const JOURS = { 1: ['di'], 2: ['me', 'di'], 3: ['ma', 'je', 'di'], 4: ['ma', 'me', 've', 'di'], 5: ['ma', 'me', 'je', 'sa', 'di'], 6: ['lu', 'ma', 'me', 'je', 'sa', 'di'], 7: ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'] };
function joursParDefaut(g) { const n = Math.max(1, (g.sessions || 3) - (g.bi === 'oui' ? g.doubles || 0 : 0)); const j = JOURS[n].slice(); for (const d of g.pisteDays || []) if (!j.includes(d)) j.splice(0, 1, d); return j.sort((a, b) => 'lu ma me je ve sa di'.indexOf(a) - 'lu ma me je ve sa di'.indexOf(b)); }
// réponses de l'onboarding → entrée du moteur, comme engineInput() (app/web/onboarding.js)
export function entree(p, sansPic = false) {
  const g = p.goal;
  const test = p.test ? { date: null, hrMax: null, hrRest: null, vt1: null, vt2: null, paceVt1: null, paceVt2: null, vma: null, ...p.test } : null;
  const kmv = p.kmv;
  const KMB = (v) => v == null ? null : v < 5 ? '0' : v < 17 ? '10' : v < 32 ? '25' : v < 50 ? '40' : '60';
  return {
    now: NOW,
    watch: p.watch ? { ...p.watch, runs: p.watch.runs || [] } : {},
    strava: {},
    test,
    declared: { fcmax: null, age: p.age, sexe: p.sexe, poids: p.poids, taille: p.taille, kmv, km: KMB(kmv), cur: p.cur, dur: p.dur, refs: p.refs || {}, since: p.since, sante: p.sante || sante(), sports: p.sports || [], h: p.h, terrain: p.terrain || [], ed: { naiss: true, sexe: true, poids: true } },
    goal: { type: g.type, dist: g.dist || null, km: g.km || null, dplus: g.dplus || 0, weeks: g.type === 'course' ? g.weeks : null, raceDay: g.raceDay, others: g.others || [], target: g.target || null,
      sessions: g.sessions || 3, days: g.days || joursParDefaut(g), long: g.long || 'di', dur: g.dur || 60, durWe: g.durWe || null, piste: g.piste || 'non', pisteDays: g.pisteDays || [], bi: g.bi || 'non', doubles: g.doubles || 0 }
  };
}
