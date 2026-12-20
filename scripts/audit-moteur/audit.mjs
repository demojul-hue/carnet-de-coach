// Audit du moteur sur les 200 plans de la revue coach (phase A : constat, sans rien corriger).
//   node scripts/audit-moteur/audit.mjs <dossier de gen.mjs> [sortie.json]
// Lit plans.json + entrees.json (scripts/revue-coach/gen.mjs) et mesure chaque plan : volumes, sortie longue, durées,
// temps par intensité (calculé depuis le détail des séances), cohérence affichée, contraintes. Chaque anomalie a une règle,
// une valeur observée, la limite et une gravité (critique / majeure / mineure).
import { readFileSync, writeFileSync } from 'node:fs';
import { pacesOf } from '../../app/src/core/engine.ts';

const dir = process.argv[2], outF = process.argv[3];
const P = JSON.parse(readFileSync(`${dir}/plans.json`, 'utf8')).plans;
const E = Object.fromEntries(JSON.parse(readFileSync(`${dir}/entrees.json`, 'utf8')).profils.map((x) => [x.id, x]));
const DAYS = ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'];
const INT = { E: 'facile', REC: 'facile', M: 'modere', fart: 'modere', T: 'seuil', K10: 'seuil', SEMI: 'seuil', I: 'haute', K5: 'haute', K3: 'haute', R: 'haute', hill: 'haute', desc: 'modere' };
const r1 = (x) => Math.round(x * 10) / 10;
// côtes ou fartlek collés à une sortie longue facile : séance modérée admise (choix de judo, 19 déc. 2026)
const facileL = (s) => s.f === 'l' && !(s.spec && s.spec.seq || []).some((g) => g.k === 'rep');
const modereLongue = (a, b) => (['hill', 'fart'].includes(a.k) && facileL(b)) || (['hill', 'fart'].includes(b.k) && facileL(a));

// temps (s) et km d'une séance, recalculés depuis son détail ; temps par intensité
function detail(s, pc) {
  const t = { facile: 0, modere: 0, seuil: 0, haute: 0 }; let km = 0;
  const pace = (p) => p === 'E' ? (pc.E[0] + pc.E[1]) / 2 : p === 'hill' ? pc.T * 1.25 : p === 'fart' ? pc.M : p === 'desc' ? pc.E[0] : pc[p] || (pc.E[0] + pc.E[1]) / 2;
  for (const g of (s.spec && s.spec.seq) || []) {
    if (['wu', 'cd', 'run'].includes(g.k)) { km += g.km || 0; t[INT[g.p] || 'facile'] += (g.km || 0) * pace(g.p); }
    else if (g.k === 'rep') {
      const n = g.n || 1, d = g.d ? g.d / 1000 : (g.t || 0) / pace(g.p), tt = g.t || d * pace(g.p);
      km += n * d; t[INT[g.p] || 'modere'] += n * tt;
      if (g.rec && n > 1) { const marche = g.rec.how === 'marche', rt = g.rec.how === 'descente' && !g.rec.t ? tt * 1.5 : g.rec.t || (g.rec.d ? g.rec.d / 1000 * (marche ? 600 : pc.REC) : 0); t.facile += (n - 1) * rt; if (!marche) km += (n - 1) * (g.rec.d ? g.rec.d / 1000 : rt / pc.REC); }
    } else if (g.k === 'strides') { t.facile += (g.n || 0) * 40; km += (g.n || 0) * 0.15; }
    else if (g.k === 'walk') { t.facile += (g.n || 0) * ((g.run || 0) + (g.walk || 0)); km += (g.n || 0) * ((g.run || 0) / pace('E') + (g.walk || 0) / 600); }
    else if (g.k === 'drills') t.facile += 300;
  }
  return { t, km, sec: t.facile + t.modere + t.seuil + t.haute };
}

const rows = [];
for (const { id, plan: pl, gardeFous } of P) {
  const ent = E[id], prof = ent.profil, inp = ent.entreeMoteur, G = inp.goal || {};
  const an = []; const add = (g, regle, obs, lim, txt) => an.push({ g, regle, obs, lim, txt });
  const weeks = pl.weeks || [];
  const durMax = (+G.dur || 60) * 60;
  const vols = weeks.map((w) => w.vol);
  const flat = weeks.flatMap((w) => w.days);
  const raceIdx = flat.findIndex((s) => s.f === 'race' && !s.charge && (s.principale || true));
  const lastRace = (() => { let k = -1; flat.forEach((s, i) => { if (s.f === 'race' && !s.charge) k = i; }); return k; })();
  let tot = { facile: 0, modere: 0, seuil: 0, haute: 0 }, longMax = 0, longMaxSec = 0, secMax = 0, nQ = 0, nWkFull = 0;
  weeks.forEach((w, k) => {
    const pc = w.paces || pl.paces; let sumKm = 0, longKm = 0, maxEasy = 0, hard = [];
    const all = [...w.days.map((s, i) => ({ s, i, m: false })), ...(w.doubles || []).map(([i, s]) => ({ s, i, m: true }))];
    for (const { s, i, m } of all) {
      sumKm += (s.f === 'race' && !s.charge) ? 0 : (s.km || 0);
      if (s.f === 'r' || s.f === 'race') continue;
      const d = detail(s, pc);
      if (s.spec && s.spec.seq && s.spec.seq.length && Math.abs(d.km - s.km) > Math.max(1.5, s.km * 0.15)) add('mineure', 'affiche-km', `${s.km} km affichés / ${r1(d.km)} km au détail`, '±15 %', `S${w.w} ${DAYS[i]} « ${s.t} »`);
      if (s.sec && d.sec && Math.abs(d.sec - s.sec) > Math.max(300, s.sec * 0.15)) add('majeure', 'affiche-duree', `${Math.round(s.sec / 60)} min affichées / ${Math.round(d.sec / 60)} min au détail`, '±15 %', `S${w.w} ${DAYS[i]} « ${s.t} »`);
      for (const z in tot) tot[z] += d.t[z];
      secMax = Math.max(secMax, s.sec || 0);
      const lim = (DAYS[i] === 'sa' || DAYS[i] === 'di' || DAYS[i] === pl.longDay) ? (G.durWe && s.f !== 'l' ? Math.max(durMax, G.durWe * 60) : null) : durMax;
      if (lim && (s.sec || 0) > lim * 1.05 && !m) { const x = s.sec / lim; add(pl.volumeLibre ? 'info' : x > 1.25 ? 'critique' : x > 1.1 ? 'majeure' : 'mineure', pl.volumeLibre ? 'dispo-volume-choisi' : 'dispo', `${Math.round(s.sec / 60)} min`, `${lim / 60} min déclarées`, `S${w.w} ${DAYS[i]} « ${s.t} »`); }
      if (!lim && s.f !== 'l' && (s.sec || 0) > Math.max(durMax, 7200) * 1.1) add('majeure', 'dispo-we', `${Math.round(s.sec / 60)} min`, '2 h supposées', `S${w.w} ${DAYS[i]} « ${s.t} »`);
      if (!lim && (s.sec || 0) > durMax * 1.1 && !pl.peakSrc) add('info', 'we-suppose', `${Math.round(s.sec / 60)} min le ${DAYS[i]}`, `seule durée déclarée : ${durMax / 60} min en semaine`, '');
      if (s.f === 'l') { longKm = Math.max(longKm, s.km); if (s.km > longMax) { longMax = s.km; longMaxSec = s.sec || 0; } }
      else if (!m) maxEasy = Math.max(maxEasy, s.f === 'e' ? s.km : 0);
      if (['q', 'v'].includes(s.f)) nQ++;
      if (['q', 'v', 'l'].includes(s.f) && !m) hard.push(i);
      if (s.km > 0 && s.km < 3 && !pl.beginner && !pl.reprise && (pl.vdot || 0) >= 40 && s.f !== 'r') add('mineure', 'seance-courte', `${s.km} km`, '≥ 3 km hors débutant', `S${w.w} ${DAYS[i]} « ${s.t} »`);
    }
    if (Math.abs(sumKm - w.vol) > 1.5) add('critique', 'affiche-volume', `${w.vol} km affichés / ${r1(sumKm)} km de séances`, '±1,5 km', `S${w.w}`);
    const full = !w.light && w.ph < 3 && !w.days.some((s) => s.f === 'race');
    if (full) nWkFull++;
    // 2 sorties par semaine : la sortie longue pèse jusqu'à 62 % (lot 2 du cahier du coach, partLongueMax)
    const partMax = (pl.n || 3) <= 2 ? 0.62 : 0.5;
    if (full && longKm && w.vol && longKm / w.vol > partMax) add(longKm / w.vol > partMax + 0.05 ? 'majeure' : 'mineure', 'part-longue', `${Math.round(longKm / w.vol * 100)} % (${longKm}/${w.vol} km)`, `≤ ${Math.round(partMax * 100)} %`, `S${w.w}`);
    if (full && longKm && maxEasy > longKm) add('mineure', 'footing>longue', `${maxEasy} km > ${longKm} km`, 'footing ≤ sortie longue', `S${w.w}`);
    hard.sort((a, b) => a - b); for (let j = 1; j < hard.length; j++) if (hard[j] - hard[j - 1] === 1 && !modereLongue(w.days[hard[j - 1]], w.days[hard[j]])) add('majeure', 'durs-consecutifs', `${DAYS[hard[j - 1]]}+${DAYS[hard[j]]}`, 'un jour facile entre deux séances dures', `S${w.w}`);
    if (k > 0 && full && !weeks[k - 1].light && weeks[k - 1].vol > 0) { const h = w.vol / weeks[k - 1].vol - 1; if (h > (pl.hausse || 10) / 100 + 0.03 && w.vol - weeks[k - 1].vol > 3) add('majeure', 'hausse', `+${Math.round(h * 100)} % (${weeks[k - 1].vol}→${w.vol})`, `+${pl.hausse || 10} %`, `S${w.w}`); }
    const prev = weeks.slice(0, k).reverse().find((x) => !x.light && !x.days.some((s) => s.f === 'race'));
    if (w.light && prev && w.charge && prev.charge && w.charge.interne > prev.charge.interne * 0.9 && w.vol > prev.vol * 0.9) add('majeure', 'allegee-sans-baisse', `charge ${prev.charge.interne}→${w.charge.interne}, ${prev.vol}→${w.vol} km`, 'charge ou volume −10 %', `S${w.w}`);
  });
  if (lastRace > -1 && flat.slice(lastRace + 1).some((s) => s.f !== 'r')) add('critique', 'apres-course', 'séance après la course principale', '0', '');
  const totT = tot.facile + tot.modere + tot.seuil + tot.haute || 1;
  const pc0 = pl.paces;
  if (pc0) {
    if (!(pc0.REC > pc0.E[1] - 1 && pc0.E[0] > pc0.M && pc0.M > pc0.T && pc0.T > pc0.I && pc0.I > pc0.R)) add('critique', 'ordre-allures', JSON.stringify(pc0).slice(0, 80), 'REC>E>M>T>I>R', '');
  }
  // allures des semaines vs niveau actuel : le moteur fait glisser les allures vers le chrono visé
  const vdW = weeks.map((w) => w.vdot || pl.vdot), vdMax = Math.max(...vdW);
  if (pl.vdot && vdMax - pl.vdot >= 1) add(vdMax - pl.vdot >= 3 ? 'critique' : 'majeure', 'allures-objectif', `VDOT des allures jusqu’à ${r1(vdMax)} pour un niveau actuel ${r1(pl.vdot)}`, 'allures = niveau actuel', `dès S${weeks[vdW.findIndex((v) => v - pl.vdot >= 1)]?.w}`);
  if (vdW.length && Math.abs(vdW[0] - pl.vdot) >= 1) add('majeure', 'allures-s1', `S1 à VDOT ${r1(vdW[0])}`, `niveau ${r1(pl.vdot)}`, '');
  const kmNow = pl.kmNow || 0, w1 = vols[0] || 0, pk = Math.max(0, ...vols);
  // blessure, grossesse : départ réduit voulu (retour du coach) ; une note qui dit pourquoi : constat expliqué
  const sante = (pl.profile && pl.profile.health) || {}, voulu = sante.blessure === 'oui' || sante.grossesse === 'oui';
  const dit = (pl.notes || []).some((x) => /première semaine, moins que tes|plafonne/.test(x.t));
  if (kmNow >= 15 && !pl.reprise && !pl.beginner && w1 < kmNow * 0.8) add(voulu ? 'info' : dit ? 'mineure' : 'majeure', 's1-sous-actuel', `${w1} km pour ${kmNow} km actuels`, '≥ 80 %', '');
  if (kmNow >= 15 && !pl.reprise && pk < kmNow * 0.8 && (weeks.length >= 6)) add('majeure', 'pic-sous-actuel', `${pk} km`, `≥ ${Math.round(kmNow * 0.8)} km`, '');
  // trail : la sortie longue se compte en durée, jusqu'à 4 h selon le km-effort (core/trail.ts longueMax)
  if (longMaxSec > 3 * 3600 + 300 && !pl.trail) add((pl.vdot || 0) < 55 ? 'majeure' : 'mineure', 'longue>3h', `${Math.round(longMaxSec / 60)} min`, '3 h', '');
  if (pl.statut ? pl.statut !== 'realisable' : (!pl.feasible || pl.goalAsked)) add('info', pl.statut ? 'statut:' + pl.statut : 'declasse', `${pl.need ?? '?'} → ${pl.reached ?? '?'}`, '', (pl.notes || []).map((n) => n.k).join(','));
  for (const g of gardeFous || []) add('majeure', 'garde-fou:' + g.rule, g.msg.slice(0, 90), '', `S${g.w}`);
  const nW = weeks.length || 1;
  rows.push({ id, titre: ent.titre, dist: G.dist || G.type, semaines: G.weeks ?? null, vdot: r1(pl.vdot || 0), vdotBut: r1(pl.vdotBut || 0), vdotMaxAllures: r1(vdMax), declare: prof.kmv ?? null, montre4s: inp.watch && inp.watch.km4w ? r1(inp.watch.km4w) : null, kmNow, s1: w1, pic: pk, picVise: pl.peak, seances: pl.n, seancesVoulues: pl.seancesVoulues, longueMax: longMax, longueMaxMin: Math.round(longMaxSec / 60), seanceMaxMin: Math.round(secMax / 60), dureeDeclaree: +G.dur || null,
    facile: Math.round(tot.facile / totT * 100), modere: Math.round(tot.modere / totT * 100), seuil: Math.round(tot.seuil / totT * 100), haute: Math.round(tot.haute / totT * 100), qualiteParSem: r1(nQ / nW), faisable: pl.statut || (pl.goalAsked ? 'déclassé' : pl.feasible ? 'oui' : 'non faisable'), libre: !!pl.volumeLibre, nomCourse: pl.nomCourse, anomalies: an });
}
const cnt = {}; for (const r of rows) for (const a of r.anomalies) { const k = `${a.g}|${a.regle}`; cnt[k] = cnt[k] || { n: 0, plans: new Set() }; cnt[k].n++; cnt[k].plans.add(r.id); }
const res = Object.entries(cnt).map(([k, v]) => ({ g: k.split('|')[0], regle: k.split('|')[1], occurrences: v.n, plans: v.plans.size, ex: [...v.plans].slice(0, 6).join(' ') })).sort((a, b) => ['critique', 'majeure', 'mineure', 'info'].indexOf(a.g) - ['critique', 'majeure', 'mineure', 'info'].indexOf(b.g) || b.plans - a.plans);
console.table(res);
if (outF) writeFileSync(outF, JSON.stringify({ resume: res, plans: rows.map((r) => ({ ...r, anomalies: r.anomalies })) }, null, 1));
