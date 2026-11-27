// Population simulée pour l'audit de cohérence : des dizaines de coureurs tirés au sort (niveau, âge, sexe, volume, structure
// d'entraînement, objectif), plus des profils spéciaux (sans cardio, sans fichiers, pic de charge, très irrégulier, piste avec tours,
// historique court, senior, reprise). Physiologie du simulateur : gen.mjs (allure à une fraction de la VO2max, cardio suivant la
// réserve de VO2, dérive). La « vérité » (VDOT, type de chaque séance, objectif) est écrite dans verite.json.
// Usage : node scripts/audit/population.mjs <dossier> [nombre de tirés au sort = 32]
import { tempsRealiste } from '../../app/src/core/predire.ts';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { simuler, csv, zipMany, timeFor } from './gen.mjs';

const rng = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const choix = (r, l) => l[Math.floor(r() * l.length)];
const PRENOMS_F = ['Léa', 'Chloé', 'Inès', 'Manon', 'Sarah', 'Camille', 'Julie', 'Nora', 'Emma', 'Lina', 'Ana', 'Mia'];
const PRENOMS_M = ['Hugo', 'Lucas', 'Yanis', 'Tom', 'Malik', 'Paul', 'Louis', 'Noah', 'Arthur', 'Rui', 'Sam', 'Jules'];
const DIST = [5000, 10000, 21097.5, 42195];

/** Structure de la semaine selon le niveau (VDOT) et le volume visé (km/semaine). */
function semaine(vd, km, r) {
  if (vd < 36) return [[1, 'easy', km * 0.3], [3, 'easy', km * 0.3], [6, 'long', km * 0.4]];
  if (vd < 45) return [[1, 'easy', km * 0.25], [3, choix(r, ['tempo', 'vo2']), km * 0.25], [5, 'easy', km * 0.2], [6, 'long', km * 0.3]];
  if (vd < 55) return [[0, 'rec', km * 0.14], [1, choix(r, ['vo2', 'piste']), km * 0.18], [3, 'tempo', km * 0.2], [4, 'easy', km * 0.14], [6, 'long', km * 0.34]];
  return [[0, 'easy', km * 0.12], [1, choix(r, ['vo2', 'piste']), km * 0.15], [2, 'easy', km * 0.13], [3, 'tempo', km * 0.15], [4, 'rec', km * 0.1], [5, 'reps', km * 0.11], [6, 'long', km * 0.24]];
}

export function population(n = 32, seed = 20261101) {
  const r = rng(seed); const out = [];
  for (let i = 0; i < n; i++) {
    const sex = r() < 0.45 ? 'F' : 'M'; const age = Math.round(19 + r() * 50);
    // niveau : distribution réaliste des coureurs amateurs, quelques très bons
    const vd = Math.round((30 + r() * r() * 42) * 10) / 10;
    const km = Math.round(Math.max(12, Math.min(140, (vd - 22) * (1.1 + r() * 1.6))));
    const height = sex === 'F' ? 158 + Math.round(r() * 18) : 168 + Math.round(r() * 20);
    const bmi = 19 + r() * 7 - Math.max(0, vd - 50) * 0.08; const weight = Math.round(bmi * (height / 100) ** 2);
    const hrMax = Math.round(208 - 0.7 * age + (r() - 0.5) * 12); const hrRest = Math.round(Math.max(38, 72 - (vd - 30) * 0.6 + (r() - 0.5) * 8));
    const progres = (r() - 0.3) * 4; const semaines = 30 + Math.round(r() * 24);
    const dist = choix(r, vd < 36 ? [5000, 10000] : DIST);
    // objectif : 6 à 22 semaines ; temps visé réaliste, ambitieux ou hors de portée
    const sem = 6 + Math.round(r() * 16); const ambition = choix(r, [1.0, 1.0, 0.97, 0.93, 0.85]);
    // vérité au marathon : Daniels corrigé par le volume (Vickers 2016), comme l'appli ; jusqu'au semi, Daniels
    const tVise = tempsRealiste(vd + progres * 0.5, dist, { kmSemaine: km }) * ambition;
    const courses = []; if (r() < 0.8) courses.push([Math.round(4 + r() * 10), choix(r, [5000, 10000]), 0.99]); if (r() < 0.4 && vd > 40) courses.push([Math.round(16 + r() * 12), 21097.5, 0.99]);
    const P = { id: `p${String(i + 1).padStart(2, '0')}`, nom: choix(r, sex === 'F' ? PRENOMS_F : PRENOMS_M), sex, age, height, weight, hrRest, hrMax, vdot: [vd - progres, vd], semaines, semaine: semaine(vd, km, r), courses, nomsNeutres: r() < 0.7, laps: r() < 0.5 };
    out.push({ P, objectif: { dist, sem, cible: fmt(tVise), ambition }, kmSemaine: km });
  }
  // profils spéciaux
  const S = (P, objectif, kmSemaine) => out.push({ P: { nomsNeutres: true, ...P }, objectif, kmSemaine });
  S({ id: 'sansCardio', nom: 'Rui', sex: 'M', age: 45, height: 176, weight: 77, hrRest: 58, hrMax: 177, vdot: [42, 43], semaines: 36, semaine: [[1, 'easy', 8], [3, 'tempo', 9], [6, 'long', 14]], courses: [[8, 10000, 1]], sansCardio: true }, { dist: 21097.5, sem: 14, cible: '1:50:00' }, 31);
  S({ id: 'sansFichier', nom: 'Ana', sex: 'F', age: 39, height: 164, weight: 60, hrRest: 60, hrMax: 182, vdot: [40, 41], semaines: 40, semaine: [[1, 'easy', 7], [3, 'vo2', 8], [6, 'long', 13]], courses: [[6, 10000, 1]], sansFichier: true }, { dist: 10000, sem: 10, cible: '52:00' }, 28);
  S({ id: 'pic', nom: 'Malik', sex: 'M', age: 31, height: 181, weight: 74, hrRest: 50, hrMax: 192, vdot: [48, 50], semaines: 40, semaine: [[1, 'easy', 10], [2, 'vo2', 11], [4, 'easy', 10], [6, 'long', 18]], courses: [[10, 10000, 1]], pic: [2, 1.7] }, { dist: 42195, sem: 18, cible: '3:20:00' }, 49);
  S({ id: 'irregulier', nom: 'Nora', sex: 'F', age: 27, height: 170, weight: 61, hrRest: 58, hrMax: 196, vdot: [41, 41], semaines: 44, semaine: [[1, 'easy', 7], [3, 'easy', 7], [5, 'vo2', 8], [6, 'long', 12]], courses: [], saute: 0.45 }, { dist: 10000, sem: 12, cible: '50:00' }, 19);
  S({ id: 'piste', nom: 'Paul', sex: 'M', age: 24, height: 179, weight: 66, hrRest: 44, hrMax: 199, vdot: [57, 59], semaines: 40, semaine: [[0, 'easy', 10], [1, 'piste', 10], [3, 'tempo', 12], [4, 'easy', 9], [6, 'long', 20]], courses: [[5, 5000, 1]], laps: true }, { dist: 5000, sem: 8, cible: '16:40' }, 61);
  S({ id: 'senior', nom: 'Jacques', sex: 'M', age: 71, height: 172, weight: 70, hrRest: 60, hrMax: 152, vdot: [36, 35], semaines: 40, semaine: [[1, 'easy', 6], [3, 'easy', 6], [6, 'long', 10]], courses: [[9, 10000, 1]] }, { dist: 10000, sem: 12, cible: '58:00' }, 22);
  S({ id: 'court', nom: 'Sam', sex: 'F', age: 22, height: 166, weight: 57, hrRest: 64, hrMax: 201, vdot: [34, 35], semaines: 5, semaine: [[1, 'easy', 4], [4, 'easy', 4], [6, 'long', 6]], courses: [] }, { dist: 5000, sem: 10, cible: '30:00' }, 14);
  S({ id: 'reprise2', nom: 'Hugo', sex: 'M', age: 52, height: 183, weight: 84, hrRest: 59, hrMax: 170, vdot: [47, 47], semaines: 44, pause: [30, 41], semaine: [[1, 'easy', 9], [3, 'tempo', 10], [6, 'long', 16]], courses: [] }, { dist: 21097.5, sem: 16, cible: '1:45:00' }, 35);
  S({ id: 'elite2', nom: 'Mia', sex: 'F', age: 29, height: 165, weight: 50, hrRest: 40, hrMax: 194, vdot: [66, 69], semaines: 50, semaine: [[0, 'easy', 14], [1, 'piste', 14], [2, 'easy', 15], [3, 'tempo', 18], [4, 'rec', 10], [5, 'easy', 15], [6, 'long', 30]], courses: [[12, 10000, 1], [5, 21097.5, 1]], laps: true }, { dist: 42195, sem: 16, cible: '2:32:00' }, 116);
  // gros volume, objectif court : le plan doit garder le volume du coureur (≈ 90 km/sem, 6 sorties) pour un 10 km
  S({ id: 'volume10k', nom: 'Julien', sex: 'M', age: 33, height: 178, weight: 68, hrRest: 46, hrMax: 192, vdot: [56, 57], semaines: 40, semaine: [[0, 'easy', 12], [1, 'vo2', 15], [2, 'easy', 13], [3, 'tempo', 15], [4, 'easy', 11], [6, 'long', 24]], courses: [[6, 10000, 1]] }, { dist: 10000, sem: 12, cible: '35:30' }, 90);
  // semi visé en 1:11 avec 60 km/sem : le volume doit monter vers celui qu'exige le chrono
  S({ id: 'semi111', nom: 'Julien', sex: 'M', age: 33, height: 178, weight: 68, hrRest: 45, hrMax: 192, vdot: [60, 61], semaines: 40, semaine: [[1, 'vo2', 13], [3, 'tempo', 14], [4, 'easy', 11], [6, 'long', 22]], courses: [[6, 21097.5, 1]] }, { dist: 21097.5, sem: 16, cible: '1:11:00' }, 60);
  return out;
}
function fmt(s) { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; }

if (process.argv[1] && process.argv[1].endsWith('population.mjs')) {
  const dir = process.argv[2] || 'audit-pop'; const n = +(process.argv[3] || 32); fs.mkdirSync(dir, { recursive: true }); const verite = {};
  for (const { P, objectif, kmSemaine } of population(n)) {
    const { acts, fichiers } = simuler(P);
    const files = [['activities.csv', Buffer.from(csv(acts, fichiers))], ...[...fichiers].map(([id, buf]) => [`activities/${id}.fit.gz`, zlib.gzipSync(buf)])];
    fs.writeFileSync(`${dir}/${P.id}.zip`, zipMany(files));
    verite[P.id] = { profil: P, objectif, kmSemaine, sorties: acts.map((a) => ({ date: a.date, km: Math.round(a.dist) / 1000, type: a.type, vdot: Math.round(a.vdotJour * 10) / 10 })) };
    console.log(P.id, P.sex, P.age, 'VDOT', P.vdot[1], acts.length, 'sorties', `${(fs.statSync(`${dir}/${P.id}.zip`).size / 1e6).toFixed(1)} Mo`);
  }
  fs.writeFileSync(`${dir}/verite.json`, JSON.stringify(verite));
}
