// Contrôles de cohérence de l'audit : ce que le coach calcule et propose, comparé à la vérité du simulateur et aux règles
// d'entraînement que l'appli cite (Daniels, Seiler, Gabbett, Pfitzinger, Mujika). Chaque écart est classé haute / moyenne / basse.
// Usage : node scripts/audit/checks.mjs <dossier population> <dossier des résultats> [rapport.json]
import fs from 'node:fs';
import { qualite } from '../../app/src/core/qualite.ts';

const [dir, res, sortie = `${res}/rapport.json`] = process.argv.slice(2);
const verite = JSON.parse(fs.readFileSync(`${dir}/verite.json`, 'utf8'));
const DAY = 86400000; const key = (t) => new Date(t).toISOString().slice(0, 10);
const vo2 = (v) => -4.60 + 0.182258 * v + 0.000104 * v * v;
const velAt = (x) => (-0.182258 + Math.sqrt(0.182258 ** 2 + 4 * 0.000104 * (x + 4.60))) / (2 * 0.000104);
const paceAt = (vd, f) => 60000 / velAt(vd * f); // s/km à une fraction de VO2max
const fP = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const HARD = new Set(['Q', 'L', 'R']);
const TYPE_ATTENDU = { easy: 'footing', rec: 'footing', long: 'longue', tempo: 'seuil', vo2: 'fractionne', piste: 'fractionne', reps: 'fractionne', course: 'course' };

const constats = []; const stats = { coureurs: 0, semaines: 0, jours: 0, seances: 0, bonnesSeances: 0, confusion: {} };
const note = (id, gravite, regle, detail) => constats.push({ id, gravite, regle, detail });

for (const f of fs.readdirSync(res).filter((x) => x.endsWith('.json') && x !== 'rapport.json')) {
  const R = JSON.parse(fs.readFileSync(`${res}/${f}`, 'utf8')); const { id, A } = R; const v = verite[id]; if (!v) continue; stats.coureurs++;
  const P = v.profil; const vrai = P.vdot[1];
  // erreurs JavaScript
  for (const e of R.erreurs || []) note(id, 'haute', 'Erreur JavaScript', e.slice(0, 160));
  // A. niveau
  if (A.vdot == null || !isFinite(A.vdot)) note(id, 'haute', 'Niveau', 'VDOT absent');
  else { const d = A.vdot - vrai; if (Math.abs(d) > 3) note(id, 'haute', 'Niveau', `VDOT ${A.vdot.toFixed(1)} pour ${vrai} réel (écart ${d.toFixed(1)})`); else if (Math.abs(d) > 2) note(id, 'moyenne', 'Niveau', `VDOT ${A.vdot.toFixed(1)} pour ${vrai} réel (écart ${d.toFixed(1)})`); }
  // B. allures : ordre et accord avec Daniels pour le VDOT affiché
  const pc = A.paces || {}; const ord = [['R', pc.R], ['I', pc.I], ['T', pc.T], ['M', pc.M], ['E-', pc.E && pc.E[0]], ['E+', pc.E && pc.E[1]]].filter((x) => x[1]);
  for (let i = 1; i < ord.length; i++) if (ord[i][1] < ord[i - 1][1]) note(id, 'haute', 'Allures', `${ord[i][0]} (${fP(ord[i][1])}) plus rapide que ${ord[i - 1][0]} (${fP(ord[i - 1][1])})`);
  if (A.vdot && pc.T) { const att = paceAt(A.vdot, 0.88); if (Math.abs(pc.T / att - 1) > 0.04) note(id, 'moyenne', 'Allures', `seuil ${fP(pc.T)}/km, Daniels donne ${fP(att)}/km pour VDOT ${A.vdot.toFixed(1)}`); }
  // C. zones et FC max
  const zb = A.zoneBpm || []; for (let i = 1; i < zb.length; i++) if (zb[i] <= zb[i - 1]) note(id, 'haute', 'Zones', `zones cardiaques non croissantes ${zb.join('/')}`);
  if (A.hrMax && Math.abs(A.hrMax - P.hrMax) > 10 && !P.sansCardio) note(id, 'moyenne', 'FC max', `${A.hrMax} bpm estimés pour ${P.hrMax} réels`);
  // D. plan
  const plan = A.plan;
  if (!plan) note(id, 'haute', 'Plan', 'aucun plan pour un objectif valide');
  else {
    const jours = []; plan.W.forEach((w) => w.days.forEach((d, i) => jours.push({ t: w.t + i * DAY, w, d })));
    stats.semaines += plan.W.length; stats.jours += jours.length;
    const futur = jours.filter((x) => x.t >= A.today - DAY);
    // jours durs consécutifs
    for (let i = 1; i < futur.length; i++) { const a = futur[i - 1].d, b = futur[i].d; if (HARD.has(a.k) && HARD.has(b.k)) note(id, 'moyenne', 'Plan : deux jours durs de suite', `${key(futur[i - 1].t)} ${a.title} puis ${b.title}`); }
    // valeurs
    for (const x of futur) { if (!isFinite(x.d.km) || x.d.km < 0) note(id, 'haute', 'Plan : valeur', `${key(x.t)} ${x.d.title} km=${x.d.km}`); if (x.d.k !== 'X' && x.d.km === 0 && !/repos|natation|vélo/i.test(x.d.title)) note(id, 'basse', 'Plan : séance vide', `${key(x.t)} ${x.d.title}`); if (/NaN|undefined/.test(x.d.det + x.d.title)) note(id, 'haute', 'Plan : texte', `${key(x.t)} ${x.d.title} : ${x.d.det}`); }
    // allures dans les séances
    for (const x of futur.filter((y) => y.d.k === 'Q' || y.d.k === 'L')) {
      for (const m of String(x.d.det).matchAll(/(\d{1,2}):(\d{2})\/km/g)) { const s = +m[1] * 60 + +m[2]; const pcw = x.w.pc || pc; if (pcw.R && pcw.E && (s < pcw.R * 0.93 || s > pcw.E[1] * 1.12)) note(id, 'haute', 'Plan : allure hors zones', `${key(x.t)} ${x.d.title} : ${fP(s)}/km (R ${fP(pcw.R)}, E ${fP(pcw.E[1])})`); }
    }
    // semaines : volume, sortie longue, part facile, progression
    const totaux = plan.W.map((w) => w.days.reduce((s, d) => s + (d.km || 0) + (d.dbl || 0), 0));
    const hist = Math.max(A.km4w || 0, A.km12w || 0);
    plan.W.forEach((w, i) => {
      const tot = totaux[i]; if (tot <= 0) return;
      const L = w.days.filter((d) => d.k === 'L').reduce((s, d) => Math.max(s, d.km), 0);
      if (L > 0 && L / tot > (tot < 25 ? 0.5 : w.days.filter((d) => d.k !== 'X' && d.km > 0).length <= 3 ? 0.46 : 0.42)) note(id, 'moyenne', 'Plan : sortie longue trop grosse', `S${i + 1} ${L} km sur ${tot.toFixed(0)} km (${Math.round((L / tot) * 100)} %)`);
      if (L > 38) note(id, 'haute', 'Plan : sortie longue', `S${i + 1} sortie longue de ${L} km`);
      // une séance de qualité compte environ pour moitié de facile (échauffement, récupérations, retour au calme)
      const facile = w.days.reduce((s, d) => s + (d.k === 'Q' ? d.km * 0.5 : d.k === 'R' ? 0 : d.km) + (d.dbl || 0), 0);
      if (w.phase !== 'course' && w.phase !== 'affûtage' && facile / tot < 0.62) note(id, 'moyenne', 'Plan : trop peu de facile', `S${i + 1} ${Math.round((facile / tot) * 100)} % facile`);
      const nQ = w.days.filter((d) => d.k === 'Q').length;
      if (vrai < 36 && nQ > 1) note(id, 'moyenne', 'Plan : débutant', `S${i + 1} ${nQ} séances de qualité pour un VDOT ${vrai}`);
      if (P.age >= 65 && nQ > 2) note(id, 'moyenne', 'Plan : senior', `S${i + 1} ${nQ} séances de qualité à ${P.age} ans`);
      if (i > 0 && !['course', 'affûtage', 'récup'].includes(w.phase) && !w.days.some((d) => d.k === 'R')) { const avant = Math.max(...totaux.slice(Math.max(0, i - 3), i)); if (avant > 0 && tot > avant * 1.15 + 2) note(id, 'moyenne', 'Plan : progression', `S${i + 1} ${tot.toFixed(0)} km après ${avant.toFixed(0)} km au plus (+${Math.round((tot / avant - 1) * 100)} %)`); }
    });
    if (hist > 0 && totaux[0] > hist * 1.3 + 6) note(id, 'haute', 'Plan : départ trop haut', `1re semaine ${totaux[0].toFixed(0)} km pour ${hist.toFixed(0)} km/sem récents`);
    const pic = Math.max(...totaux.filter((_, i) => !plan.W[i].days.some((d) => d.k === 'R'))); if (hist > 0 && pic > Math.max(hist * 1.7 + 10, (A.wkAvgBest8 || 0) * 1.25)) note(id, 'moyenne', 'Plan : pic de volume', `pic ${pic.toFixed(0)} km/sem pour ${hist.toFixed(0)} récents et ${(A.wkAvgBest8 || 0).toFixed(0)} au mieux`);
    // jour de course et affûtage
    const g = plan.mains && plan.mains[0];
    if (g) {
      const jr = jours.find((x) => key(x.t) === key(g.t)); if (!jr || jr.d.k !== 'R') note(id, 'haute', 'Plan : jour de course', `objectif le ${key(g.t)} : ${jr ? jr.d.title : 'absent du plan'}`);
      const veille = jours.find((x) => key(x.t) === key(g.t - DAY)); if (veille && (veille.d.k === 'Q' || veille.d.k === 'L')) note(id, 'haute', 'Plan : veille de course', `${veille.d.title} la veille`);
      const iw = plan.W.findIndex((w) => g.t >= w.t && g.t < w.t + 7 * DAY); const peak = Math.max(...totaux.slice(0, Math.max(1, iw)));
      if (iw > 2 && g.dist >= 42000 && totaux[iw - 1] > peak * 0.8) note(id, 'moyenne', 'Plan : affûtage', `semaine avant la course ${totaux[iw - 1].toFixed(0)} km pour un pic de ${peak.toFixed(0)}`);
      // E. statut de l'objectif
      const amb = v.objectif.ambition;
      if (amb != null && amb <= 0.86 && !/hors de portée|ambitieux/.test(g.status || '')) note(id, 'haute', 'Objectif', `temps visé ${v.objectif.cible} (${Math.round((1 / amb - 1) * 100)} % au-delà du niveau) jugé « ${g.status} »`);
      if (amb != null && amb >= 1 && /hors de portée/.test(g.status || '')) note(id, 'moyenne', 'Objectif', `temps visé réaliste ${v.objectif.cible} jugé « hors de portée »`);
    }
    // K. bilan : signaux de manque d'énergie → le volume n'augmente plus
    if (R.bilan && R.bilan['en.fatigue']) { const build = totaux.slice(0, 6); const ref = Math.max(build[0], build[1] ?? 0); /* une 1re semaine réduite par le plan dynamique n'est pas la référence */ if (Math.max(...build.slice(2)) > ref * 1.06 + 1) note(id, 'haute', 'Bilan : manque d’énergie', `volume qui augmente malgré les signaux (${build.map((x) => x.toFixed(0)).join(' → ')})`); }
  }
  // F. projections : prudent ≥ réaliste ≥ ambitieux
  if (Array.isArray(A.proj)) { const by = Object.fromEntries(A.proj.map((p) => [p.name, p])); if (by.Prudent && by.Réaliste && by.Ambitieux) for (let h = 0; h < 4; h++) { const a = by.Prudent.h[h], b = by.Réaliste.h[h], c = by.Ambitieux.h[h]; if (a && b && c && !(a.t10 >= b.t10 - 1 && b.t10 >= c.t10 - 1)) note(id, 'moyenne', 'Projections', `10 km à ${a.m} mois : prudent ${fP(a.t10)}, réaliste ${fP(b.t10)}, ambitieux ${fP(c.t10)}`); } }
  // G/H. textes et débordements
  for (const [tab, pg] of Object.entries(R.pages || {})) {
    if (!pg) continue; const m = pg.texte.match(/.{0,40}(NaN|undefined|Infinity|\[object|: null\b).{0,40}/); if (m) note(id, 'haute', `Texte (${tab})`, m[0].replace(/\s+/g, ' '));
    if (pg.over && pg.over.length) note(id, 'basse', `Débordement 360 px (${tab})`, pg.over.join(', '));
    if (pg.nan && pg.nan.length) note(id, 'haute', `Graphique NaN (${tab})`, pg.nan.join(', '));
  }
  // I. qualité des séances : type reconnu d'après les données seules
  for (const r of A.runs || []) {
    const s = v.sorties.find((x) => Math.abs(x.date - r.date) < 15 * 60e3); if (!s) continue; const att = TYPE_ATTENDU[s.type]; if (!att) continue;
    const q = qualite(r, { paces: A.paces, vdot: A.vdot, hrMax: A.hrMax, zoneBpm: A.zoneBpm, efNow: A.efNow });
    stats.seances++; const k = `${att} → ${q.type}`; stats.confusion[k] = (stats.confusion[k] || 0) + 1;
    if (q.type === att || (att === 'footing' && q.type === 'longue' && r.mov >= 75 * 60) || (att === 'longue' && q.type === 'footing' && r.mov < 75 * 60)) stats.bonnesSeances++;
    else if (!(att === 'longue' && q.type === 'footing' && r.mov < 75 * 60)) note(id, att === 'fractionne' || q.type === 'fractionne' ? 'moyenne' : 'basse', 'Séance mal reconnue', `${key(r.date)} ${s.type} (${r.km.toFixed(1)} km, ${Math.round(r.mov / 60)} min) lue « ${q.nom} »${r.reps ? ` [${r.reps.reps.length} rép.]` : ''}`);
    if ((s.type === 'easy' || s.type === 'rec') && q.verdict === 'peu productive') note(id, 'basse', 'Critique d’un footing', `${key(r.date)} footing simulé à 64 % de VO2max jugé « peu productive » : ${q.moins.join(' / ').slice(0, 160)}`);
  }
}
// synthèse
const par = (g) => constats.filter((c) => c.gravite === g);
const regles = {}; for (const c of constats) { const k = `${c.gravite} · ${c.regle}`; (regles[k] ||= { n: 0, coureurs: new Set(), ex: [] }); regles[k].n++; regles[k].coureurs.add(c.id); if (regles[k].ex.length < 3) regles[k].ex.push(`${c.id} : ${c.detail}`); }
const synthese = Object.entries(regles).sort((a, b) => b[1].n - a[1].n).map(([k, x]) => ({ regle: k, n: x.n, coureurs: x.coureurs.size, exemples: x.ex }));
fs.writeFileSync(sortie, JSON.stringify({ stats, haute: par('haute').length, moyenne: par('moyenne').length, basse: par('basse').length, synthese, constats }, null, 1));
console.log(`${stats.coureurs} coureurs, ${stats.semaines} semaines de plan, ${stats.seances} séances lues (${Math.round((stats.bonnesSeances / Math.max(1, stats.seances)) * 100)} % bien reconnues)`);
console.log(`constats : ${par('haute').length} hauts, ${par('moyenne').length} moyens, ${par('basse').length} bas`);
for (const s of synthese) console.log(`- ${s.regle} : ${s.n} (${s.coureurs} coureurs) — ${s.exemples[0]}`);
console.log('confusion :', JSON.stringify(stats.confusion));
