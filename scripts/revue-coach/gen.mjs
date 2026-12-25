// Génère les plans de revue coach avec le moteur de Tempo, sans aucune retouche :
//   node scripts/revue-coach/gen.mjs [dossier-de-sortie] [--profils profils-200.mjs] [--par 50]
//   (par défaut : docs/revue-coach, les 50 profils de profils.mjs, un seul plans.html ; --par N découpe en recap.html + plans-1.html…)
// Sorties : plans.html (récapitulatif + une fiche par profil), recap.csv, entrees.json (entrées exactes du moteur),
// plans.json (sorties brutes du moteur). Le PDF se fait avec scripts/revue-coach/pdf.mjs.
import { buildPlan, check, proposeVolume, mmss, hms, lbl, niveauTexte, vdotEstime } from '../../app/src/core/engine.ts';
import { buildSession, buildMobilite, sessionKeyFor } from '../../app/src/core/strength.ts';
import { nettoyer, pourMoteur } from '../../app/src/core/testeffort.ts';
import { mkdirSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

// charge de la semaine lue dans son contexte (retour du coach, 19 déc. 2026 : « 1 dure » collé à toutes les semaines se lisait
// « semaine dure ») : écart à la plus chargée des semaines pleines d'avant, nature de la semaine, nombre de séances dures
const chargeTxt = (wk, plan) => {
  const i = plan.weeks.indexOf(wk), ref = Math.max(0, ...plan.weeks.slice(0, i).filter((w) => !w.light && w.ph < 3 && w.charge).map((w) => w.charge.interne));
  const ctx = wk.ph === 3 ? 'affûtage' : wk.light ? 'allégée' : ((plan.notes || []).some((n) => /Blessure déclarée|reprise/i.test(n.t)) && wk.w <= 3) ? 'reprise' : '';
  const rel = ref ? ` (${wk.charge.interne >= ref ? '+' : '−'}${Math.abs(Math.round((wk.charge.interne / ref - 1) * 100))} %)` : '';
  const d = wk.charge.dures;
  return `charge ${wk.charge.interne}${rel}${ctx ? ' · ' + ctx : ''} · ${d ? d + ' séance' + (d > 1 ? 's' : '') + ' dure' + (d > 1 ? 's' : '') : 'aucune séance dure'}`;
};
import { resolve } from 'node:path';

const argv = process.argv.slice(2), opt = (k) => { const i = argv.indexOf(k); return i > -1 ? argv.splice(i, 2)[1] : null; };
const FICHIER = opt('--profils') || 'profils.mjs', PAR = +opt('--par') || 0;
const { PROFILS, entree, NOW } = await import(new URL('./' + FICHIER, import.meta.url));
const NB = PROFILS.length;
const OUT = resolve(argv[0] || 'docs/revue-coach');
mkdirSync(OUT, { recursive: true });
let commit = 'inconnu'; try { commit = execSync('git rev-parse --short HEAD').toString().trim(); } catch { /* hors git */ }

const DAYS = ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'], JN = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const f1 = (x) => (Math.round(x * 10) / 10).toString().replace('.', ',');
const minTxt = (s) => { const m = Math.round(s / 60); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`; };
const tps = (s) => s < 60 ? `${s} s` : s % 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s / 60} min`;
const L = {
  sexe: { f: 'Femme', h: 'Homme' }, cur: { reg: 'Court régulièrement', occ: 'De temps en temps', rep: 'Reprend', jamais: 'N’a jamais couru' },
  dur: { lt6: '< 6 mois', '6-24': '6–24 mois', '2-5': '2–5 ans', '5p': '5 ans et plus' }, since: { moins: 'moins', autant: 'autant', plus: 'plus' },
  h: { 0: '0–1 h', 1: '1–3 h', 3: '3–6 h', 6: '6–10 h', 10: '10 h et plus' },
  type: { course: 'Une course à date fixe', progres: 'Progresser sur une distance (sans date)', regulier: 'Courir régulièrement, sans date', reprise: 'Reprendre en douceur' },
  dist: { '1500': '1 500 m', '3000': '3 000 m', '5k': '5 km', '10k': '10 km', semi: 'Semi-marathon', mara: 'Marathon', trail: 'Trail', autre: 'Autre distance' },
  sante: { coeur: 'Problème cardiaque ou hypertension', poitrine: 'Douleur à la poitrine', malaise: 'Malaise < 12 mois', chronique: 'Maladie chronique', traitement: 'Traitement en cours', blessure: 'Blessure qui gêne la course', grossesse: 'Grossesse ou accouchement < 6 mois', encadre: 'Activité encadrée seulement' },
  refs: { '800': '800 m', '1500': '1 500 m', '3000': '3 000 m', '5k': '5 km', '10k': '10 km', semi: 'Semi', mara: 'Marathon' },
  ph: ['Base', 'Développement', 'Spécifique', 'Affûtage'], fam: { e: 'facile', l: 'longue', q: 'qualité', v: 'intensité', r: 'repos', race: 'course' }
};
const jours = (a) => (a || []).map((d) => JN[DAYS.indexOf(d)] || d).join(', ');

// allure d'un segment, avec les allures de la semaine (le moteur les fait glisser vers le chrono visé)
function allure(p, P) {
  if (!p) return '';
  if (p === 'E') return `${mmss(P.E[0])}–${mmss(P.E[1])}/km`;
  if (p === 'REC') return `${mmss(P.REC)}/km ou plus lent`;
  if (p === 'hill') return 'en côte, effort fort contrôlé';
  if (p === 'fart') return 'allègre, au ressenti';
  return P[p] ? `${mmss(P[p])}/km (${p})` : p;
}
function segTxt(g, P) {
  const rec = (r) => !r ? '' : ` · récup ${r.t ? tps(r.t) : r.d ? `${r.d} m` : ''} ${r.how || ''}`.replace(/\s+$/, '');
  switch (g.k) {
    case 'wu': return `Échauffement ${f1(g.km)} km à ${allure(g.p, P)}`;
    case 'cd': return `Retour au calme ${f1(g.km)} km à ${allure(g.p, P)}`;
    case 'run': return `${g.label ? g.label + ' — ' : ''}${f1(g.km)} km à ${allure(g.p, P)}${g.note ? ` (${g.note})` : ''}`;
    case 'drills': return 'Gammes (≈ 5 min)';
    case 'strides': return `${g.n} lignes droites`;
    case 'walk': return `${g.n} × (${tps(g.run)} course à ${allure('E', P)} + ${tps(g.walk)} marche)`;
    case 'rep': return `${g.n} × ${g.d ? `${g.d} m` : tps(g.t)} à ${allure(g.p, P)}${rec(g.rec)}`;
    default: return JSON.stringify(g);
  }
}
function seance(s, P, matin) {
  if (!s || s.f === 'r') return '<div class="r">Repos</div>';
  const head = `<b>${esc(s.t)}</b><span class="k">${s.f === 'race' ? `${f1(s.km)} km · objectif ${hms(s.sec)}` : `${f1(s.km)} km · ${minTxt(s.sec)}`}${s.spec && s.spec.piste ? ' · piste' : ''}${s.renfo ? ' · + renfo' : ''}${s.prio ? ` · course ${s.prio}` : ''}</span>`;
  const seq = s.f === 'race' ? '' : s.spec ? `<ul>${s.spec.seq.map((g) => `<li>${esc(segTxt(g, P))}</li>`).join('')}</ul>` : '';
  const z = s.spec && s.f !== 'race' ? `<span class="z">${esc(s.spec.zone || '')}${s.spec.hr ? ' · ' + esc(s.spec.hr) : ''}${s.spec.fuel ? ' · ravitaillement' : ''}</span>` : '';
  const alt = s.alt && s.alt.length ? `<span class="alt">Variantes proposées : ${s.alt.map((a) => esc(a.t)).join(' ; ')}</span>` : '';
  const m = matin ? `<div class="matin">+ matin : ${esc(matin.t)}, ${f1(matin.km)} km (${minTxt(matin.sec)}) à ${allure('REC', P)}</div>` : '';
  return `<div class="f-${s.f}">${head}${seq}${z}${alt}${m}</div>`;
}

// ——— entrées → plan ———
const rows = [], blocs = [], entrees = [], sorties = [];
for (const p of PROFILS) {
  const input = entree(p);
  // test d'effort : l'appli ne transmet qu'un test sans erreur de saisie (core/testeffort.ts, pourMoteur)
  input.test = input.test ? pourMoteur(nettoyer(input.test)) : null;
  // volume au pic : comme l'onboarding (étape « Ton volume au pic ») — choisi par le coureur, sinon la proposition de Tempo
  let PV = null;
  const needVol = (p.goal.type === 'course' || p.goal.type === 'progres') && p.cur !== 'jamais';
  if (needVol) {
    PV = proposeVolume(input);
    if (p.peakMoi) Object.assign(input.goal, { peak: p.peakMoi, peakSrc: 'moi' });
    else if (PV) Object.assign(input.goal, { peak: PV.conseil, peakSrc: 'tempo' });
  }
  const plan = buildPlan(input), gardes = check(plan, input);
  const { kit, ...brut } = plan; // kit = fonctions de construction des séances, pas des données
  entrees.push({ id: p.id, titre: p.titre, profil: p, entreeMoteur: input, propositionVolume: PV });
  sorties.push({ id: p.id, plan: brut, gardeFous: gardes });

  const W = plan.weeks, vols = W.map((w) => w.vol), pic = Math.max(...vols);
  const longest = Math.max(0, ...W.flatMap((w) => w.days.filter((s) => s.f !== 'race').map((s) => s.km)));
  const nbSeances = W.map((w) => w.days.filter((s) => s.f !== 'r').length + (w.doubles || []).length);
  const G = p.goal, P0 = W[0] ? W[0].paces : plan.paces, PN = W.length ? W[W.length - 1].paces : plan.paces;
  const objectif = G.type === 'course' ? `${G.dist === 'trail' ? `Trail ${G.km} km, ${G.dplus} m D+` : G.dist === 'autre' ? `${G.km} km` : L.dist[G.dist]} dans ${G.weeks} sem.` : `${L.type[G.type]}${G.dist ? ' · ' + L.dist[G.dist] : ''}`;
  const fait = plan.noRace ? 'non : plan sans course' : G.type === 'course' ? ({ realisable: 'oui', conditions: 'sous conditions', finir: 'pour finir', non: 'non réalisable', attente: 'attente médicale' })[plan.statut] || 'oui' : '—';
  rows.push({ id: p.id, titre: p.titre, sexe: L.sexe[p.sexe], age: p.age, objectif, cible: G.target ? hms(G.target) : '—', vdot: plan.vdot, vdotBut: plan.vdotBut, pred: plan.goalM ? hms(plan.pred) : '—',
    semaines: W.length, seances: `${Math.min(...nbSeances)}–${Math.max(...nbSeances)}`, depart: vols[0], pic, longue: longest, faisable: fait, notes: plan.notes.length + plan.warn.length, gardes: gardes.length, alertes: (plan.alertes || []).map((a) => `${a.niveau === 'rouge' ? '●' : '○'} ${a.t}`).join(' | ') });

  // ——— fiche ———
  const refs = Object.entries(p.refs || {}).map(([k, r]) => `${L.refs[k]} en ${hms(r.s)} (${r.month ? String(r.month).padStart(2, '0') + '/' : ''}${r.year})`).join(' ; ') || 'aucune';
  const santeOui = Object.entries(input.declared.sante).filter(([, v]) => v === 'oui').map(([k]) => L.sante[k]);
  const t = input.test;
  const testTxt = !t ? (p.test ? 'saisi mais rejeté par le contrôle de saisie' : 'aucun') : [t.hrMax && `FC max ${t.hrMax}`, t.hrRest && `FC repos ${t.hrRest}`, t.vt1 && `SV1 ${t.vt1} bpm`, t.vt2 && `SV2 ${t.vt2} bpm`, t.paceVt1 && `allure SV1 ${mmss(t.paceVt1)}/km`, t.paceVt2 && `allure SV2 ${mmss(t.paceVt2)}/km`, t.vma && `VMA ${t.vma} km/h`, t.date && `fait il y a ${Math.round((NOW - t.date) / 864e5)} jours`].filter(Boolean).join(' · ');
  const w = p.watch;
  const montre = !w ? 'non connectée' : [w.km4w != null && `volume 4 dernières semaines ${w.km4w} km/sem`, w.long30 != null && `plus longue sortie 30 j ${w.long30} km`, w.hrRest && `FC repos ${w.hrRest}`, w.hrMaxMeasured && `FC max vue ${w.hrMaxMeasured}`, w.hrMaxMontre && `FC max réglée ${w.hrMaxMontre}`,
    (w.perfs || []).length && `meilleurs temps mesurés : ${w.perfs.map((x) => `${lbl(x.m)} ${hms(x.s)} (il y a ${Math.round((NOW - x.t) / 864e5)} j)`).join(', ')}`,
    (w.runs || []).length && `${w.runs.length} séances sur ${Math.round((NOW - Math.min(...w.runs.map((r) => r.t))) / 6048e5)} semaines (détail dans entrees.json)`].filter(Boolean).join(' · ');
  const autres = (G.others || []).map((o) => `${o.name || lbl(o.m)} (${lbl(o.m)}, semaine ${o.w}, ${JN[o.d]}, priorité ${o.prio}${o.target ? `, objectif ${hms(o.target)}` : ''})`).join(' ; ');
  const ig = input.goal;
  const volPic = !needVol ? 'pas demandé (objectif sans volume au pic)' : p.peakMoi ? `choisi par le coureur : ${p.peakMoi} km/sem${PV ? ` (Tempo proposait ${PV.conseil}, fourchette ${PV.bas}–${PV.haut}, plafond sûr ${PV.secu})` : ''}` : PV ? `proposition de Tempo acceptée : ${PV.conseil} km/sem (fourchette ${PV.bas}–${PV.haut} ; niveau ${PV.niveau}, historique ${PV.histo}, plafond sûr ${PV.secu})` : 'pas de proposition (le moteur part du volume actuel)';
  const entreesHTML = [
    ['Profil', `${L.sexe[p.sexe]}, ${p.age} ans, ${p.poids} kg, ${p.taille} cm`],
    ['Course à pied', `${L.cur[p.cur]}${p.dur ? `, depuis ${L.dur[p.dur]}` : ''} · volume déclaré ${p.kmv == null ? 'non renseigné' : p.kmv + ' km/sem'}`],
    ['Références chrono', refs + (p.since ? ` · depuis, s’entraîne ${L.since[p.since]}` : '')],
    ['Autres sports', `${(p.sports || []).join(', ') || 'aucun'} · ${L.h[p.h] || '—'} par semaine · terrain : ${(p.terrain || []).join(', ') || '—'}`],
    ['Santé (8 questions)', santeOui.length ? 'OUI à : ' + santeOui.join(', ') : 'non à toutes'],
    ['FC / test d’effort', testTxt],
    ['Montre', montre],
    ['Objectif', `${objectif}${G.target ? ` · chrono visé ${hms(G.target)}` : ' · pas de chrono visé'}${Number.isInteger(G.raceDay) ? ` · course un ${JN[G.raceDay].toLowerCase()}` : ''}`],
    ['Disponibilités', `${ig.sessions} séances/sem · jours : ${jours(ig.days)} · sortie longue : ${ig.long === 'any' ? 'peu importe' : JN[DAYS.indexOf(ig.long)]} · ${ig.dur} min max en semaine (2 h le week-end) · piste : ${ig.piste === 'oui' ? 'oui, ' + jours(ig.pisteDays) : 'non'} · biquotidien : ${ig.bi === 'oui' ? `oui, ${ig.doubles} jour(s)` : 'non'}`],
    ['Autres courses', autres || 'aucune'],
    ['Volume au pic', volPic]
  ];
  const Pf = plan.profile, hr = plan.hr;
  const zones = hr ? (hr.z ? `Z2 dès ${hr.z[0]}, Z3 dès ${hr.z[1]}, Z4 dès ${hr.z[2]}, Z5 dès ${hr.z[3]} bpm` : `seuils ${hr.vt1} / ${hr.vt2} bpm (test d’effort)`) : 'aucune (FC max inconnue : consignes au ressenti)';
  const pacesTxt = (P) => `E ${mmss(P.E[0])}–${mmss(P.E[1])} · REC ≥ ${mmss(P.REC)} · M ${mmss(P.M)} · T ${mmss(P.T)} · K10 ${mmss(P.K10)} · K5 ${mmss(P.K5)} · I ${mmss(P.I)} · K3 ${mmss(P.K3)} · R ${mmss(P.R)}`;
  const deduit = [
    ['Niveau (VDOT)', `${niveauTexte(plan.vdot, vdotEstime(plan.src.vdot))} — ${esc(plan.src.vdot || '')}${plan.vdotBut > plan.vdot ? ` · VDOT visé par le chrono : ${f1(plan.vdotBut)}` : ''}`],
    ['Temps prédit', plan.goalM ? `${hms(plan.pred)} sur ${lbl(plan.goalM)} (au niveau actuel)` : '—'],
    ['FC max / repos', `${Pf.hrMax ? Pf.hrMax + ' bpm (' + (plan.src.hrMax || '') + ')' : 'inconnue'} · repos ${Pf.hrRest ? Pf.hrRest + ' bpm (' + plan.src.hrRest + ')' : 'inconnue'}`],
    ['Zones cardiaques', zones],
    ['Allures semaine 1 (s/km)', pacesTxt(P0)],
    ['Allures dernière semaine', pacesTxt(PN)],
    ['Volume', `départ ${f1(plan.kmNow)} km/sem (${esc(plan.src.kmWeek || 'défaut')}) · pic visé ${plan.peak} · plafond du temps disponible ${plan.timeCap} · réalisé : ${vols[0]} → ${pic} km/sem`],
    ['Plus longue sortie', `référence ${Pf.long30 ?? '—'} km (${esc(plan.src.long30 || '—')}) · la plus longue du plan : ${longest} km${G.type === 'course' ? ` · seuil de faisabilité ${f1(plan.need)} km, atteint ${plan.reached} km` : ''}`],
    ['Structure', `${plan.phases.map((x) => `${x.n} ${x.b - x.a + 1} sem.`).join(' → ')} · ${plan.n} jours de course · qualité : ${jours(plan.qDays) || 'aucune'} · sortie longue : ${JN[DAYS.indexOf(plan.longDay)]}${plan.beginner ? ' · parcours débutant (course-marche)' : ''}${plan.stop ? ' · santé : sans intensité' : ''}`]
  ];
  const msgs = [...plan.warn.map((x) => `<li class="warn">Données : ${esc(x)}</li>`), ...plan.notes.map((x) => `<li>[${esc(x.k)}] ${esc(x.t)}</li>`)].join('');
  const gf = gardes.length ? `<ul class="gf">${gardes.map((x) => `<li>Semaine ${x.w} · ${esc(x.rule)} : ${esc(x.msg)}</li>`).join('')}</ul>` : '<p class="ok">Aucun garde-fou du moteur déclenché (fonction check).</p>';
  const semaines = W.map((wk) => {
    const P = wk.paces || plan.paces, dbl = new Map((wk.doubles || []).map(([i, s]) => [i, s]));
    return `<tr><th class="wk">S${wk.w}<br><span>${L.ph[wk.ph]}${wk.light ? `<br>allégée${wk.allegee ? ' (' + ({ volume: 'volume', intensite: 'intensité', course: 'course' })[wk.allegee] + ')' : ''}` : ''}${wk.race ? '<br>course' : ''}</span><br><b>${wk.vol} km</b>${wk.charge ? `<br><span>${chargeTxt(wk, plan)}</span>` : ''}<br><span>VDOT allures ${f1(wk.vdot ?? plan.vdot)}</span></th>${wk.days.map((s, i) => `<td>${seance(s, P, dbl.get(i))}</td>`).join('')}</tr>`;
  }).join('');
  // renfo (cahier du coach, lot 4) : contenu réel, au niveau et avec les options que l'appli utilise
  const R = plan.renfo, picW = W.reduce((a, wk) => wk.vol > a.vol && wk.ph < 3 ? wk : a, W[0]);
  const renfoDe = (wk) => {
    if (!R) return 'aucun';
    const ph = ['développement', 'développement', 'spécifique', 'affûtage'][wk.ph] || 'développement', key = sessionKeyFor(ph, 0, null);
    if (!key) return 'aucun cette semaine';
    const o = { sauts: R.sautsDes != null && wk.w >= R.sautsDes, spec: R.spec }, ss = buildSession(key, 1, wk.w >= R.niveau2Des ? 2 : 1, [], o);
    return `<b>${esc(ss.title)}</b> (${ss.minutes} min, niveau ${wk.w >= R.niveau2Des ? 2 : 1}${o.sauts ? '' : ', sans sauts'}) : ${ss.items.map((it) => `${esc(it.ex.name)} ${esc(it.dose)}`).join(' · ')}`;
  };
  const mob = ['avant', 'pieds'].map((k) => { const m = buildMobilite(k); return `<b>${esc(m.title)}</b> (${m.minutes} min) : ${m.items.map((it) => esc(it.ex.name)).join(', ')}`; }).join('<br>');
  const renfoHTML = `<table class="kv"><tr><th>Semaine 1</th><td>${renfoDe(W[0])}</td></tr><tr><th>Semaine ${picW.w}</th><td>${renfoDe(picW)}</td></tr><tr><th>Mobilité</th><td>${mob}</td></tr></table>`;
  blocs.push(`<section class="fiche" id="${p.id}">
<h2>${p.id} · ${esc(p.titre)}</h2>
<div class="cols"><div><h3>Entrées données au moteur</h3><table class="kv">${entreesHTML.map(([k, v]) => `<tr><th>${k}</th><td>${esc(v)}</td></tr>`).join('')}</table></div>
<div><h3>Ce que le moteur en déduit</h3><table class="kv">${deduit.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('')}</table></div></div>
<h3>Messages affichés à la personne</h3>${msgs ? `<ul class="msgs">${msgs}</ul>` : '<p>Aucun.</p>'}
<h3>Garde-fous</h3>${gf}
<h3>Renfo et mobilité (semaine 1 et semaine du pic)</h3>${renfoHTML}
<h3>Plan semaine par semaine</h3>
<table class="plan"><thead><tr><th></th>${JN.map((d) => `<th>${d}</th>`).join('')}</tr></thead><tbody>${semaines}</tbody></table>
</section>`);
}

// ——— document ———
const recap = `<table class="recap"><thead><tr><th>Profil</th><th>Sexe, âge</th><th>Objectif</th><th>Chrono visé</th><th>VDOT</th><th>VDOT visé</th><th>Temps prédit</th><th>Sem.</th><th>Séances/sem</th><th>Vol. départ → pic</th><th>Plus longue</th><th>Course faisable</th><th>Messages</th><th>Garde-fous</th></tr></thead><tbody>${rows.map((r) => `<tr><td><a href="#${r.id}">${r.id}</a> ${esc(r.titre)}</td><td>${r.sexe}, ${r.age}</td><td>${esc(r.objectif)}</td><td>${r.cible}</td><td>${f1(r.vdot)}</td><td>${f1(r.vdotBut)}</td><td>${r.pred}</td><td>${r.semaines}</td><td>${r.seances}</td><td>${r.depart} → ${r.pic}</td><td>${r.longue} km</td><td>${esc(r.faisable)}</td><td>${r.notes}</td><td>${r.gardes}</td></tr>`).join('')}</tbody></table>`;
const intro = `<section class="intro">
<h1>Tempo — ${NB} plans d’entraînement générés par le moteur, pour revue par un coach</h1>
<p><b>Ce document est produit par un script, sans aucune retouche à la main.</b> Les ${NB} coureurs sont fictifs. Pour chacun, on donne au moteur de plan de l’application (<code>app/src/core/engine.ts</code>, version <code>${commit}</code>) exactement ce que l’onboarding de l’appli lui transmet, puis on affiche ce qu’il renvoie. Date de référence : 8 décembre 2026 (semaine 1 = semaine du 7 décembre). Pour reproduire : <code>node scripts/revue-coach/gen.mjs</code>.</p>
<p>Comme dans l’appli : le volume au pic est la proposition de Tempo (étape « Ton volume au pic »), sauf quand le coureur a choisi son chiffre ; un test d’effort n’est transmis que s’il passe le contrôle de saisie. Les fichiers <code>entrees.json</code> et <code>plans.json</code> contiennent toutes les entrées et sorties brutes.</p>
<h3>Lire les plans</h3>
<ul>
<li><b>VDOT</b> : niveau selon Daniels &amp; Gilbert, tiré du meilleur chrono (ajusté pour l’ancienneté et les pauses). <b>VDOT visé</b> : niveau équivalent au chrono visé. Quand il est plus haut, les allures de qualité glissent semaine après semaine du niveau actuel vers le chrono visé, atteint au début du bloc spécifique (choix du produit).</li>
<li><b>Allures</b> (min:s par km) : E = endurance (65–75 % de la vitesse au seuil ; la sortie longue se court vers la borne rapide), REC = récupération, M = marathon, T = seuil (≈ 1 h de course), K10 / K5 / K3 = allure de course 10 km / 5 km / 3 km, I = VO2max (intervalles), R = allure du mile (vitesse).</li>
<li><b>Zones cardiaques</b> : Karvonen à 60/70/80/90 % de la FC de réserve si la FC de repos est connue, sinon 72/82/87/92 % de la FC max ; un test d’effort avec seuils passe avant. FC max : saisie, sinon vue dans les sorties, sinon réglage de montre, sinon Tanaka (hommes) ou Gulati (femmes).</li>
<li><b>Phases</b> : base, développement, spécifique, affûtage ; une semaine légère toutes les 4 semaines (toutes les 3 dès 50 ans, avec une blessure ou 6 h et plus d’autres sports), plus légère en volume ou en intensité selon les semaines d’avant ; hausse de 10 % par semaine au plus (5 % sous 6 mois de pratique, dès 50 ans, avec une blessure ou beaucoup d’autres sports). Charge = charge interne estimée de la semaine (minutes × effort perçu, Foster 2001), autres sports compris. Renfo = renforcement prévu ce jour-là, détaillé sous « Renfo et mobilité ».</li>
<li><b>Variantes proposées</b> : autres formes de la même séance que l’appli propose via « Changer de séance ».</li>
<li><b>Garde-fous</b> : contrôles automatiques du moteur (hausse de volume, sortie longue, jours, durée…). « Messages » = avertissements et notes que l’appli affiche à la personne.</li>
</ul>
<h3>Récapitulatif</h3>${recap}</section>`;
const css = `body{font:11px/1.35 -apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#111;margin:16px}h1{font-size:20px}h2{font-size:16px;border-bottom:2px solid #111;padding-bottom:4px;margin-top:0}h3{font-size:12px;margin:10px 0 4px;text-transform:uppercase;letter-spacing:.04em}
code{font-size:10px;background:#f2f0ea;padding:0 3px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ccc;padding:3px 4px;vertical-align:top;text-align:left}
.recap{font-size:9.5px}.recap td:nth-child(n+4){white-space:nowrap}.fiche{page-break-before:always}.intro+.fiche{page-break-before:auto}.cols{display:grid;grid-template-columns:1fr 1fr;gap:12px}.kv th{width:28%;background:#f6f5f1;font-weight:600}
.msgs li{margin:2px 0}.msgs .warn{color:#a33}.gf li{color:#a33}.ok{color:#276}
.plan{table-layout:fixed;font-size:8.6px}.plan th.wk{width:62px;background:#f6f5f1;font-size:9px}.plan th.wk span{font-weight:400;color:#555}.plan thead th{background:#111;color:#fff;font-size:9px}
.plan td{padding:2px 3px}.plan tr{page-break-inside:avoid}.plan td b{display:block}.plan .k{display:block;color:#444}.plan ul{margin:1px 0 1px 10px;padding:0}.plan .z,.plan .alt{display:block;color:#666;font-size:8px}.plan .alt{font-style:italic}
.plan .r{color:#aaa}.f-q,.f-v{border-left:3px solid #D23A14;padding-left:3px}.f-l{border-left:3px solid #111;padding-left:3px}.f-race{background:#fde9e2;padding:2px}.matin{color:#555;border-top:1px dotted #bbb;margin-top:2px}
@media print{body{margin:0}a{color:#111;text-decoration:none}}@page{size:A4 landscape;margin:9mm}`;
const page = (titre, corps) => `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${titre}</title><style>${css}</style></head><body>${corps}</body></html>`;
if (!PAR) writeFileSync(`${OUT}/plans.html`, page(`Tempo — ${NB} plans pour revue coach`, intro + blocs.join('\n')));
else {
  // récapitulatif seul, puis les fiches par paquets (un PDF de 1 000 pages ne s'ouvre pas bien) ; liens du récap vers le bon fichier
  const part = (i) => Math.floor(i / PAR) + 1;
  let introP = intro; rows.forEach((r, i) => { introP = introP.replace(`<a href="#${r.id}">`, `<a href="plans-${part(i)}.html#${r.id}">`); });
  writeFileSync(`${OUT}/recap.html`, page(`Tempo — ${NB} plans · récapitulatif`, introP));
  for (let k = 0; k * PAR < NB; k++) {
    const a = rows[k * PAR].id, b = rows[Math.min(NB, (k + 1) * PAR) - 1].id;
    writeFileSync(`${OUT}/plans-${k + 1}.html`, page(`Tempo — plans ${a} à ${b}`, `<section class="intro"><h1>Tempo — plans ${a} à ${b} (sur ${NB})</h1><p>Générés par le moteur (version <code>${commit}</code>), sans retouche. Le mode de lecture et le récapitulatif sont dans <code>recap.pdf</code>.</p></section>` + blocs.slice(k * PAR, (k + 1) * PAR).join('\n')));
  }
}
const csvH = ['profil', 'titre', 'sexe', 'age', 'objectif', 'chrono_vise', 'vdot', 'vdot_vise', 'temps_predit', 'semaines', 'seances_sem', 'vol_depart', 'vol_pic', 'plus_longue_km', 'course_faisable', 'messages', 'garde_fous', 'alertes'];
const q = (x) => `"${String(x).replace(/"/g, '""')}"`;
writeFileSync(`${OUT}/recap.csv`, '﻿' + [csvH.join(';'), ...rows.map((r) => [r.id, r.titre, r.sexe, r.age, r.objectif, r.cible, f1(r.vdot), f1(r.vdotBut), r.pred, r.semaines, r.seances, r.depart, r.pic, r.longue, r.faisable, r.notes, r.gardes, r.alertes].map(q).join(';'))].join('\n'));
writeFileSync(`${OUT}/entrees.json`, JSON.stringify({ moteur: commit, date: new Date(NOW).toISOString(), profils: entrees }, null, 1));
writeFileSync(`${OUT}/plans.json`, JSON.stringify({ moteur: commit, date: new Date(NOW).toISOString(), plans: sorties }));
console.log(`${PROFILS.length} plans → ${OUT} (moteur ${commit})`);
console.table(rows.map((r) => ({ id: r.id, obj: r.objectif, vdot: r.vdot, but: r.vdotBut, sem: r.semaines, vol: `${r.depart}→${r.pic}`, long: r.longue, fais: r.faisable, gf: r.gardes })));
