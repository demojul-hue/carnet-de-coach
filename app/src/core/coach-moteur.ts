// Moteur adaptatif de Tempo : le chef d’orchestre (core/coach.ts = phrases du coach, autre module).
// Une fois par semaine (à la première ouverture de la semaine, quand les séances de la semaine passée sont arrivées),
// il fait le bilan de la semaine passée et adapte la semaine en cours. Chaque jour, il regarde la récupération et
// n'allège que si plusieurs signaux persistants convergent (au plus une fois par semaine). Il ne refait jamais le plan.
// Modules : A coach-donnees · C coach-realise · D coach-charge · E coach-recup · F coach-reponse · G/H coach-decision ·
// I coach-seance (validateur). B (niveau de l'athlète) reste dans engine.merge et core/vdotseances.ts : non dupliqué.
// Traçabilité : EP.coach.journal (décisions, données utilisées, confiance), EP.log[semaine] (ce que l'écran Plan affiche,
// avec « Annuler cette adaptation »). Documentation : docs/MOTEUR-ADAPTATIF.md.
import { DAY, donneesAthlete, iso, type EntreeDonnees } from './coach-donnees.ts';
import { jourDuPlan, minuit, realise, type PlanEP, type TypeDeduit } from './coach-realise.ts';
import { bilanSemaine, joursSansCourir, plusLongue, volumesReels } from './coach-charge.ts';
import { recuperation } from './coach-recup.ts';
import { reponse } from './coach-reponse.ts';
import { decider, NOM_NIVEAU, type Decision } from './coach-decision.ts';

export const COACH_V = 1;
const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const fr = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');

export interface Trace { date: string; w: number; type: 'hebdo' | 'recup' | 'attente'; niveau: number; regles: string[]; donnees: string[]; confiance: string; appliquee: number; refus: string[]; proposition?: string }
export interface Resultat { decision: Decision | null; attente?: string; trace: Trace | null; modifie: boolean }

/** Semaine du plan (1 = première) qui contient `now`, et index du jour (0 = lundi). */
export function semaineDe(EP: PlanEP, now: number): { w: number; jour: number } | null {
  if (!EP.debut) return null;
  const t = minuit(now), j = Math.floor((t - minuit(EP.debut)) / DAY + 0.01);
  if (j < 0) return null; const w = Math.floor(j / 7) + 1;
  return w > EP.weeks.length ? null : { w, jour: j % 7 };
}

/** Ressentis notés sur l'écran Plan les 7 derniers jours (douleur, maladie, blessure). */
function declarations(EP: PlanEP, now: number) {
  const out = { douleur: 0, maladie: false, blessure: false };
  for (const wk of EP.weeks) wk.days.forEach((d, i) => {
    const t = jourDuPlan(EP.debut!, wk.w, i); if (t > now || t < now - 7 * DAY) return;
    const F = (d as any).feel; if (!F) return;
    if (F.pain?.on) out.douleur = Math.max(out.douleur, +F.pain.lvl || 1);
    if (F.mal) out.maladie = true; if (F.bless) out.blessure = true;
  });
  return out;
}

function avantCourse(EP: PlanEP, now: number): number | null {
  for (const wk of EP.weeks) for (let i = 0; i < 7; i++) if (wk.days[i]?.f === 'race' && !(wk.days[i] as any).charge) {
    const t = jourDuPlan(EP.debut!, wk.w, i); if (t >= minuit(now)) return Math.round((t - minuit(now)) / DAY);
  }
  return null;
}

/**
 * Passe quotidienne du moteur. Modifie EP en place (semaine en cours, EP.log, EP.coach) et dit si quelque chose a changé
 * (l'appelant enregistre alors tempo-profil). Rien n'est fait pour un plan Nolio, un plan statique ou un plan sans date.
 */
export function coachQuotidien(EP: PlanEP, entree: EntreeDonnees, now: number, opts: { typeDeduit?: TypeDeduit } = {}): Resultat {
  const vide: Resultat = { decision: null, trace: null, modifie: false };
  if (!EP || (EP as any).nolio || (EP as any).mode === 'statique' || !EP.debut || !Array.isArray(EP.weeks) || (EP as any).sante?.bloque) return vide;
  const pos = semaineDe(EP, now); if (!pos) return vide;
  const C: any = ((EP as any).coach ||= { v: COACH_V, hebdo: {}, recup: {}, journal: [] });
  const D = donneesAthlete(entree, now);
  const R = realise(EP, D, now, opts.typeDeduit);
  const w = pos.w, today = minuit(now);
  const hebdoFait = !!C.hebdo[w], recupFait = !!C.recup[w];
  if (hebdoFait && recupFait) return vide;

  // la semaine passée est-elle connue ? Montre : attendre une synchro après dimanche (2 jours au plus, ensuite on décide
  // avec ce qu'on a, les jours restés vides comptant comme inconnus).
  const finSemPassee = jourDuPlan(EP.debut, w, 0);
  const hebdoAFaire = w >= 2 && !hebdoFait;
  if (hebdoAFaire && D.couverture.montre && (D.couverture.sureJusqua == null || D.couverture.sureJusqua < finSemPassee) && pos.jour < 2) {
    const t: Trace = { date: iso(now), w, type: 'attente', niveau: 0, regles: [], donnees: ['séances de la semaine passée pas encore synchronisées'], confiance: '', appliquee: 0, refus: [] };
    if (!C.journal.some((j: Trace) => j.w === w && j.type === 'attente')) { C.journal.push(t); return { decision: null, attente: 'synchro', trace: t, modifie: true }; }
    return { decision: null, attente: 'synchro', trace: null, modifie: false };
  }

  // charge réelle des 7 derniers jours contre les 4 semaines d'avant (signal de contexte, jamais décisif seul)
  const vols = volumesReels(D, today + DAY, 5), last = vols[4], moy4 = (vols[0] + vols[1] + vols[2] + vols[3]) / 4;
  const prevu7 = R.filter((r) => r.t0 >= today - 6 * DAY && r.t0 <= today).reduce((s, r) => s + r.prevuKm, 0);
  const haute = moy4 > 0 && last > moy4 * 1.3 && last - moy4 >= 8 && last > prevu7 * 1.15;
  const recup = recuperation(D.sante, now, D.sorties.length ? { haute, texte: haute ? `${fr(last)} km ces 7 derniers jours, contre ${fr(moy4)} en moyenne avant et ${fr(prevu7)} prévus.` : 'Charge des 7 derniers jours habituelle.' } : null);
  const wk = EP.weeks.find((s) => s.w === w)!;
  const rep = reponse(D, now, wk?.paces?.E ? [wk.paces.E[0], wk.paces.E[1]] : null);
  const base = {
    EP, w, ouvert: pos.jour, R, recup, reponse: rep, plusLongue30: plusLongue(D, today), joursSansCourir: D.couverture.montre ? joursSansCourir(D, now) : null,
    declarations: declarations(EP, now), avantCourse: avantCourse(EP, now),
  };
  let decision: Decision | null = null, type: Trace['type'] = 'hebdo';
  if (hebdoAFaire) {
    decision = decider({ ...base, bilan: bilanSemaine(EP, R, w - 1, D), bilanAvant: w >= 3 ? bilanSemaine(EP, R, w - 2, D) : null });
    C.hebdo[w] = iso(now);
    if (recup.etat === 'defavorable') C.recup[w] = iso(now);
  } else if (!recupFait && recup.etat === 'defavorable') {
    decision = decider({ ...base, bilan: null, bilanAvant: null, recupSeule: true }); type = 'recup';
    C.recup[w] = iso(now);
  } else if (w === 1 && !hebdoFait) { C.hebdo[w] = iso(now); return { decision: null, trace: null, modifie: true }; }
  if (!decision) return vide;

  // application : jours de la semaine en cours, écran Plan (EP.log, format de app/web/plan.js), journal
  for (const c of decision.changements) wk.days[c.i] = c.apres;
  if (decision.changements.length) wk.vol = Math.round(wk.days.reduce((a, d) => a + (d.f === 'race' ? 0 : +d.km || 0), 0));
  const LOG: any = ((EP as any).log ||= {});
  const ids = Object.values(LOG).flat().map((l: any) => l.id || 0);
  const montrer = decision.niveau >= 2 || decision.changements.length || type === 'hebdo';
  if (montrer && (decision.niveau >= 2 || type === 'hebdo')) {
    (LOG[w] ||= []).push({
      id: Math.max(0, ...ids) + 1, coach: { niveau: decision.niveau, confiance: decision.confiance },
      title: type === 'hebdo' ? `Bilan de la semaine ${w - 1} · ${NOM_NIVEAU[decision.niveau]}` : `${JOURS[pos.jour]} · récupération · ${NOM_NIVEAU[decision.niveau]}`,
      changes: decision.changements.map((c) => ({ w: c.w, k: c.i, before: c.avant, txt: `<b>${JOURS[c.i]}</b> ${c.avant.t || ''}${c.avant.km ? ' · ' + fr(c.avant.km) + ' km' : ''} → ${c.apres.t || ''}${c.apres.km ? ' · ' + fr(c.apres.km) + ' km' : ''}` })),
      notes: [...decision.explication, ...(decision.proposition && decision.proposition.action !== 'aucune' && !decision.explication.includes(decision.proposition.texte) ? [decision.proposition.texte] : []),
        `Confiance : ${decision.confiance === 'haute' ? 'élevée' : decision.confiance}. Données utilisées : ${decision.donnees.map((t) => t.replace(/\.$/, '')).join(' · ')}.`],
      srcs: [...new Set(decision.constats.flatMap((c) => c.src))].filter((k) => SRC_PLAN[k]).map((k) => SRC_PLAN[k]),
    });
  }
  const trace: Trace = { date: iso(now), w, type, niveau: decision.niveau, regles: decision.constats.map((c) => c.regle), donnees: decision.donnees, confiance: decision.confiance, appliquee: decision.changements.length, refus: decision.refus, ...(decision.proposition ? { proposition: decision.proposition.texte } : {}) };
  C.journal.push(trace); if (C.journal.length > 100) C.journal.splice(0, C.journal.length - 100);
  return { decision, trace, modifie: true };
}

/** Sources du moteur → clés des sources de l'écran Plan (app/web/plan.js, SRC). */
const SRC_PLAN: Record<string, string> = { plews2013: 'plews', buchheit2014: 'buchheit', meeusen2013: 'meeusen', fullagar2015: 'fullagar', halson2014: 'halson', kiviniemi2007: 'kiviniemi', frandsen2025: 'frandsen', pfitzinger2019: 'pfitzinger', mujika2003: 'mujika' };
