// Moteur adaptatif, modules G « Adaptive Decision Engine » et H « Periodization Protection ».
// Règles hiérarchisées, explicables, déterministes. Cinq niveaux :
//   1 maintien · 2 ajustement mineur · 3 réorganisation · 4 allègement · 5 validation obligatoire (rien d'automatique).
// Le niveau de la décision est le plus haut des constats. Les changements ne portent que sur la semaine en cours, à partir
// d'aujourd'hui : la périodisation du plan (phases, semaines légères, affûtage, course) reste le cadre.
// Garde-fous de périodisation (H), appliqués à toute règle :
//  - jamais de séance ajoutée, jamais de km en plus, jamais d'allure relevée (une bonne semaine ne justifie pas une hausse) ;
//  - une séance manquée n'est pas rattrapée (pas deux séances dures pour compenser) ;
//  - la course et la veille de la course ne bougent pas ; semaine légère : pas de baisse de volume pour retard ;
//  - affûtage : on garde l'intensité (Mujika 2003), on ne coupe que du volume facile, sauf récupération défavorable à plus de 7 jours ;
//  - réduction automatique de 20 % au plus sur la semaine ; au-delà, proposition à valider (niveau 5) ;
//  - les séances clés de la discipline sont protégées en dernier (marathon : sortie longue ; piste : vitesse ; trail : longue et D+).
// Seuils : voir docs/MOTEUR-ADAPTATIF.md (chaque seuil y est classé : publié, règle de terrain, à calibrer).
import type { BilanSemaine } from './coach-charge.ts';
import type { Recuperation } from './coach-recup.ts';
import type { Reponse } from './coach-reponse.ts';
import { estDure, type JourPlan, type PlanEP, type Realise, type SemainePlan } from './coach-realise.ts';
import { enFooting, raccourcirLongue, reduire, uneRepDeMoins, valider, type Allures } from './coach-seance.ts';

export type Niveau = 1 | 2 | 3 | 4 | 5;
export type Discipline = 'piste' | 'court' | 'semi' | 'marathon' | 'trail' | 'ultra' | 'forme';
export interface Profil { discipline: Discipline; debutant: boolean; reprise: boolean; /** familles de séance protégées, de la plus à la moins protégée */ protege: Array<'longue' | 'qualite'> }
export interface Constat { regle: string; niveau: Niveau; texte: string; src: string[] }
export interface Changement { w: number; i: number; avant: JourPlan; apres: JourPlan; texte: string; regle: string }
export interface Decision {
  niveau: Niveau; constats: Constat[]; changements: Changement[];
  /** niveau 5 : ce que le moteur propose sans l'appliquer */
  proposition: { texte: string; action: 'maj-plan' | 'avis' | 'aucune'; changements: Changement[] } | null;
  refus: string[]; explication: string[]; confiance: 'haute' | 'moyenne' | 'faible'; donnees: string[]; profil: Profil;
}

export const NOM_NIVEAU: Record<Niveau, string> = { 1: 'maintien', 2: 'ajustement mineur', 3: 'réorganisation', 4: 'allègement', 5: 'validation nécessaire' };

export function profil(EP: PlanEP): Profil {
  const g = +(EP.goalM || 0), trail = !!EP.trail;
  const discipline: Discipline = trail ? ((EP.trail as any)?.km >= 50 || g >= 50000 ? 'ultra' : 'trail') : !g ? 'forme' : g <= 3000 ? 'piste' : g <= 10000 ? 'court' : g <= 21100 ? 'semi' : g <= 42195 ? 'marathon' : 'ultra';
  const protege: Profil['protege'] = discipline === 'marathon' || discipline === 'trail' || discipline === 'ultra' ? ['longue', 'qualite'] : discipline === 'semi' ? ['qualite', 'longue'] : ['qualite', 'longue'];
  return { discipline, debutant: !!EP.beginner, reprise: !!EP.reprise, protege };
}

export interface Entree {
  EP: PlanEP; w: number; /** index du premier jour modifiable de la semaine w (aujourd'hui) */ ouvert: number;
  R: Realise[]; bilan: BilanSemaine | null; bilanAvant: BilanSemaine | null;
  recup: Recuperation; reponse: Reponse; plusLongue30: number; joursSansCourir: number | null;
  declarations: { douleur: number; maladie: boolean; blessure: boolean };
  /** jours avant la course principale (null sans course) */ avantCourse: number | null;
  /** seulement l'allègement de récupération (contrôle quotidien en cours de semaine) */ recupSeule?: boolean;
}

const fr = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');
const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

export function decider(x: Entree): Decision {
  const P = profil(x.EP);
  const wk = x.EP.weeks.find((s) => s.w === x.w)!;
  const paces: Allures | undefined = wk?.paces?.E ? wk.paces : undefined;
  const hrE = wk?.days.find((d) => d.f === 'e')?.spec?.hr || '';
  const constats: Constat[] = [], explication: string[] = [];
  const add = (regle: string, niveau: Niveau, texte: string, src: string[] = []) => constats.push({ regle, niveau, texte, src });
  const B = x.bilan, B2 = x.bilanAvant, Rc = x.recup;
  const phase = x.EP.phases?.find((p) => x.w >= p.a && x.w <= p.b)?.n || '';
  const affutage = /affût/i.test(phase) || (x.avantCourse != null && x.avantCourse <= 14);
  const allegee = !!wk?.light;
  const donnees: string[] = [];
  if (B) donnees.push(`semaine ${B.w} : ${fr(B.fait.km)} km faits pour ${fr(B.prevu.km)} prévus${B.ratio == null ? ' (en partie inconnue)' : ''}`);
  if (Rc.etat !== 'inconnu') donnees.push(...Rc.signaux.filter((s) => s.etat !== 'inconnu').map((s) => s.texte));
  else donnees.push('aucune donnée de récupération récente');
  if (x.reponse.etat !== 'inconnu') donnees.push(x.reponse.texte);

  // ——— niveau 5 : situations où le moteur ne décide pas seul ———
  if (x.declarations.blessure || x.declarations.douleur >= 5 || x.declarations.maladie)
    add('sante', 5, x.declarations.maladie ? 'Tu as signalé être malade cette semaine. Le plan a déjà été adapté à ce moment-là ; Tempo n’ajoute rien. Si les symptômes durent, demande l’avis d’un médecin avant de reprendre l’intensité.'
      : 'Tu as signalé une douleur ou une blessure. Le plan a déjà été adapté à ce moment-là ; Tempo ne décide pas seul de la suite. Si la douleur dure plus de 3 jours ou te fait boiter, consulte un professionnel de santé.', ['meeusen2013']);
  if (Rc.etat === 'defavorable' && Rc.depuis >= 10)
    add('recup-longue', 5, `Tes indicateurs de récupération sont défavorables depuis ${Rc.depuis} jours. Une montre ne pose pas de diagnostic : si tu te sens fatigué malgré des jours faciles, parles-en à un médecin. Tempo garde des séances faciles en attendant.`, ['meeusen2013']);
  const deuxFaibles = B && B2 && B.ratio != null && B2.ratio != null && B.ratio < 0.5 && B2.ratio < 0.5;
  const arret = x.joursSansCourir != null && x.joursSansCourir >= 10;
  if (!x.recupSeule && (deuxFaibles || arret))
    add('incompatible', 5, arret ? `Aucune sortie depuis ${x.joursSansCourir} jours : le plan prévu ne correspond plus à ta forme du moment. Mets ton plan à jour : Tempo repartira de ce que tu cours vraiment, avec une reprise progressive.`
      : 'Moins de la moitié du volume prévu deux semaines de suite : le plan prévu ne correspond plus à ce que tu peux faire. Mets ton plan à jour, ou modifie ton objectif.', ['frandsen2025']);

  // ——— constats sur la semaine passée (bilan du lundi) ———
  const passees = x.R.filter((r) => B && r.w === B.w);
  if (B && !x.recupSeule) {
    const deplacees = passees.filter((r) => r.statut === 'deplacee').length;
    if (deplacees) add('deplacee', 2, `${deplacees > 1 ? deplacees + ' séances faites' : 'Une séance faite'} un autre jour que prévu : comptée${deplacees > 1 ? 's' : ''} normalement.`);
    const autrement = passees.filter((r) => r.statut === 'autrement');
    if (autrement.length) add('autrement', 2, `${autrement.length > 1 ? autrement.length + ' séances courues' : 'Une séance courue'} autrement que prévu (${autrement.map((r) => r.note).join(', ')}).`);
    const ecourtees = passees.filter((r) => r.statut === 'ecourtee' && r.famille === 'facile').length;
    if (ecourtees && !B.clesManquees) add('ecourtee', 2, `${ecourtees > 1 ? ecourtees + ' footings écourtés' : 'Un footing écourté'} : rien à rattraper.`);
    const inconnues = passees.filter((r) => r.statut === 'a-synchroniser' || r.statut === 'inconnue').length;
    if (inconnues) add('inconnue', 1, `${inconnues > 1 ? inconnues + ' séances' : 'Une séance'} sans donnée (montre pas encore synchronisée ou séance non renseignée) : Tempo ne la compte ni faite ni manquée.`);
    if (B.dursEnchaines) add('enchaines', 2, 'Deux séances dures courues deux jours de suite la semaine passée : garde un jour facile entre deux efforts durs.');
  }

  // ——— changements candidats sur la semaine en cours ———
  const apres: SemainePlan = { ...wk, days: wk.days.map((d) => JSON.parse(JSON.stringify(d))) };
  const changes: Changement[] = []; const echanges: [number, number][] = [];
  const touche = new Set<number>();
  const modifiable = (i: number) => {
    const d = apres.days[i]; if (i < x.ouvert || touche.has(i)) return false;
    if (d.f === 'race' || d.f === 'r' || d.manual || d.skipped || d.adapted || d.cancel) return false;
    // la veille de la course ne bouge pas
    if (apres.days[i + 1]?.f === 'race') return false;
    return true;
  };
  const change = (i: number, n: JourPlan, texte: string, regle: string) => {
    const avant = wk.days[i]; n.adapted = texte; (n as any).coach = { regle };
    apres.days[i] = n; touche.add(i); changes.push({ w: x.w, i, avant, apres: n, texte, regle });
  };
  const ouverts = () => apres.days.map((d, i) => ({ d, i })).filter(({ i }) => modifiable(i));
  const total = (s: SemainePlan) => s.days.reduce((a, d) => a + (d.f === 'race' ? 0 : +d.km || 0), 0);

  // niveau 4 : récupération défavorable (convergence de signaux persistants)
  let allege = false;
  if (Rc.etat === 'defavorable') {
    allege = true;
    const proches = ouverts().filter(({ i }) => i - x.ouvert < 3);
    const qualiteOk = !affutage || (x.avantCourse != null && x.avantCourse > 7);
    const dure = proches.find(({ d }) => d.f === 'q' || d.f === 'v');
    if (dure && qualiteOk) {
      // reportée plus tard dans la semaine si un footing laisse 48 h avant et après les autres séances dures
      const libre = ouverts().find(({ d, i }) => d.f === 'e' && i >= dure.i + 2 && !estDure(apres.days[i - 1] || ({} as JourPlan)) && !estDure(apres.days[i + 1] || ({} as JourPlan)) && apres.days[i + 1]?.f !== 'race');
      if (libre && !P.debutant) {
        const s1 = apres.days[dure.i], s2 = apres.days[libre.i];
        const a = JSON.parse(JSON.stringify(s2)), b = JSON.parse(JSON.stringify(s1));
        echanges.push([dure.i, libre.i]);
        change(dure.i, a, 'Échangée avec la séance de qualité : récupération à protéger.', 'recup');
        change(libre.i, b, 'Séance de qualité déplacée ici, après des jours plus calmes.', 'recup');
      } else change(dure.i, enFooting(dure.d, Math.min(dure.d.km, 10), paces, hrE), 'Séance de qualité remplacée par un footing facile : récupération à protéger.', 'recup');
    }
    const longue = proches.find(({ d, i }) => d.f === 'l' && !touche.has(i));
    if (longue) change(longue.i, raccourcirLongue(longue.d, longue.d.km * 0.8, paces, true), 'Sortie longue raccourcie de 20 % et tout en facile.', 'recup');
    proches.filter(({ d, i }) => d.f === 'e' && !touche.has(i)).forEach(({ d, i }) => change(i, reduire(d, 0.8, paces), 'Footing raccourci de 20 %.', 'recup'));
    add('recup', 4, `${Rc.texte} Nous raccourcissons les séances des 3 prochains jours. Rien n’est rattrapé ensuite : le plan reprend son cours.`, [...Rc.src, 'kiviniemi2007']);
  } else if (Rc.etat === 'vigilance') {
    add('vigilance', 2, Rc.texte, Rc.src);
  }

  if (!x.recupSeule) {
    // niveau 4 : la réponse du cœur se dégrade ET un autre signal (récupération à surveiller ou semaine plus chargée que prévu)
    const surcharge = B && B.ratio != null && B.ratio > 1.2;
    if (!allege && x.reponse.etat === 'degradation' && (Rc.etat === 'vigilance' || surcharge)) {
      allege = true;
      const q = ouverts().find(({ d }) => (d.f === 'q' || d.f === 'v'));
      if (q && !affutage) change(q.i, uneRepDeMoins(q.d, paces), 'Séance de qualité : une répétition de moins.', 'reponse');
      ouverts().filter(({ d, i }) => d.f === 'e' && !touche.has(i)).forEach(({ d, i }) => change(i, reduire(d, 0.9, paces), 'Footing raccourci de 10 %.', 'reponse'));
      add('reponse', 4, `${x.reponse.texte} ${surcharge ? 'Ta semaine passée a aussi dépassé le prévu.' : Rc.texte} Nous raccourcissons un peu cette semaine.`, ['buchheit2014']);
    }

    // niveau 3 : séances clés manquées (jamais rattrapées)
    if (B && B.clesManquees && !allege) {
      const manquees = passees.filter((r) => r.cle && (r.statut === 'manquee' || r.statut === 'pas-faite') && !r.dejaAdaptee);
      const longueManquee = manquees.some((r) => r.famille === 'longue');
      const qualManquees = manquees.filter((r) => r.famille === 'qualite').length;
      if (longueManquee) {
        const L = ouverts().find(({ d }) => d.f === 'l'); const cap = Math.floor(x.plusLongue30 * 1.1);
        if (L && cap >= 8 && L.d.km > cap) change(L.i, raccourcirLongue(L.d, cap, paces), `Sortie longue ramenée à ${cap} km : ta plus longue des 30 derniers jours + 10 %.`, 'longue-manquee');
        add('longue-manquee', 3, `Sortie longue de la semaine passée non faite : elle n’est pas rattrapée.${L && cap >= 8 && L.d.km > cap ? ` La prochaine ne dépasse pas ta plus longue des 30 derniers jours + 10 % (${cap} km).` : ''}`, ['frandsen2025']);
      }
      if (qualManquees) {
        const Q = ouverts().find(({ d }) => d.f === 'q' || d.f === 'v');
        if (B.clesManquees >= 2 && Q && !affutage) change(Q.i, uneRepDeMoins(Q.d, paces), 'Séance de qualité : une répétition de moins pour reprendre.', 'cles-manquees');
        add('qualite-manquee', 3, B.clesManquees >= 2 ? `${B.clesManquees} séances clés non faites la semaine passée : elles ne sont pas rattrapées, et la première séance de qualité de cette semaine reprend avec une répétition de moins.`
          : 'Une séance de qualité non faite la semaine passée : elle n’est pas rattrapée (deux séances dures pour compenser coûtent plus qu’elles n’apportent). Cette semaine reste telle quelle.', ['pfitzinger2019']);
      }
    }

    // niveau 3 / 2 : volume réel sous le prévu (semaines connues seulement ; ni en semaine légère ni en affûtage)
    if (B && B.ratio != null && !allege && !allegee && !affutage) {
      const deux = B2 && B2.ratio != null && B2.ratio < 0.85 && B.ratio < 0.85;
      const prevuSem = total(wk);
      if (B.ratio < 0.7 || deux) {
        // la semaine ne dépasse pas ce qui a vraiment été couru + 10 %, sans descendre de plus de 20 % (au-delà : à valider)
        const moy = deux ? (B.fait.km + B2!.fait.km) / 2 : B.fait.km;
        const cible = Math.max(prevuSem * 0.8, moy * 1.1);
        const reduc = rabot(apres, x, cible, paces, modifiable, change, P);
        add(deux ? 'volume-2sem' : 'volume', 3, `${deux ? 'Deux semaines sous le volume prévu' : `${Math.round(B.ratio * 100)} % du volume prévu la semaine passée`} : cette semaine ${reduc > 0 ? `est ramenée de ${fr(prevuSem)} à ${fr(total(apres))} km (footings d’abord)` : 'reste telle quelle'}, pour reprendre sans à-coup plutôt que de sauter au volume prévu.`, ['frandsen2025']);
      } else if (B.ratio < 0.9 && prevuSem > B.prevu.km + 0.5) {
        const reduc = rabot(apres, x, B.prevu.km, paces, modifiable, change, P);
        if (reduc > 0) add('palier', 2, `${Math.round(B.ratio * 100)} % du volume prévu la semaine passée : pas de hausse cette semaine (${fr(total(apres))} km au lieu de ${fr(prevuSem)}). La progression reprend la semaine suivante.`);
      }
    }
    if (B && B.ratio != null && B.ratio > 1.2 && !allege) add('surplus', 2, `${Math.round(B.ratio * 100)} % du volume prévu la semaine passée. Une bonne semaine ne fait pas monter le plan : cette semaine reste telle que prévue.`);
  }

  // ——— validation indépendante (module I) et réduction maximale ———
  const ctx = { ouvert: x.ouvert, echanges, affutage, qualiteAffutage: Rc.etat === 'defavorable' && x.avantCourse != null && x.avantCourse > 7 };
  const refus = valider(wk, apres, ctx);
  let proposition: Decision['proposition'] = null;
  const fort = refus.length && refus.every((r) => /plus de 20 %/.test(r));
  if (fort) { proposition = { texte: 'Le volume de cette semaine devrait baisser de plus de 20 % : Tempo ne le fait pas seul.', action: 'maj-plan', changements: changes.slice() }; add('fort', 5, 'Le volume de cette semaine devrait baisser de plus de 20 % : Tempo te le propose sans l’appliquer. Mets ton plan à jour si tu veux repartir de ton volume réel.'); }
  // niveau 5 : seul l'allègement de récupération (protecteur, petit) reste automatique ; le reste attend la validation
  const n5 = constats.some((c) => c.niveau === 5);
  let appliques = refus.length ? [] : n5 ? changes.filter((c) => c.regle === 'recup') : changes;
  if (n5 && appliques.length !== changes.length) {
    const seuls = appliques.slice(); const ech = echanges.filter(([i, j]) => seuls.some((c) => c.i === i) && seuls.some((c) => c.i === j));
    const s2: SemainePlan = { ...wk, days: wk.days.map((d, i) => seuls.find((c) => c.i === i)?.apres || d) };
    if (valider(wk, s2, { ...ctx, echanges: ech }).length) appliques = [];
  }
  if (refus.length && !fort) add('refus', 1, 'Une adaptation a été écartée par le contrôle du plan : la semaine reste telle que prévue.');
  const niveau = Math.max(1, ...constats.map((c) => c.niveau)) as Niveau;
  const c5 = constats.find((c) => c.niveau === 5);
  if (c5 && !proposition) proposition = { texte: c5.texte, action: c5.regle === 'incompatible' ? 'maj-plan' : 'avis', changements: [] };

  // ——— explication ———
  if (niveau === 1 && !x.recupSeule) explication.push(Rc.etat === 'normal' ? 'Nous avons conservé ton plan. Tes séances ont été faites comme prévu et tes indicateurs de récupération restent proches de tes valeurs habituelles.'
    : 'Nous avons conservé ton plan : tes séances ont été faites comme prévu.' + (Rc.etat === 'inconnu' ? ' Sans données de récupération, Tempo s’appuie sur tes séances seules.' : ''));
  explication.push(...constats.filter((c) => c.niveau >= 2 || c.regle === 'inconnue' || c.regle === 'refus').map((c) => c.texte));
  const confiance: Decision['confiance'] = (B && B.ratio == null) || Rc.confiance === 'nulle' || Rc.confiance === 'faible' ? (Rc.etat === 'inconnu' && B?.ratio != null ? 'moyenne' : 'faible') : Rc.confiance === 'haute' ? 'haute' : 'moyenne';
  return { niveau, constats, changements: appliques, proposition, refus, explication, confiance, donnees, profil: P };
}

/** Retire du volume jusqu'à `cible` km : footings d'abord (jamais sous 4 km ni sous 70 %), puis la séance la moins protégée. */
function rabot(S: SemainePlan, x: Entree, cible: number, P: Allures | undefined, modifiable: (i: number) => boolean,
  change: (i: number, n: JourPlan, t: string, r: string) => void, prof: Profil): number {
  const tot = () => S.days.reduce((a, d) => a + (d.f === 'race' ? 0 : +d.km || 0), 0);
  const depart = tot(); let reste = depart - cible; if (reste < 0.5) return 0;
  const ouverts = S.days.map((d, i) => ({ d, i })).filter(({ i }) => modifiable(i));
  for (const { d, i } of ouverts.filter(({ d }) => d.f === 'e').sort((a, b) => b.d.km - a.d.km)) {
    if (reste < 0.5) break;
    const min = Math.max(4, d.km * 0.7); const cut = Math.min(reste, d.km - min); if (cut < 0.5) continue;
    const n = reduire(d, (d.km - cut) / d.km, P); reste -= d.km - n.km;
    change(i, n, `Footing ramené à ${fr(n.km)} km.`, 'volume');
  }
  // puis la sortie longue si elle n'est pas la séance protégée de la discipline (marathon, trail : on la garde)
  if (reste >= 0.5 && prof.protege[0] !== 'longue') {
    const L = ouverts.find(({ d, i }) => d.f === 'l' && modifiable(i));
    if (L) { const cut = Math.min(reste, L.d.km * 0.15); if (cut >= 0.5) { const n = raccourcirLongue(L.d, L.d.km - cut, P); reste -= L.d.km - n.km; change(L.i, n, `Sortie longue ramenée à ${fr(n.km)} km.`, 'volume'); } }
  }
  void x;
  return Math.round((depart - tot()) * 10) / 10;
}

export const jourNom = (i: number) => JOURS[i] || '';
