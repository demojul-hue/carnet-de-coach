// Séance du jour selon la disponibilité : garder, alléger ou reporter (choix de judo du 20 déc. 2026, point 3).
// La disponibilité (core/dispo.ts) décide de la séance du jour, jamais du VDOT : aucune allure n'est changée ici.
//
// Règles (règles de terrain de Tempo, fondées sur Meeusen 2013 : aucun marqueur isolé ne suffit ; Kiviniemi 2007 et
// Vesterinen 2016 : placer les séances dures les jours où la récupération est normale fait progresser autant qu'un plan fixe) :
//  - « signaux du corps » : VFC sous l'habitude (moyenne 7 j), cœur au repos ≥ habitude + 5 bpm, nuits courtes répétées,
//    stress de la montre au-dessus de l'habitude 3 jours de suite. Une seule mauvaise nuit n'en est pas un.
//  - « charge » : fraîcheur (TSB) sous −20 ou hausse de charge 7 j / 28 j au-dessus de 1,3 (Gabbett 2016).
//  - Une fatigue due seulement à la charge prévue par le plan ne change rien : c'est le travail normal d'un bloc.
//    Exception : hausse de charge > 1,5 avec une disponibilité sous 40 → séance allégée.
//  - Disponibilité < 70 et au moins un signal du corps → séance dure allégée (une répétition de moins, sortie longue −15 %).
//  - Disponibilité < 40 et (deux signaux du corps, ou un signal du corps + charge) → séance dure reportée : échangée avec
//    un footing au moins deux jours plus tard dans la semaine (48 h de part et d'autre), sinon remplacée par un footing ;
//    footing raccourci de 30 %.
//  - Ne bougent jamais : repos, course, veille de course, séance déjà faite, déjà adaptée, notée à la main.
//    À 10 jours ou moins de la course, la séance de qualité est seulement allégée (Mujika 2003 : garder l'intensité).
//  - Le validateur indépendant du moteur adaptatif (coach-seance.ts › valider) revérifie la semaine ; s'il refuse, on garde.
import type { Dispo, DispoIn } from './dispo.ts';
import type { JourPlan, SemainePlan } from './coach-realise.ts';
import { estDure } from './coach-realise.ts';
import { enFooting, raccourcirLongue, reduire, uneRepDeMoins, valider, type Allures } from './coach-seance.ts';

export type Choix = 'garder' | 'alleger' | 'reporter';
export interface ChangementJour { i: number; avant: JourPlan; apres: JourPlan }
export interface DecisionJour {
  choix: Choix; /** index du jour (0 = lundi) */ jour: number; changements: ChangementJour[];
  /** pourquoi, en une phrase courte (affichée sur Aujourd'hui) */ titre: string; phrase: string;
  /** signaux qui ont compté */ signaux: string[]; confiance: 'haute' | 'moyenne' | 'faible'; src: string[];
}

export interface EntreeJour {
  semaine: SemainePlan; jour: number; dispo: Dispo; entrees: DispoIn; paces?: Allures;
  /** jours avant la course principale (null sans course) */ avantCourse?: number | null;
  /** une sortie est déjà faite aujourd'hui */ faite?: boolean; debutant?: boolean;
}

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const fr = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');

/** Signaux du corps et de charge lus dans les entrées de la disponibilité. */
export function signauxJour(e: DispoIn): { corps: string[]; charge: string[] } {
  const corps: string[] = [], charge: string[] = [];
  if (e.hrv === 'low') corps.push('VFC sous ton habitude');
  if (fin(e.rhrDelta) && e.rhrDelta >= 5) corps.push(`cœur au repos +${Math.round(e.rhrDelta)} bpm`);
  if (e.sommeil === 'persistant') corps.push('nuits courtes répétées');
  if (e.stress === 'persistant') corps.push('stress plus haut que d’habitude');
  if (fin(e.tsb) && e.tsb < -20) charge.push(`fraîcheur ${Math.round(e.tsb)}`);
  if (fin(e.acwr) && e.acwr > 1.3) charge.push(`hausse de charge ${e.acwr.toFixed(2).replace('.', ',')}`);
  return { corps, charge };
}

const garder = (jour: number, titre: string, phrase: string, signaux: string[] = [], confiance: DecisionJour['confiance'] = 'faible'): DecisionJour =>
  ({ choix: 'garder', jour, changements: [], titre, phrase, signaux, confiance, src: [] });

export function seanceDuJour(x: EntreeJour): DecisionJour {
  const wk = x.semaine, j = x.jour, d = wk?.days?.[j];
  if (!d) return garder(j, '', '');
  if (x.faite) return garder(j, 'Séance faite', 'Sortie du jour comptée.');
  if (d.f === 'r' || d.cancel) return garder(j, 'Repos', 'Jour de repos prévu.');
  if (d.f === 'race') return garder(j, 'Jour de course', 'La course ne bouge pas.');
  if (wk.days[j + 1]?.f === 'race') return garder(j, 'Veille de course', 'La veille de la course ne bouge pas.');
  if (d.manual || d.skipped || d.adapted) return garder(j, 'Séance déjà adaptée', 'Tempo n’y revient pas.');
  if (x.dispo.verdict === 'inconnu' || x.dispo.score == null) return garder(j, 'Séance prévue', 'Pas assez de données pour juger ta disponibilité.');

  const S = signauxJour(x.entrees), score = x.dispo.score;
  const nCorps = S.corps.length, chargeHaute = S.charge.length > 0;
  const confiance: DecisionJour['confiance'] = x.dispo.used.filter((u) => u !== 'tsb' && u !== 'acwr').length >= 3 ? 'haute' : nCorps ? 'moyenne' : 'faible';
  const sig = [...S.corps, ...S.charge];
  const reporter = score < 40 && (nCorps >= 2 || (nCorps >= 1 && chargeHaute));
  const alleger = !reporter && ((score < 70 && nCorps >= 1) || (score < 40 && fin(x.entrees.acwr) && x.entrees.acwr > 1.5));
  if (!reporter && !alleger) {
    if (score >= 70) return garder(j, 'Séance prévue', 'Tu es disponible : séance prévue.', sig, confiance);
    return garder(j, 'Séance gardée', nCorps ? 'Un signal à surveiller, pas assez pour changer la séance.' : 'Fatigue due à la charge du plan : c’est le travail normal du bloc. Séance gardée.', sig, confiance);
  }

  const apres: SemainePlan = { ...wk, days: wk.days.map((x0) => JSON.parse(JSON.stringify(x0))) };
  const changements: ChangementJour[] = [];
  const marquer = (i: number, n: JourPlan, txt: string) => { n.adapted = txt; (n as any).coach = { regle: 'dispo' }; apres.days[i] = n; changements.push({ i, avant: wk.days[i], apres: n }); };
  const qualite = d.f === 'q' || d.f === 'v', longue = d.f === 'l';
  const affutage = x.avantCourse != null && x.avantCourse <= 10;
  const hrE = wk.days.find((y) => y.f === 'e')?.spec?.hr || '';
  let choix: Choix = alleger ? 'alleger' : 'reporter';
  let phrase = '', titre = '';

  if (reporter && (qualite || longue) && !affutage) {
    // un footing au moins deux jours plus tard, sans séance dure la veille ni le lendemain, pas la veille d'une course
    const libre = x.debutant ? -1 : apres.days.findIndex((y, i) => i >= j + 2 && y.f === 'e' && !y.manual && !y.skipped && !y.adapted && !y.cancel
      && !estDure(apres.days[i - 1] || ({} as JourPlan)) && !(apres.days[i + 1] && estDure(apres.days[i + 1]) && i + 1 !== j) && apres.days[i + 1]?.f !== 'race');
    if (libre >= 0) {
      const a = JSON.parse(JSON.stringify(apres.days[libre])), b = JSON.parse(JSON.stringify(d));
      marquer(j, a, 'Échangée avec la séance du jour : disponibilité basse.');
      marquer(libre, b, 'Séance du jour reportée ici : disponibilité basse.');
      const v = valider(wk, apres, { ouvert: j, echanges: [[j, libre]] });
      if (!v.length) return { choix, jour: j, changements, titre: 'Séance reportée', phrase: `Disponibilité basse (${score}/100). Ta séance passe à plus tard dans la semaine, footing facile aujourd’hui.`, signaux: sig, confiance, src: ['meeusen2013', 'kiviniemi2007'] };
      changements.length = 0; apres.days = wk.days.map((x0) => JSON.parse(JSON.stringify(x0)));
    }
    if (qualite) { marquer(j, enFooting(d, Math.min(d.km, 10), x.paces, hrE), 'Séance de qualité remplacée par un footing facile : disponibilité basse.'); phrase = `Disponibilité basse (${score}/100) et pas de place plus tard cette semaine : footing facile à la place. La séance n’est pas rattrapée.`; titre = 'Séance remplacée'; }
    else { marquer(j, raccourcirLongue(d, d.km * 0.8, x.paces, true), 'Sortie longue raccourcie de 20 % et tout en facile : disponibilité basse.'); phrase = `Disponibilité basse (${score}/100) : sortie longue raccourcie de 20 %, tout en facile.`; }
  } else if (qualite) {
    choix = 'alleger';
    marquer(j, uneRepDeMoins(d, x.paces), 'Une répétition de moins : disponibilité basse.');
    phrase = `Disponibilité ${score}/100 : une répétition de moins, même allure.`;
  } else if (longue) {
    choix = 'alleger';
    const n = raccourcirLongue(d, d.km * 0.85, x.paces, reporter);
    marquer(j, n, reporter ? 'Sortie longue raccourcie de 15 % et tout en facile : disponibilité basse.' : 'Sortie longue raccourcie de 15 % : disponibilité basse.');
    phrase = `Disponibilité ${score}/100 : sortie longue ramenée à ${fr(n.km)} km.`;
  } else if (reporter) {
    choix = 'alleger';
    const n = reduire(d, 0.7, x.paces);
    if (n.km >= d.km) return garder(j, 'Séance gardée', 'Footing déjà court : garde-le très facile, ou repose-toi.', sig, confiance);
    marquer(j, n, 'Footing raccourci de 30 % : disponibilité basse.');
    phrase = `Disponibilité basse (${score}/100) : footing raccourci à ${fr(n.km)} km. Repos complet possible si tu le sens.`;
  } else return garder(j, 'Séance gardée', 'Footing facile : il convient à une disponibilité moyenne.', sig, confiance);

  const v = valider(wk, apres, { ouvert: j, affutage, qualiteAffutage: false });
  if (v.length || !changements.length) return garder(j, 'Séance gardée', 'Disponibilité basse, mais la semaine ne permet pas de changer la séance : garde-la facile au ressenti.', sig, confiance);
  return { choix, jour: j, changements, titre: titre || 'Séance raccourcie', phrase, signaux: sig, confiance, src: ['meeusen2013', 'kiviniemi2007'] };
}

const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const iso = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const RANG: Record<Choix, number> = { garder: 0, alleger: 1, reporter: 2 };

/**
 * Applique la décision au plan enregistré (EP.weeks, EP.log au format de l'écran Plan, avec « Annuler cette adaptation »)
 * et la note dans EP.coach.jour[date]. Une journée n'est changée qu'une fois ; si une synchro plus tard dans la journée
 * apporte des signaux plus nets, une séance gardée peut encore être allégée ou reportée, jamais l'inverse.
 * Rend true si EP a changé (l'appelant enregistre tempo-profil).
 */
export function appliquerJour(EP: any, w: number, dec: DecisionJour, now: number): boolean {
  const C = (EP.coach ||= { v: 1, hebdo: {}, recup: {}, journal: [] });
  const J = (C.jour ||= {}); const k = iso(now), avant = J[k];
  if (avant && (avant.annule || avant.choix !== 'garder' || RANG[dec.choix] <= RANG[avant.choix as Choix])) return false;
  const wk = EP.weeks.find((s: any) => s.w === w); if (!wk) return false;
  J[k] = { choix: dec.choix, w, i: dec.jour, signaux: dec.signaux };
  for (const key of Object.keys(J)) if (key < iso(now - 60 * 864e5)) delete J[key];
  if (!dec.changements.length) return !avant;
  for (const c of dec.changements) wk.days[c.i] = c.apres;
  wk.vol = Math.round(wk.days.reduce((a: number, x: any) => a + (x.f === 'race' ? 0 : +x.km || 0), 0));
  const LOG = (EP.log ||= {}); const ids = Object.values(LOG).flat().map((l: any) => l.id || 0);
  const id = Math.max(0, ...ids) + 1; J[k].log = id;
  (LOG[w] ||= []).push({
    id, coach: { niveau: dec.choix === 'reporter' ? 3 : 4, confiance: dec.confiance, dispo: true },
    title: `${JOURS[dec.jour]} · disponibilité du jour · ${dec.titre.toLowerCase()}`,
    changes: dec.changements.map((c) => ({ w, k: c.i, before: c.avant, txt: `<b>${JOURS[c.i]}</b> ${c.avant.t || ''}${c.avant.km ? ' · ' + fr(c.avant.km) + ' km' : ''} → ${c.apres.t || ''}${c.apres.km ? ' · ' + fr(c.apres.km) + ' km' : ''}` })),
    notes: [dec.phrase, dec.signaux.length ? `Signaux : ${dec.signaux.join(' · ')}.` : '', 'La disponibilité change la séance du jour, jamais ton niveau ni tes allures.'].filter(Boolean),
    srcs: ['meeusen', 'kiviniemi'],
  });
  C.journal ||= []; C.journal.push({ date: k, w, type: 'dispo', niveau: dec.choix === 'reporter' ? 3 : 4, regles: ['dispo-' + dec.choix], donnees: dec.signaux, confiance: dec.confiance, appliquee: dec.changements.length, refus: [] });
  if (C.journal.length > 100) C.journal.splice(0, C.journal.length - 100);
  return true;
}

/** Annule l'adaptation du jour (bouton d'Aujourd'hui) : remet les séances d'avant et retire l'entrée du journal de Plan. */
export function annulerJour(EP: any, now: number): boolean {
  const J = EP?.coach?.jour, e = J?.[iso(now)]; if (!e || !e.log) return false;
  const L = EP.log?.[e.w] || [], n = L.findIndex((l: any) => l.id === e.log); if (n < 0) return false;
  const wk = EP.weeks.find((s: any) => s.w === e.w); if (!wk) return false;
  L[n].changes.slice().reverse().forEach((c: any) => { wk.days[c.k] = JSON.parse(JSON.stringify(c.before)); });
  wk.vol = Math.round(wk.days.reduce((a: number, x: any) => a + (x.f === 'race' ? 0 : +x.km || 0), 0));
  L.splice(n, 1); e.annule = true; delete e.log; // plus rien d'automatique aujourd'hui
  return true;
}

/** Adaptation du jour encore en place (pour Aujourd'hui), ou null. */
export function adaptationDuJour(EP: any, now: number): { choix: Choix; titre: string; phrase: string } | null {
  const e = EP?.coach?.jour?.[iso(now)]; if (!e || !e.log) return null;
  const l = (EP.log?.[e.w] || []).find((x: any) => x.id === e.log); if (!l) return null;
  return { choix: e.choix, titre: l.title.split(' · ').pop().replace(/^./, (c: string) => c.toUpperCase()), phrase: l.notes[0] || '' };
}
