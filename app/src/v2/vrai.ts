// Tempo V2 : ce que les écrans affichent, calculé sur les vraies données de la personne.
// Remplace les « données d'exemple » du prototype (v2.js, jour.js, progres-data.js). Une donnée absente donne
// un écran vide ou un « — », jamais un chiffre inventé. Calculs : core/analyse, core/accueil, core/dispo, core/qualite.
import { nomAuto } from '../core/noms';
import { refsDeclarees } from '../core/references.ts';
import { lire as lireTest, pourMoteur as testPourMoteur, zones as zonesTest } from '../core/testeffort';
import { recupComplete, quand } from '../core/recup';
import { analyse } from '../core/analyse';
import { casesAccueil, entreesAccueil, EXPLICATIONS } from '../core/accueil';
import { nolioVersPlan } from './nolio.ts';
import { dispo, VERDICT_TXT, sortieDuJour, texteApres, plafonner } from '../core/dispo';
import { evaluerSante } from '../core/sante.ts';
import { etatReprise } from '../core/reprise.ts';
import { sansDoublon } from '../core/manuel.ts';
import { readinessFrom } from '../core/adapt';
import { qualite, qualiteAutre, pourquoi } from '../core/qualite';
import { seuils as seuilsSV, repartition, total as totalSV, lecture as lectureSV } from '../core/polarise';
import { DAY } from '../core/util';
import { vdotSeances, releverPlan } from '../core/vdotseances';
import { coachQuotidien } from '../core/coach-moteur.ts';
import { normaliserSante } from '../core/coach-donnees.ts';
import { signalSommeil, recuperation } from '../core/coach-recup.ts';
import { seanceDuJour, appliquerJour, adaptationDuJour } from '../core/seancedujour.ts';
import { semaineDe } from '../core/coach-moteur.ts';
import { jourDuPlan } from '../core/coach-realise.ts';

const fr1 = (v: number) => (Math.round(v * 10) / 10).toFixed(1).replace('.', ',');
const fr0 = (v: number) => String(Math.round(v));
const JOURS_C = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
const FAMC: Record<string, string> = { e: 'facile', q: 'seuil', v: 'vo2', l: 'longue', r: 'repos', race: 'course' };

export interface Profil { O: any; EP: any | null; at: number }
export function lireProfil(): Profil | null {
  try { const j = JSON.parse(localStorage.getItem('tempo-profil') || 'null'); return j && j.v === 2 ? j : null; } catch { return null; }
}

/** FC max saisie par la personne (Progrès › zones), ou null. */
export function fcMaxSaisie(): number | null {
  try { const v = +(localStorage.getItem('tempo-fcmax') || ''); return v >= 120 && v <= 230 ? Math.round(v) : null; } catch { return null; }
}

/** Profil au format de core/analyse, depuis les réponses de l'onboarding et la montre. */
export function profilAnalyse(O: any, montre: any, EP?: any): any {
  const y = +O.aaaa, m = +O.mm, d = +O.jj;
  const age = y > 1900 ? Math.floor((Date.now() - Date.UTC(y, (m || 1) - 1, d || 1)) / (365.25 * DAY)) : montre.naissance ? Math.floor((Date.now() - Date.parse(montre.naissance)) / (365.25 * DAY)) : 35;
  const num = (v: unknown) => { const x = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(x) ? x : null; };
  // test d'effort saisi à la main (Progrès › Allures) : ses valeurs passent avant celles de la montre
  const T = testPourMoteur(lireTest((k) => { try { return localStorage.getItem(k); } catch { return null; } }));
  const Z = T ? zonesTest(T) : null;
  return { months: 24, age, sex: O.sexe === 'f' ? 'F' : 'M', weight: num(O.poids) || montre.poids || 70, height: num(O.taille) || montre.taille || 175,
    hrMax: T?.hrMax || fcMaxSaisie(), hrMaxMontre: montre.hrMaxMontre || null, hrRest: T?.hrRest || montre.hrRest || null, name: O.prenom || '',
    ...(Z ? { zoneBpm: Z.bornes } : {}),
    // références chrono de l'onboarding : elles priment sur les meilleurs segments des séances (core/references.ts)
    refs: refsDeclarees(O.refs, new Date().getFullYear()),
    // niveau du plan (hors plan Nolio) : Forme et Projections partent du même VDOT que Plan et Allures
    ...(EP && !EP.nolio && EP.vdot > 0 ? { niveau: { vdot: EP.vdot, src: EP.src?.vdot || '', at: EP.cree || null } } : {}) };
}

/** VFC et FC de repos : tendance 7 jours contre les semaines d'avant (Vesterinen 2016, Plews 2013). */
function vfc(wellness: any[], today: number): any {
  const W = (wellness || []).filter((x) => x && x.date); if (!W.length) return null;
  const by = new Map(W.map((x) => [x.date, x])); const days: any[] = [];
  for (let t = today - 59 * DAY; t <= today; t += DAY) { const k = new Date(t).toISOString().slice(0, 10); days.push({ t, ...(by.get(k) || {}) }); }
  const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
  const sd = (a: number[]) => { const m = mean(a); return Math.sqrt(mean(a.map((v) => (v - m) ** 2))); };
  const out: any = {};
  const hv = days.filter((x) => x.hrv > 0);
  if (hv.length >= 14) {
    const l7 = hv.filter((x) => x.t > today - 7 * DAY).map((x) => Math.log(x.hrv)), b = hv.filter((x) => x.t <= today - 7 * DAY).map((x) => Math.log(x.hrv));
    if (l7.length >= 3 && b.length >= 10) { const m = mean(b), s = sd(b), c = mean(l7); out.hrv = { state: c < m - 0.5 * s ? 'low' : c > m + 0.5 * s ? 'high' : 'ok' }; }
  }
  const rh = days.filter((x) => x.restingHr > 0);
  if (rh.length >= 10) { const l7 = rh.filter((x) => x.t > today - 7 * DAY).map((x) => x.restingHr), b = rh.filter((x) => x.t <= today - 7 * DAY).map((x) => x.restingHr); if (l7.length >= 3 && b.length >= 7) out.rhr = { now: mean(l7), base: mean(b), last: rh[rh.length - 1].restingHr }; }
  return out;
}

/** Séance prévue un jour donné (séance de qualité seulement) : sert d'indice pour reconnaître le type d'une sortie. */
export function prevuDe(EP: any, t: number): { k: string; title: string; det?: string } | null {
  if (!EP || !EP.weeks || !EP.debut || !t) return null;
  const d = new Date(t), j0 = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const idx = Math.floor(Math.round((j0 - EP.debut) / DAY) / 7), i = (d.getDay() + 6) % 7;
  const x = EP.weeks[idx]?.days?.[i]; if (!x || x.cancel) return null;
  return x.f === 'q' || x.f === 'v' ? { k: 'Q', title: String(x.t || ''), det: String(x.d || '') } : null;
}

/** Semaine et séance du jour dans le plan enregistré. */
export function dansLePlan(EP: any, now = Date.now()) {
  if (!EP || !EP.weeks || !EP.weeks.length) return null;
  const d = new Date(now), dow = (d.getDay() + 6) % 7, lundi = new Date(d.getFullYear(), d.getMonth(), d.getDate() - dow).getTime();
  const debut = EP.debut || lundi; const n = EP.weeks.length;
  const idx = Math.floor((lundi - debut) / (7 * DAY) + 0.5);
  if (idx < 0 || idx >= n) return { fini: idx >= n, avant: idx < 0, semaine: Math.max(1, Math.min(n, idx + 1)), total: n, jour: dow, wk: null };
  const wk = EP.weeks[idx];
  return { fini: false, avant: false, semaine: idx + 1, total: n, jour: dow, wk, phase: (EP.phases || []).find((p: any) => idx + 1 >= p.a && idx + 1 <= p.b)?.n || '' };
}

/** Sorties mesurées et notées à la main, pour savoir ce qui a été fait. Sans distance : estimée à l'allure facile du plan. */
function avecManuel(runs: any[], manuel: any[], EP: any): any[] {
  if (!manuel.length) return runs;
  const E = EP?.paces?.E ? (EP.paces.E[0] + EP.paces.E[1]) / 2 : 400;
  return [...runs, ...manuel.map((m) => ({ id: m.id, date: m.date, km: m.km || Math.round((m.min * 60 / E) * 10) / 10, mov: m.min * 60, src: 'manuel' }))].sort((a, b) => a.date - b.date);
}

/** Tout ce qu'Aujourd'hui lit dans le plan : la semaine, la séance du jour, son adaptation, et la disponibilité quand une douleur,
 *  un avis médical ou un arrêt la contredit. Rappelé après chaque changement dans Plan (donnees.ts › majPlan). */
export function duPlan(V: any, DATA: any, EPu: any, nolio: boolean): void {
  const today = new Date(new Date().toDateString()).getTime(), runs = DATA?.runs || [], manuel: any[] = V.manuel || [];
  V.adaptJour = EPu && !nolio && V.profil?.EP ? adaptationDuJour(EPu, Date.now()) : null;
  V.plan = V.profil ? dansLePlan(EPu) : null;
  const j = V.plan?.wk?.days?.[V.plan.jour] || null;
  // la phrase de la disponibilité dit ce qui arrive à la séance du jour (gardée malgré la fatigue du bloc, raccourcie, reportée)
  if (V.dispo) {
    V.dispoBase = V.dispoBase || { ...V.dispo };
    V.dispo = { ...V.dispoBase, kv: [...V.dispoBase.kv] };
    if (!V.dispo.apres) {
      const ph = V.adaptJour?.phrase || (V.jourDecision?.titre === 'Séance gardée' ? V.jourDecision.phrase : ''); if (ph) V.dispo.phrase = ph;
      const cochees: number[] = []; // séances cochées « faite » dans Plan : des jours de course, eux aussi
      if (EPu?.debut && !nolio) for (const s of EPu.weeks) s.days.forEach((d: any, i: number) => { if (d.manual && d.f !== 'r') { const t = jourDuPlan(EPu.debut, s.w, i); if (t <= today) cochees.push(t + DAY / 2); } });
      const dates = [...runs.map((r: any) => r.date), ...manuel.map((m) => m.date), ...cochees];
      const R = etatReprise(dates, Date.now()), dern = dates.length ? Math.max(...dates.filter((t) => t < today + DAY)) : 0;
      const n = dern ? Math.round((today - new Date(new Date(dern).toDateString()).getTime()) / DAY) : 0;
      const C = plafonner(V.dispo.score, { medical: !!V.sante?.bloque, raison: j?.adapted ? String(j.adapted) : null, sansCourse: j?.f === 'r', reprise: { ...R, enCours: n >= 14 } });
      if (C) Object.assign(V.dispo, C, C.verdict === 'repos' ? { recup: null } : {});
      if (n >= 7) V.dispo.kv.push(['Dernière course', `il y a ${n} jours`]);
    }
  }
  // la semaine du plan : prévu, fait (une sortie ce jour-là, ou une séance cochée « faite »), à venir
  V.semaine = null; V.semaineKm = null;
  if (V.plan && V.plan.wk) {
    const d0 = new Date(), lundi = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() - V.plan.jour);
    const L = ({ en: ['M', 'T', 'W', 'T', 'F', 'S', 'S'], pt: ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'] } as Record<string, string[]>)[(window as any).TempoLangue?.lang] || ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
    const K = { fait: 0, prevu: 0, nFait: 0, nPrevu: 0 };
    V.semaine = V.plan.wk.days.map((x: any, i: number) => {
      const t0 = new Date(lundi.getFullYear(), lundi.getMonth(), lundi.getDate() + i).getTime();
      const dedans = (r: any) => r.date >= t0 && r.date < t0 + DAY;
      const S = [...runs.filter(dedans), ...manuel.filter(dedans)], coche = !!x.manual && !x.skipped && x.f !== 'r' && !x.cancel;
      const vu = S.length > 0 || coche;
      const fait = S.length ? S.reduce((a: number, r: any) => a + (r.km || 0), 0) : coche ? x.km || 0 : 0;
      // prévu : le même total que « km » dans Plan (la course n'y compte pas) ; fait : toutes les sorties de la semaine
      K.fait += fait; if (x.f !== 'race' || x.charge) K.prevu += x.cancel ? 0 : x.km || 0;
      if (vu) K.nFait++; if (x.km > 0 && !x.cancel) K.nPrevu++;
      const cree = EPu?.cree ? new Date(new Date(EPu.cree).toDateString()).getTime() : 0;
      const st = vu ? 'done' : x.f === 'r' || x.cancel ? 'rest' : x.skipped ? 'missed' : i === V.plan.jour ? 'today' : i < V.plan.jour ? (t0 < cree ? 'avant' : 'missed') : 'plan';
      return [L[i], st === 'avant' || st === 'rest' ? 0 : Math.round(fait || x.km || 0), FAMC[x.f] || 'facile', st];
    });
    V.semaineKm = K;
  }
}

export function construire(DATA: any, montre: any): any {
  const P = lireProfil(); const V: any = { profil: P, prenom: P?.O?.prenom?.trim() || '', A: null };
  const today = new Date(new Date().toDateString()).getTime();
  // Nolio connecté avec des séances prévues : le plan affiché est celui du coach (app/src/v2/nolio.ts)
  let EPn: any = null; try { const j = JSON.parse(localStorage.getItem('coach-nolio-plan') || 'null'); EPn = j && JSON.parse(localStorage.getItem('coach-nolio-on') || 'false') ? nolioVersPlan(j.rows) : null; } catch { EPn = null; }
  V.planNolio = !!EPn;
  const EPu = EPn || P?.EP || null;
  // VDOT des séances (core/vdotseances.ts) : les séances de qualité des 4 dernières semaines contre les allures prévues ;
  // 3 séances nettement plus rapides relèvent le plan d'un point (au plus une fois toutes les 3 semaines), enregistré tout de suite
  if (P?.EP && !EPn && !P.EP.nolio && P.EP.weeks && P.EP.debut) {
    try {
      let F = vdotSeances(DATA?.runs || [], P.EP);
      if (F.relever && F.ecart != null) {
        releverPlan(P.EP, 1, Date.now(), { n: F.n, ecart: F.ecart }); V.releve = P.EP.releves[P.EP.releves.length - 1];
        try { const j = JSON.parse(localStorage.getItem('tempo-profil') || 'null'); if (j && j.v === 2) { j.EP = P.EP; localStorage.setItem('tempo-profil', JSON.stringify(j)); } } catch { /* stockage plein : le relevé sera refait */ }
        F = vdotSeances(DATA?.runs || [], P.EP);
      }
      V.formeSeances = F;
    } catch (e) { console.error('vdotSeances', e); }
  }
  const runs = DATA?.runs || [];
  // sorties notées à la main (core/manuel.ts) : comptées dans la semaine et le plan, jamais dans le niveau ni la fraîcheur
  V.manuel = sansDoublon(DATA?.manuel, runs);
  // avis médical attendu (core/sante.ts) : visible sur Aujourd'hui, avec ou sans plan
  V.sante = evaluerSante(P?.O?.sante, P?.O?.santeAccord);
  // niveau, allures et analyse : calculés avant le moteur adaptatif, qui s'en sert pour reconnaître le type d'une séance
  if (P && runs.length) {
    try { V.A = analyse(DATA, profilAnalyse(P.O, montre, P.EP)); /* même niveau que Progrès et le plan */ V.A.today = today; } catch (e) { console.error('analyse', e); V.A = null; }
  }
  // moteur adaptatif (core/coach-moteur.ts) : bilan de la semaine passée le lundi, récupération chaque jour ; adapte la
  // semaine en cours sans refaire le plan, enregistre tout de suite (EP.log, EP.coach.journal)
  let statique = false; try { statique = localStorage.getItem('coach-mode') === 'statique'; } catch { /* */ }
  if (P?.EP && !EPn && !P.EP.nolio && P.EP.weeks && P.EP.debut && !statique) {
    try {
      const A0 = V.A;
      const typeDeduit = A0 ? (s: any) => { const t = qualite(s.brut, { paces: A0.paces, vdot: A0.vdot, hrMax: A0.hrMax, zoneBpm: A0.zoneBpm, efNow: A0.efNow } as any).type;
        return t === 'fractionne' || t === 'seuil' ? 'qualite' : t === 'longue' ? 'longue' : t === 'course' ? 'course' : 'facile'; } : undefined;
      const res = coachQuotidien(P.EP, { runs: avecManuel(runs, V.manuel, P.EP), wellness: DATA?.wellness || [], syncAt: DATA?.syncAt ?? null, montre: !!DATA?.montre }, Date.now(), { typeDeduit: typeDeduit as any });
      if (res.modifie) { try { const j = JSON.parse(localStorage.getItem('tempo-profil') || 'null'); if (j && j.v === 2) { j.EP = P.EP; localStorage.setItem('tempo-profil', JSON.stringify(j)); } } catch { /* stockage plein : refait à la prochaine ouverture */ } }
      V.coach = res.decision ? { niveau: res.decision.niveau, explication: res.decision.explication, confiance: res.decision.confiance } : null;
    } catch (e) { console.error('coach', e); }
  }
  V.faite = sortieDuJour([...runs, ...V.manuel.map((m: any) => ({ date: m.date, km: m.km || 0, mov: m.min * 60 }))], today); // sortie déjà faite aujourd'hui : la séance du jour et la disponibilité en tiennent compte
  // disponibilité du jour (core/dispo.ts) : calculée avant la séance du jour, qu'elle peut alléger ou reporter
  if (V.A) {
    const A = V.A;
    const H = vfc(DATA.wellness || [], today);
    const R = readinessFrom(A.pmc, H);
    const E = entreesAccueil({ vdot: A.vdot, tsb: A.tsb, ctl: A.ctl, ctlPeak: A.ctlPeak, hrRest: A.hrRest, lv: A.lv, lab: A.lab, pmc: A.pmc }, R);
    // après la sortie du jour : fraîcheur après la séance (charge du jour comprise), plus « prêt à courir »
    const apres = !!V.faite && E.dispo.tsb != null && A.pmc?.length ? A.pmc[A.pmc.length - 1].tsb : null;
    if (apres != null) E.dispo.tsb = apres;
    // sommeil et stress comparés à ton habitude (version 3 : la disponibilité décide de la séance, jamais du VDOT)
    let somm: any = null, stre: any = null;
    try { const SJ = normaliserSante(DATA.wellness || []); const ss = signalSommeil(SJ, Date.now()); somm = ss.etat === 'inconnu' ? null : ss.etat;
      const st = recuperation(SJ, Date.now()).signaux.find((x) => x.id === 'stress'); stre = !st || st.etat === 'inconnu' ? null : st.etat === 'persistant' ? 'persistant' : 'normal'; } catch { somm = null; stre = null; }
    const D = dispo({ ...E.dispo, sommeil: somm, stress: stre });
    // récupération complète : projection de la fraîcheur sans nouvel entraînement (core/recup.ts)
    const rc = A.pmc?.length ? recupComplete({ ctl: A.ctl, atl: A.atl, depuis: Date.now() }) : null;
    const recup = !rc ? null : rc.deja ? 'Récupération complète : c’est fait.' : rc.t ? `Récupération complète ${quand(rc.t, Date.now())}.` : 'Récupération complète : dans plus de 7 jours.';
    const TX = apres != null ? texteApres(D.verdict) : VERDICT_TXT[D.verdict];
    V.dispo = D.score == null ? null : { score: Math.round(D.score), verdict: D.verdict, apres: apres != null, titre: TX.titre, phrase: TX.phrase, recup,
      kv: [[apres != null ? 'Fraîcheur après la séance' : 'Fraîcheur', E.dispo.tsb != null ? (E.dispo.tsb > 0 ? '+' : '') + fr0(E.dispo.tsb) : '—'], ['Hausse de charge', E.dispo.acwr != null ? E.dispo.acwr.toFixed(2).replace('.', ',') : '—'],
        ['VFC de la nuit', H?.hrv ? { low: 'basse', ok: 'normale', high: 'haute' }[H.hrv.state as 'low' | 'ok' | 'high'] : 'non mesurée'], ['Cœur au repos', H?.rhr ? Math.round(H.rhr.last) + ' bpm' : '—'],
        ['Sommeil', somm == null ? 'non mesuré' : somm === 'persistant' ? 'nuits courtes' : 'habituel'], ['Stress', stre == null ? 'non mesuré' : stre === 'persistant' ? 'plus haut que d’habitude' : 'habituel']] };
    V.E = E;
    // séance du jour selon la disponibilité (core/seancedujour.ts) : garder, alléger ou reporter ; jamais le VDOT ni les allures
    if (P?.EP && !EPn && !P.EP.nolio && P.EP.weeks && P.EP.debut && !statique && D.score != null) {
      try {
        const pos = semaineDe(P.EP, Date.now());
        const wk = pos && P.EP.weeks.find((s: any) => s.w === pos.w);
        if (pos && wk) {
          const course = (() => { for (const s of P.EP.weeks) for (let i = 0; i < 7; i++) if (s.days[i]?.f === 'race' && !s.days[i].charge) { const t = jourDuPlan(P.EP.debut, s.w, i); if (t >= today) return Math.round((t - today) / DAY); } return null; })();
          const dj = seanceDuJour({ semaine: wk, jour: pos.jour, dispo: D, entrees: { ...E.dispo, sommeil: somm, stress: stre }, paces: wk.paces?.E ? wk.paces : undefined, avantCourse: course, faite: !!V.faite, debutant: !!P.EP.beginner });
          V.jourDecision = dj;
          if (appliquerJour(P.EP, pos.w, dj, Date.now())) { try { const j = JSON.parse(localStorage.getItem('tempo-profil') || 'null'); if (j && j.v === 2) { j.EP = P.EP; localStorage.setItem('tempo-profil', JSON.stringify(j)); } } catch { /* stockage plein : refait à la prochaine ouverture */ } }
        }
      } catch (e) { console.error('seanceDuJour', e); }
    }
  }
  duPlan(V, DATA, EPu, !!EPn);
  const A = V.A;
  if (A) {
    const E = V.E || entreesAccueil({ vdot: A.vdot, tsb: A.tsb, ctl: A.ctl, ctlPeak: A.ctlPeak, hrRest: A.hrRest, lv: A.lv, lab: A.lab, pmc: A.pmc }, readinessFrom(A.pmc, vfc(DATA.wellness || [], today)));
    const cases = casesAccueil(E.accueil, { n0: fr0, n1: fr1 });
    const ETAT: Record<string, string> = { ok: 'ok', warn: 'mid', bad: 'bad', none: 'none' };
    V.cases = cases.map((c) => ({ id: c.id, t: c.titre, txt: c.valeur, v: parseFloat(String(c.valeur).replace(',', '.').replace('−', '-')) || 0, dec: /,\d/.test(c.valeur) ? (c.valeur.split(',')[1] || '').replace(/\D/g, '').length : 0,
      e: ETAT[c.etat] || 'none', w: c.etat === 'none' ? 'pas assez de données' : c.estime ? 'estimation' : c.etat === 'ok' ? 'bon' : c.etat === 'warn' ? 'à surveiller' : 'attention',
      dit: c.dit, c: c.id === 'fraicheur' && c.etat === 'ok' && V.dispo && V.dispo.verdict !== 'pret' ? 'Aujourd’hui, suis plutôt la disponibilité du jour : elle regarde aussi ta charge, ton sommeil et ton cœur.' : c.conseil, kv: [], ex: EXPLICATIONS[c.id], src: c.estime ? 'Seuil de couleur estimé par Tempo (règle de terrain)' : 'Valeur publiée' }));
    // les sorties jugées sur ce qui a été couru (core/qualite) : la séance prévue ce jour-là n'aide qu'à reconnaître le type
    const ctxQ = { paces: A.paces, vdot: A.vdot, hrMax: A.hrMax, zoneBpm: A.zoneBpm, efNow: A.efNow, hist: runs } as any;
    const juger = (x: { sport: string; r: any }) => {
      const q = x.sport === 'run' ? qualite(x.r, { ...ctxQ, prevu: prevuDe(EPu, x.r.date) }) : qualiteAutre(x.r, { hrMax: A.hrMax, css: null });
      const why = pourquoi(q); const d = new Date(x.r.date);
      const f = q.type === 'longue' ? 'longue' : q.type === 'fractionne' ? 'vo2' : q.type === 'seuil' ? 'seuil' : q.type === 'course' ? 'course' : 'facile';
      return { date: x.sport === 'run' ? x.r.date : null, d: JOURS_C[d.getDay()] + ' ' + d.getDate(), t: q.nom, v: x.sport === 'swim' ? Math.round(x.r.km * 1000) + ' m' : fr1(x.r.km) + ' km', f,
        vd: q.verdict === 'productive' ? 'prod' : q.verdict === 'correcte' ? 'part' : 'peu', w: q.verdict === 'productive' ? 'Productive' : q.verdict === 'correcte' ? 'Correcte' : 'Peu productive',
        r: (why.ok[0] || why.ko[0] || q.conseil || '').replace(/\.$/, '') + '.', conseil: q.conseil, plus: q.plus, moins: q.moins, info: q.info, limite: q.limite || '',
        q, quand: x.r.date, sport: x.sport, nom: nomAuto(x.r.name) ? '' : x.r.name || '', km: x.r.km, mov: x.r.mov, hr: x.r.hrAvg || null, dp: x.r.asc ?? x.r.elev ?? null, capteur: x.r.capteur || null };
    };
    const tous = [...runs.map((r: any) => ({ sport: 'run', r })), ...(DATA.other || []).map((o: any) => ({ sport: o.sport, r: o }))]
      .filter((x) => x.r.date <= today + DAY).sort((a, b) => b.r.date - a.r.date);
    V.debrief = tous.slice(0, 7).map(juger);
    // Progrès › Sorties : les sorties des 12 dernières semaines, au plus 60
    V.analyses = tous.filter((x) => x.r.date >= today - 84 * DAY).slice(0, 60).map((x, i) => (i < 7 ? V.debrief[i] : juger(x)));
    // répartition polarisée (core/polarise.ts) : sous SV1, entre SV1 et SV2, au-dessus ; course à pied seulement
    try {
      const TT = testPourMoteur(lireTest((k) => { try { return localStorage.getItem(k); } catch { return null; } }));
      const S = seuilsSV({ test: TT, hrMax: A.hrMax, paces: A.paces });
      const pol = new Map<any, any>(); runs.filter((r: any) => r.date >= today - 84 * DAY).forEach((r: any) => pol.set(r.date, repartition(r, S)));
      V.analyses.forEach((x: any) => { if (x.sport === 'run') x.pol = pol.get(x.quand) || null; });
      const d0 = new Date(today), lundi = today - ((d0.getDay() + 6) % 7) * DAY;
      const semaines = Array.from({ length: 12 }, (_, k) => { const a = lundi - (11 - k) * DAY * 7; return { lundi: a, t: totalSV(runs.filter((r: any) => r.date >= a && r.date < a + 7 * DAY).map((r: any) => pol.get(r.date) || null)) }; });
      const q4 = totalSV(runs.filter((r: any) => r.date >= lundi - 3 * 7 * DAY).map((r: any) => pol.get(r.date) || null));
      V.polar = q4 ? { seuils: S, q4, lecture: lectureSV(q4), semaines } : null;
    } catch (e) { console.error('polarise', e); V.polar = null; }
  }
  return V;
}
