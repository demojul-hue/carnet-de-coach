// Générateur d'exports Strava réalistes pour l'audit : des coureurs de niveaux différents, avec leurs courses, et des pièges de données.
// Chaque sortie est simulée seconde par seconde (FIT) avec une physiologie cohérente : allure choisie à une fraction de la VO2max,
// fréquence cardiaque déduite de la réserve de VO2 (Daniels/Gilbert), dérive cardiaque, bruit. Les chronos de course sortent du VDOT du jour.
// Usage : node scripts/audit/gen.mjs <dossier>   → un .zip par profil + un fichier profils.json (la « vérité » du simulateur)
import fs from 'node:fs';
import zlib from 'node:zlib';
import { encodeFit } from '../e2e/fit.mjs';

export const DAY = 86400000;
const vo2 = (v) => -4.60 + 0.182258 * v + 0.000104 * v * v;
const pct = (t) => 0.8 + 0.1894393 * Math.exp(-0.012778 * t) + 0.2989558 * Math.exp(-0.1932605 * t);
export const vdotOf = (d, s) => { const t = s / 60; return vo2(d / t) / pct(t); };
const velAt = (x) => (-0.182258 + Math.sqrt(0.182258 ** 2 + 4 * 0.000104 * (x + 4.60))) / (2 * 0.000104); // m/min à x ml/kg/min
export function timeFor(vdot, d) { let lo = d / 400 * 60, hi = d / 50 * 60; for (let i = 0; i < 70; i++) { const mid = (lo + hi) / 2; if (vdotOf(d, mid) > vdot) lo = mid; else hi = mid; } return (lo + hi) / 2; }
const rng = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

/** Profils : `vdot` = [début, fin] sur la durée simulée ; `semaine` = séances types (jour 0 = lundi). */
export const PROFILS = [
  { id: 'debutante', nom: 'Léa', sex: 'F', age: 34, height: 168, weight: 64, hrRest: 62, hrMax: 188, vdot: [30, 33.5], semaines: 40,
    semaine: [[1, 'easy', 4], [3, 'easy', 5], [5, 'long', 7]], courses: [[26, 5000, 0.98]] },
  { id: 'amateur10k', nom: 'Marc', sex: 'M', age: 41, height: 178, weight: 74, hrRest: 54, hrMax: 178, vdot: [45, 48.5], semaines: 56,
    semaine: [[1, 'easy', 8], [3, 'vo2', 9], [5, 'easy', 7], [6, 'long', 15]], courses: [[40, 10000, 0.99], [20, 10000, 1.0], [6, 5000, 1.0]] },
  { id: 'marathonien', nom: 'Sofia', sex: 'F', age: 37, height: 169, weight: 58, hrRest: 50, hrMax: 186, vdot: [50, 54], semaines: 70,
    semaine: [[0, 'rec', 8], [1, 'tempo', 12], [2, 'easy', 10], [3, 'easy', 10], [4, 'rec', 8], [5, 'easy', 11], [6, 'long', 26]], courses: [[50, 21097.5, 1.0], [30, 42195, 0.97], [8, 21097.5, 1.0]] },
  { id: 'elite', nom: 'Julien', sex: 'M', age: 33, height: 177, weight: 62, hrRest: 40, hrMax: 192, vdot: [64, 68], semaines: 80,
    semaine: [[0, 'easy', 12], [1, 'vo2', 16], [2, 'easy', 14], [3, 'tempo', 16], [4, 'easy', 12], [5, 'reps', 12], [6, 'long', 28]], courses: [[60, 10000, 1.0], [40, 21097.5, 1.0], [10, 21097.5, 1.0]] },
  { id: 'reprise', nom: 'Hugo', sex: 'M', age: 48, height: 182, weight: 80, hrRest: 58, hrMax: 172, vdot: [50, 50], semaines: 52, pause: [26, 38],
    semaine: [[1, 'easy', 9], [3, 'tempo', 10], [5, 'easy', 8], [6, 'long', 18]], courses: [[44, 10000, 0.9]] },
  { id: 'pieges', nom: 'Inès', sex: 'F', age: 29, height: 165, weight: 55, hrRest: 52, hrMax: 192, vdot: [47, 49], semaines: 40, pieges: true,
    semaine: [[0, 'easy', 7], [2, 'vo2', 9], [4, 'easy', 7], [6, 'long', 16]], courses: [[14, 10000, 1.0]] },
];

/** Une sortie : liste de segments { m (mètres) ou s (secondes), f (fraction de VO2max) } → échantillons à la seconde. */
function flux(start, segs, p, seed) {
  const r = rng(seed); const FIT = Date.UTC(1989, 11, 31) / 1000; const out = []; let d = 0, hr = p.hrRest + 10, t = 0;
  const total = segs.reduce((a, g) => a + (g.s ?? 0), 0) || 3600; const bornes = [];
  for (const g of segs) {
    bornes.push(out.length);
    const v = velAt(p.vdotJour * g.f) / 60; const dur = g.s ?? Math.round(g.m / v);
    for (let i = 0; i < dur; i++, t++) {
      const sp = Math.max(0.5, v * (1 + 0.025 * Math.sin((t + seed) / 29) + 0.015 * (r() - 0.5)));
      const hrr = Math.max(0.15, Math.min(1.02, (vo2(sp * 60) - 3.5) / (p.vdotJour - 3.5)));
      const cible = p.hrRest + (p.hrMax - p.hrRest) * hrr * (1 + 0.06 * Math.min(1, t / 5400)) + (r() - 0.5) * 2; // dérive cardiaque
      hr += (cible - hr) / (g.f > 0.9 ? 14 : 22); d += sp;
      out.push({ t: Math.round(start / 1000 - FIT) + t, dist: d, hr: Math.max(40, Math.min(p.hrMax + 3, Math.round(hr))), speed: sp, cad: Math.round(160 + 0.07 * (sp * 60 - 150) + (r() - 0.5) * 3) });
    }
  }
  void total; out.bornes = bornes; return out;
}

const SEANCES = {
  easy: (km) => [{ m: km * 1000, f: 0.64 }],
  rec: (km) => [{ m: km * 1000, f: 0.58 }],
  long: (km) => [{ m: km * 1000 * 0.9, f: 0.64 }, { m: km * 1000 * 0.1, f: 0.72 }],
  tempo: (km) => [{ m: 2200, f: 0.62 }, { m: Math.max(3000, (km - 4.4) * 1000), f: 0.86 }, { m: 2200, f: 0.6 }],
  vo2: (km) => { const reps = Math.max(4, Math.round((km - 4) / 1.6)); const s = [{ m: 2200, f: 0.62 }]; for (let i = 0; i < reps; i++) { s.push({ m: 1000, f: 0.97 }, { s: 150, f: 0.4 }); } s.push({ m: 1800, f: 0.6 }); return s; },
  // piste : 8 à 12 × 400 m, récupération 200 m trottinés ; un tour (lap) par répétition et par récupération
  piste: (km) => { const n = Math.max(8, Math.min(12, Math.round((km - 4) / 0.6))); const s = [{ m: 2400, f: 0.62 }]; for (let i = 0; i < n; i++) { s.push({ m: 400, f: 1.03 }); if (i < n - 1) s.push({ m: 200, f: 0.5 }); } s.push({ m: 1600, f: 0.6 }); return s; },
  reps: (km) => { const s = [{ m: 2500, f: 0.62 }]; for (let i = 0; i < 10; i++) s.push({ m: 400, f: 1.05 }, { s: 90, f: 0.45 }); s.push({ m: 2000, f: 0.6 }); return s; },
};

export function simuler(P, now = Date.now()) {
  const r = rng(P.id.length * 7919 + P.age); const acts = []; const fichiers = new Map();
  const fin = Math.floor(now / DAY) * DAY; const lundi0 = fin - ((new Date(fin).getUTCDay() + 6) % 7) * DAY - (P.semaines - 1) * 7 * DAY;
  let id = 9000000 + P.id.length * 1000;
  for (let w = 0; w < P.semaines; w++) {
    if (P.pause && w >= P.pause[0] && w < P.pause[1]) continue;
    const reprise = P.pause && w >= P.pause[1] ? Math.min(1, 0.4 + 0.1 * (w - P.pause[1])) : 1;
    const cycle = [1, 1.06, 1.12, 0.8][w % 4] * (P.pic && w >= P.semaines - P.pic[0] ? P.pic[1] : 1); // trois semaines de charge, une semaine légère ; pic de charge final éventuel
    const vd = P.vdot[0] + (P.vdot[1] - P.vdot[0]) * (w / (P.semaines - 1)) - (P.pause && w >= P.pause[1] ? Math.max(0, 5 - 0.4 * (w - P.pause[1])) : 0);
    for (const [dow, type, km0] of P.semaine) {
      if (r() < (P.saute ?? 0.07)) continue; // une séance sautée de temps en temps
      const t0 = lundi0 + (w * 7 + dow) * DAY + (6 + Math.floor(r() * 2) + (type === 'long' ? 1 : 0)) * 3600e3 + Math.floor(r() * 50) * 60e3; if (t0 > now - 3600e3) continue;
      const cw = (P.courses || []).find(([wk]) => P.semaines - 1 - w === wk); const dernier = P.semaine[P.semaine.length - 1][0]; const course = cw && (type === 'long' || (!P.semaine.some((x) => x[1] === 'long') && dow === dernier)) ? cw : null;
      let km = km0 * cycle * reprise * (0.94 + 0.12 * r()); let segs; let nom = { easy: 'Footing', rec: 'Récupération', long: 'Sortie longue', tempo: 'Tempo', vo2: 'Fractionné', reps: 'Vitesse', piste: 'Piste' }[type]; let vdj = vd;
      if (course) { const [, D, k] = course; vdj = vd * k; const sec = timeFor(vdj, D); const f = vo2(D / sec * 60) / vdj; segs = (id % 2 ? [{ s: 600, f: 0.55 }] : []).concat([{ m: D, f }]); km = D / 1000 + (id % 2 ? 1.5 : 0); nom = `Course ${D >= 42000 ? 'marathon' : D > 20000 ? 'semi' : D / 1000 + ' km'}`; }
      else segs = SEANCES[type](km);
      const p = { ...P, vdotJour: vdj };
      let samples = flux(t0, segs, p, id);
      if (P.sansCardio) for (const x of samples) x.hr = 0xFF;
      // tours (laps) : bouton appuyé à chaque répétition sur piste
      const laps = (type === 'piste' || (P.laps && (type === 'vo2' || type === 'reps'))) && !course ? samples.bornes.map((a, k) => { const b = k + 1 < samples.bornes.length ? samples.bornes[k + 1] : samples.length; const sl = samples.slice(a, b); return { tt: sl.length, d: sl[sl.length - 1].dist - (a ? samples[a - 1].dist : 0), hr: P.sansCardio ? null : Math.round(sl.reduce((x, y) => x + y.hr, 0) / sl.length) }; }) : null;
      if (P.pieges && !course) {
        if (id % 11 === 0) { const i = 400 + (id % 300); for (let j = 0; j < 4 && samples[i + j]; j++) samples[i + j].speed = 14; for (let j = i; j < samples.length; j++) samples[j].dist += 60; } // saut GPS de 60 m et 4 s à 50 km/h
        if (id % 13 === 0) for (let j = 900; j < 1500 && j < samples.length; j++) samples[j].hr = 0xFF; // capteur cardiaque décroché
      }
      const dist = samples[samples.length - 1].dist; const mov = samples.length; const hrs = samples.map((s) => s.hr).filter((h) => h < 255); if (!hrs.length) hrs.push(NaN);
      const a = { id: ++id, date: t0, nom: P.nomsNeutres ? 'Course à pied' : `${nom}`, type: course ? 'course' : type, dist, mov, elapsed: mov + Math.round(r() * 60), hrMax: P.sansCardio ? '' : Math.max(...hrs), hrAvg: P.sansCardio ? '' : Math.round(hrs.reduce((x, y) => x + y, 0) / hrs.length), elev: Math.round(dist / 1000 * (4 + 8 * r())), course: !!course, vdotJour: vdj };
      acts.push(a); if (!(P.pieges && id % 17 === 0) && !P.sansFichier) fichiers.set(a.id, encodeFit(samples, laps)); // quelques sorties sans fichier (tapis)
      if (P.pieges && id % 19 === 0) { acts.push({ ...a, id: ++id, date: t0 + 90e3 }); fichiers.set(id, encodeFit(samples)); } // doublon Strava + Garmin
    }
  }
  return { acts, fichiers };
}

const MOIS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function dateStrava(t) { const d = new Date(t); const h = d.getUTCHours(); return `${MOIS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}, ${h % 12 || 12}:${String(d.getUTCMinutes()).padStart(2, '0')}:${String(d.getUTCSeconds()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; }
export function csv(acts, fichiers) {
  const lignes = ['Activity ID,Activity Date,Activity Name,Activity Type,Elapsed Time,Distance,Moving Time,Max Heart Rate,Average Heart Rate,Elevation Gain,Filename'];
  for (const a of acts) lignes.push([a.id, `"${dateStrava(a.date)}"`, `"${a.nom}"`, 'Run', a.elapsed, Math.round(a.dist * 10) / 10, a.mov, a.hrMax, a.hrAvg, a.elev, fichiers.has(a.id) ? `activities/${a.id}.fit.gz` : ''].join(','));
  // des activités qui ne sont pas de la course, pour vérifier qu'elles sont ignorées
  lignes.push(`1,"${dateStrava(Date.now() - 3 * DAY)}","Sortie vélo",Ride,5400,40000,5300,150,130,200,`, `2,"${dateStrava(Date.now() - 4 * DAY)}","Marche",Walk,3600,5000,3600,110,95,20,`);
  return lignes.join('\n');
}

/** Archive .zip avec plusieurs fichiers (compression deflate). */
export function zipMany(files) {
  const parts = [], cds = []; let off = 0;
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b) => { let c = 0xFFFFFFFF; for (const x of b) c = crcT[(c ^ x) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  for (const [name, data] of files) {
    const raw = zlib.deflateRawSync(data), nb = Buffer.from(name), c = crc(data);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(c, 14); lh.writeUInt32LE(raw.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(nb.length, 26);
    const cd = Buffer.alloc(46); cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(20, 4); cd.writeUInt16LE(20, 6); cd.writeUInt16LE(8, 10); cd.writeUInt32LE(c, 16); cd.writeUInt32LE(raw.length, 20); cd.writeUInt32LE(data.length, 24); cd.writeUInt16LE(nb.length, 28); cd.writeUInt32LE(off, 42);
    parts.push(lh, nb, raw); cds.push(cd, nb); off += 30 + nb.length + raw.length;
  }
  const cdb = Buffer.concat(cds); const eo = Buffer.alloc(22); eo.writeUInt32LE(0x06054b50, 0); eo.writeUInt16LE(files.length, 8); eo.writeUInt16LE(files.length, 10); eo.writeUInt32LE(cdb.length, 12); eo.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cdb, eo]);
}

if (process.argv[1] && process.argv[1].endsWith('gen.mjs')) {
  const dir = process.argv[2] || 'audit-data'; fs.mkdirSync(dir, { recursive: true }); const verite = {};
  for (const P of PROFILS) {
    const { acts, fichiers } = simuler(P);
    const files = [['activities.csv', Buffer.from(csv(acts, fichiers))], ...[...fichiers].map(([id, buf]) => [`activities/${id}.fit.gz`, zlib.gzipSync(buf)])];
    fs.writeFileSync(`${dir}/${P.id}.zip`, zipMany(files));
    verite[P.id] = { profil: P, sorties: acts.length, courses: acts.filter((a) => a.course).map((a) => ({ date: new Date(a.date).toISOString().slice(0, 10), km: Math.round(a.dist) / 1000, temps: a.mov, vdot: Math.round(a.vdotJour * 10) / 10 })), km: Math.round(acts.reduce((s, a) => s + a.dist, 0) / 1000) };
    console.log(P.id, acts.length, 'sorties', verite[P.id].km, 'km', `${(fs.statSync(`${dir}/${P.id}.zip`).size / 1e6).toFixed(1)} Mo`);
  }
  fs.writeFileSync(`${dir}/verite.json`, JSON.stringify(verite, null, 1));
}
