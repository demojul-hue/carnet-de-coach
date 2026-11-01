// Vrais fichiers de montre (jeux de test publics des décodeurs FIT : python-fitparse, tormoder/fit) passés dans le décodeur de
// l'appli, le calcul des statistiques de flux, la détection des répétitions et le jugement de qualité. Vérifie qu'aucun fichier
// (corrompu, tronqué, multisport, vélo, piscine, réglages) ne fait planter l'appli et que les chiffres restent plausibles.
// Usage : node scripts/audit/fit-reels.mjs <dossier contenant des .fit>
//   git clone --depth 1 https://github.com/dtcooper/python-fitparse ; git clone --depth 1 https://github.com/tormoder/fit
import fs from 'node:fs';
import path from 'node:path';
import { decodeFit, streamStats } from '../../app/src/core/fit.ts';
import { qualite } from '../../app/src/core/qualite.ts';

const dir = process.argv[2]; const vus = new Set(); let n = 0, lus = 0, pb = 0;
const fichiers = []; (function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.fit$/i.test(f)) fichiers.push(p); } })(dir);
const c = { paces: { E: [330, 370], T: 270, I: 245, R: 228 }, vdot: 50, hrMax: 190, zoneBpm: [137, 156, 165, 175] };
for (const p of fichiers) {
  const buf = fs.readFileSync(p); const h = buf.length + ':' + buf.subarray(0, 64).toString('hex'); if (vus.has(h)) continue; vus.add(h); n++;
  let ligne = `${path.basename(p).padEnd(48)} `;
  try {
    const st = decodeFit(new Uint8Array(buf));
    if (!st) { ligne += 'pas de flux (fichier sans enregistrements de course : normal pour réglages, séances, balance)'; console.log(ligne); continue; }
    lus++; const s = streamStats(st, 190); const dur = st.T[st.T.length - 1] - st.T[0]; const km = s.splits.length + 0;
    const dist = (st.D.filter((x) => x != null).pop() || 0) / 1000;
    const pas = []; if (dist > 0 && dur > 0 && dist / (dur / 3600) > 80) pas.push('vitesse moyenne > 80 km/h');
    if (Object.values(s.mms || {}).some((v) => v > 30)) pas.push('vitesse maximale > 108 km/h');
    if (s.dec != null && Math.abs(s.dec) > 0.5) pas.push(`découplage ${s.dec.toFixed(2)}`);
    const z = []; for (let b = 35; b < 231; b++) if (s.hist[b]) z.push(b);
    const run = { km: dist, mov: dur, hrAvg: null, splits: s.splits, dec: s.dec, mms: s.mms, reps: s.reps, hrr: s.hrr };
    const q = dist > 0.5 && dur > 300 ? qualite(run, c) : null;
    ligne += `${String(st.T.length).padStart(6)} pts, ${dist.toFixed(1).padStart(6)} km, ${Math.round(dur / 60).toString().padStart(4)} min, tours ${String((st.L || []).length).padStart(3)}, rép. ${s.reps ? s.reps.reps.length : 0}, FC ${z.length ? `${z[0]}–${z[z.length - 1]}` : '—'}${q ? `, lu « ${q.nom} »` : ''}${pas.length ? '  ⚠ ' + pas.join(', ') : ''}`;
    if (pas.length) pb++;
  } catch (e) { pb++; ligne += `PLANTAGE ${e.message}`; }
  console.log(ligne);
}
console.log(`${n} fichiers distincts, ${lus} avec un flux d'activité, ${pb} problème(s)`);
