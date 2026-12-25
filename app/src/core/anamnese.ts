// Bilan de l'athlète (anamnèse) : questions, et ce que chaque réponse change dans le plan.
//
// Module pur, testé dans app/test/anamnese.test.ts. Les questions sont des données : l'écran les affiche telles
// quelles, et chaque effet sur le plan garde sa raison et ses sources (affichées dans l'onglet Plan).
// Les réponses sont chiffrées sur le téléphone avant d'être gardées sur le serveur (pwa/health.ts).
//
// Bases : PAR-Q+ (Warburton 2011) pour le feu vert médical ; blessure récente, débutant et reprise comme facteurs de
// risque (van Poppel 2021, Nielsen 2014) ; questionnaire OSTRC (Clarsen 2020) pour la douleur de surcharge ; outil du
// CIO pour la déficience énergétique (REDs CAT2, 2023) et LEAF-Q (Melin 2014) ; sommeil (Milewski 2014) ;
// cycle menstruel : effet minime et individuel (McNulty 2020), donc rien de générique, seulement les jours signalés.
import type { Part, Plan, PlanDay, PlanWeek, LogEntry } from './adapt';

export type Answers = Record<string, unknown>;
export interface Who { sex?: 'M' | 'F' | string | null }
export type QType = 'yn' | 'one' | 'many' | 'num' | 'scale' | 'text' | 'date' | 'days' | 'injuries' | 'ranges';
export interface Q {
  id: string; label: string; help?: string; type: QType; opts?: [string, string][]; min?: number; max?: number; step?: number; unit?: string;
  show?: (a: Answers, w: Who) => boolean;
}
export interface Section { id: string; title: string; intro: string; src: string[]; qs: Q[]; show?: (a: Answers, w: Who) => boolean }

export const ZONES: [string, string][] = [['pied', 'Pied, voûte plantaire'], ['cheville', 'Cheville'], ['achille', 'Tendon d’Achille'], ['mollet', 'Mollet'],
  ['tibia', 'Tibia (périoste, fracture de fatigue)'], ['genou', 'Genou'], ['itb', 'Extérieur du genou (bandelette)'], ['ischio', 'Ischio-jambiers'],
  ['hanche', 'Hanche, aine, fessier'], ['dos', 'Bas du dos'], ['autre', 'Autre']];
export const DAYS: [string, string][] = [['0', 'Lun'], ['1', 'Mar'], ['2', 'Mer'], ['3', 'Jeu'], ['4', 'Ven'], ['5', 'Sam'], ['6', 'Dim']];
const yes = (a: Answers, k: string) => a[k] === true;
const n = (a: Answers, k: string): number | null => { const v = a[k]; return typeof v === 'number' && isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' && isFinite(+v) ? +v : null; };
const s = (a: Answers, k: string) => (typeof a[k] === 'string' ? (a[k] as string) : '');
const arr = <T = string>(a: Answers, k: string): T[] => (Array.isArray(a[k]) ? (a[k] as T[]) : []);
const MED_KEYS = ['med.heart', 'med.chest', 'med.faint', 'med.palp', 'med.chronic', 'med.family', 'med.meds', 'med.bone'];

export const SECTIONS: Section[] = [
  { id: 'med', title: 'Feu vert médical', intro: 'Les questions du PAR-Q+, utilisées partout avant de commencer ou d’intensifier le sport. Un « oui » ne t’empêche pas de courir : il demande l’avis d’un médecin avant les séances intenses.', src: ['parq'],
    qs: [
      { id: 'med.heart', type: 'yn', label: 'Un médecin t’a-t-il déjà parlé d’un problème cardiaque ou d’hypertension ?' },
      { id: 'med.chest', type: 'yn', label: 'Ressens-tu une douleur dans la poitrine, au repos ou à l’effort ?' },
      { id: 'med.faint', type: 'yn', label: 'As-tu perdu connaissance, ou perdu l’équilibre à cause d’un vertige, ces 12 derniers mois ?' },
      { id: 'med.palp', type: 'yn', label: 'Palpitations, ou essoufflement anormal pour l’effort fourni ?' },
      { id: 'med.chronic', type: 'yn', label: 'Une autre maladie chronique (diabète, maladie respiratoire, rénale…) ?' },
      { id: 'med.family', type: 'yn', label: 'Mort subite ou maladie cardiaque avant 50 ans chez un parent proche ?' },
      { id: 'med.meds', type: 'yn', label: 'Prends-tu des médicaments sur ordonnance pour une maladie chronique ?' },
      { id: 'med.beta', type: 'yn', label: 'Un bêtabloquant, ou un autre médicament qui ralentit le cœur ?', help: 'Ta fréquence cardiaque ne reflète alors plus ton effort : le plan se guide à l’allure et aux sensations.' },
      { id: 'med.asthma', type: 'yn', label: 'De l’asthme, ou une gêne pour respirer à l’effort ?' },
      { id: 'med.bone', type: 'yn', label: 'Un problème d’os, d’articulation ou de muscle qui pourrait s’aggraver en courant ?' },
      { id: 'med.ok', type: 'yn', label: 'Un médecin t’a-t-il donné son accord pour le sport intense ?', show: (a) => MED_KEYS.some((k) => yes(a, k)) },
    ] },
  { id: 'inj', title: 'Blessures', intro: 'Une blessure dans l’année est le facteur de risque le mieux établi chez les coureurs. Le plan en tient compte pour la progression et le renforcement.', src: ['vanpoppel2021', 'ostrc2020'],
    qs: [
      { id: 'inj.list', type: 'injuries', label: 'Blessures de course des 2 dernières années', help: 'Ajoute-les une par une : où, quand, combien de semaines d’arrêt.' },
      { id: 'inj.pain', type: 'scale', min: 0, max: 10, label: 'Douleur ou gêne en courant en ce moment', help: '0 = aucune, 10 = impossible de courir.' },
      { id: 'inj.painZone', type: 'one', opts: ZONES, label: 'Où ?', show: (a) => (n(a, 'inj.pain') ?? 0) > 0 },
      { id: 'inj.painLimits', type: 'yn', label: 'Cette douleur te fait-elle réduire ou arrêter tes sorties ?', show: (a) => (n(a, 'inj.pain') ?? 0) > 0 },
    ] },
  { id: 'hist', title: 'Historique sportif', intro: 'Les débutants et ceux qui reprennent se blessent plus souvent : la progression est plus douce pour eux.', src: ['vanpoppel2021', 'nielsen2014'],
    qs: [
      { id: 'hist.years', type: 'one', label: 'Depuis combien de temps cours-tu régulièrement ?', opts: [['0', 'Moins d’un an'], ['1', '1 à 3 ans'], ['3', '3 à 10 ans'], ['10', 'Plus de 10 ans']] },
      { id: 'hist.returning', type: 'yn', label: 'Reprends-tu après une pause de plus de 3 mois ?' },
      { id: 'hist.maxKm', type: 'num', unit: 'km', min: 0, max: 300, label: 'Plus gros volume par semaine tenu plusieurs semaines' },
      { id: 'hist.other', type: 'many', label: 'Autres sports pratiqués', opts: [['velo', 'Vélo'], ['natation', 'Natation'], ['collectif', 'Sport collectif'], ['salle', 'Salle, musculation'], ['ski', 'Ski de fond'], ['randonnee', 'Randonnée'], ['autre', 'Autre']] },
      { id: 'hist.otherH', type: 'num', unit: 'h', min: 0, max: 30, step: 0.5, label: 'Heures par semaine de ces autres sports', show: (a) => arr(a, 'hist.other').length > 0 },
    ] },
  { id: 'life', title: 'Emploi du temps et vie quotidienne', intro: 'Le plan place les séances sur tes vrais créneaux, et tient compte de la fatigue de ta vie hors course.', src: ['milewski2014'],
    qs: [
      { id: 'life.days', type: 'days', label: 'Jours où tu peux courir' },
      { id: 'life.maxWeek', type: 'num', unit: 'min', min: 15, max: 300, step: 5, label: 'Temps maximum pour courir un jour de semaine' },
      { id: 'life.maxWeekend', type: 'num', unit: 'min', min: 15, max: 400, step: 5, label: 'Temps maximum le week-end' },
      { id: 'life.longDay', type: 'one', opts: DAYS, label: 'Jour préféré pour la sortie longue' },
      { id: 'life.when', type: 'one', label: 'Moment habituel', opts: [['matin', 'Matin'], ['midi', 'Midi'], ['soir', 'Soir'], ['variable', 'Variable']] },
      { id: 'life.job', type: 'one', label: 'Ton métier', opts: [['assis', 'Surtout assis'], ['debout', 'Debout, en mouvement'], ['physique', 'Physique (port de charges…)'], ['sans', 'Sans emploi, études, retraite']] },
      { id: 'life.jobTitle', type: 'text', label: 'Lequel ? (facultatif)' },
      { id: 'life.night', type: 'yn', label: 'Travail de nuit ou en horaires décalés ?' },
      { id: 'life.travel', type: 'yn', label: 'Déplacements professionnels fréquents ?' },
      { id: 'life.commute', type: 'num', unit: 'min', min: 0, max: 240, step: 5, label: 'Trajets à pied ou à vélo, minutes par jour' },
      { id: 'life.stress', type: 'scale', min: 1, max: 5, label: 'Niveau de stress en ce moment', help: '1 = serein, 5 = très stressé.' },
      { id: 'life.kids', type: 'yn', label: 'Jeunes enfants, ou nuits souvent coupées ?' },
      { id: 'life.off', type: 'ranges', label: 'Périodes sans course prévues (vacances, voyages)' },
    ] },
  { id: 'sleep', title: 'Sommeil', intro: 'Dormir moins de 8 h est associé à environ 1,7 fois plus de blessures chez les jeunes sportifs. Si ta montre ne mesure pas le sommeil, ces réponses la remplacent.', src: ['milewski2014'],
    qs: [
      { id: 'sleep.hours', type: 'num', unit: 'h', min: 3, max: 12, step: 0.5, label: 'Heures de sommeil par nuit, en moyenne' },
      { id: 'sleep.quality', type: 'scale', min: 1, max: 5, label: 'Qualité de ton sommeil', help: '1 = mauvaise, 5 = excellente.' },
    ] },
  { id: 'energy', title: 'Énergie et alimentation', intro: 'Manquer d’énergie pour l’entraînement fragilise les os, l’immunité et la progression (déficience énergétique relative, ou REDs). Ces questions repèrent les signaux, sans compter les calories.', src: ['reds2023', 'leafq2014'],
    qs: [
      { id: 'en.fatigue', type: 'yn', label: 'Fatigue persistante, même après des jours calmes ?' },
      { id: 'en.boneInj', type: 'yn', label: 'As-tu déjà eu une fracture de fatigue ?' },
      { id: 'en.ill', type: 'yn', label: 'Souvent malade ces derniers mois (rhumes, infections) ?' },
      { id: 'en.weightLoss', type: 'yn', label: 'Perte de poids non voulue ces derniers mois ?' },
      { id: 'en.gi', type: 'yn', label: 'Troubles digestifs fréquents pendant ou après l’effort ?' },
      { id: 'en.iron', type: 'yn', label: 'Carence en fer ou anémie connue ?' },
      { id: 'en.diet', type: 'one', label: 'Ton alimentation', opts: [['omni', 'Omnivore'], ['flexi', 'Peu de viande'], ['vege', 'Végétarienne'], ['vegan', 'Végétalienne'], ['autre', 'Autre régime']] },
      { id: 'en.meals', type: 'num', min: 1, max: 8, label: 'Repas et collations par jour' },
      { id: 'en.pre', type: 'one', label: 'Avant une séance dure ou une sortie longue', opts: [['repas', 'Repas 2 à 3 h avant'], ['collation', 'Collation 30 à 60 min avant'], ['jeun', 'À jeun']] },
      { id: 'en.fuel', type: 'one', label: 'Pendant les sorties de plus de 90 min', opts: [['oui', 'Je prends gels ou boisson sucrée'], ['parfois', 'Parfois'], ['non', 'Rien']] },
      { id: 'en.carbs', type: 'one', label: 'Les jours de séance dure, des féculents à chaque repas ?', opts: [['toujours', 'Toujours'], ['parfois', 'Parfois'], ['rarement', 'Rarement']] },
      { id: 'en.protein', type: 'one', label: 'Une source de protéines à chaque repas ?', opts: [['toujours', 'Toujours'], ['parfois', 'Parfois'], ['rarement', 'Rarement']] },
      { id: 'en.water', type: 'one', label: 'Tu bois pendant les sorties par temps chaud ?', opts: [['oui', 'Oui'], ['parfois', 'Parfois'], ['non', 'Non']] },
      { id: 'en.supp', type: 'many', label: 'Compléments', opts: [['fer', 'Fer'], ['vitd', 'Vitamine D'], ['creatine', 'Créatine'], ['cafeine', 'Caféine'], ['proteine', 'Protéines en poudre'], ['autre', 'Autre']] },
      { id: 'en.coffee', type: 'num', min: 0, max: 15, label: 'Cafés par jour' },
      { id: 'en.alcohol', type: 'num', min: 0, max: 50, label: 'Verres d’alcool par semaine' },
    ] },
  { id: 'cycle', title: 'Cycle menstruel', intro: 'L’effet du cycle sur la performance est faible et varie d’une femme à l’autre : pas de plan générique selon les phases. Le plan raccourcit seulement les jours que tu signales difficiles.', src: ['mcnulty2020', 'reds2023'],
    show: (_a, w) => w.sex === 'F',
    qs: [
      { id: 'cy.type', type: 'one', label: 'Ton cycle', opts: [['regulier', 'Régulier'], ['irregulier', 'Irrégulier'], ['hormonal', 'Contraception hormonale'], ['aucun', 'Pas de règles']] },
      { id: 'cy.amen', type: 'yn', label: 'Plus de 3 mois sans règles, hors grossesse et contraception ?', show: (a) => s(a, 'cy.type') !== 'hormonal' },
      { id: 'cy.last', type: 'date', label: 'Premier jour de tes dernières règles', show: (a) => ['regulier', 'irregulier'].includes(s(a, 'cy.type')) },
      { id: 'cy.len', type: 'num', unit: 'jours', min: 20, max: 45, label: 'Durée habituelle du cycle', show: (a) => s(a, 'cy.type') === 'regulier' },
      { id: 'cy.hard', type: 'many', label: 'Jours souvent difficiles', show: (a) => s(a, 'cy.type') === 'regulier',
        opts: [['pre', '2 jours avant les règles'], ['1', '1er jour'], ['2', '2e jour'], ['3', '3e jour']] },
    ] },
  { id: 'gear', title: 'Matériel et terrain', intro: 'Pour choisir des séances que tu peux faire là où tu cours, et le matériel du renforcement.', src: [],
    qs: [
      { id: 'gear.access', type: 'many', label: 'Tu as accès à', opts: [['piste', 'Une piste'], ['tapis', 'Un tapis de course'], ['cotes', 'Des côtes'], ['salle', 'Une salle de musculation'], ['halteres', 'Des haltères']] },
      { id: 'gear.surface', type: 'one', label: 'Surface habituelle', opts: [['route', 'Route'], ['chemins', 'Chemins'], ['mixte', 'Mélange']] },
      { id: 'gear.shoesDate', type: 'date', label: 'Mise en service de tes chaussures actuelles' },
    ] },
  { id: 'goal', title: 'Objectif et contexte', intro: 'Ce qui compte pour toi oriente l’intensité du plan.', src: [],
    qs: [
      { id: 'goal.sport', type: 'one', label: 'Ton sport principal', opts: [['coureur', 'Course à pied'], ['triathlete', 'Triathlon'], ['cycliste', 'Vélo'], ['nageur', 'Natation']] },
      { id: 'goal.focus', type: 'one', label: 'Ce qui compte le plus', opts: [['chrono', 'Un chrono'], ['plaisir', 'Le plaisir'], ['sante', 'La santé'], ['poids', 'Perdre du poids'], ['defis', 'Les défis entre amis']] },
      { id: 'goal.motivation', type: 'scale', min: 1, max: 5, label: 'Motivation en ce moment', help: '1 = au plus bas, 5 = à fond.' },
      { id: 'goal.notes', type: 'text', label: 'Autre chose que ton coach devrait savoir ?' },
    ] },
];

/* ------------------------------------------------------------------ effets */
export interface Injury { zone: string; month: string; weeks: number; healed: boolean }
export interface Range { from: string; to: string }
export interface Flag { level: 'medical' | 'warn' | 'info'; parts: Part[]; src: string[] }
export interface Effects {
  flags: Flag[];
  ramp: number | null; rampWhy: string[];            // hausse maximale du volume d'une semaine à l'autre
  medical: boolean; hrUnreliable: boolean; asthma: boolean;
  days: number[] | null; maxWeek: number | null; maxWeekend: number | null; longDay: number | null;
  pain: number; painZone: string | null; painActive: boolean;
  cautious: boolean; cautiousWhy: string[];
  focus: string[];                                     // zones à renforcer en priorité
  off: Range[]; noHills: boolean; oneQuality: boolean; fuelTip: boolean;
  cycleHard: string[];                                 // dates AAAA-MM-JJ à alléger
  shoesSince: string | null;
}
const DAY = 86400e3;
const key = (t: number) => new Date(t).toISOString().slice(0, 10);
/** Réponses du point hebdomadaire OSTRC : participation, volume, performance, douleur (0, 8/6, 13/17, 25). */
export interface Check { at: number; q: [number, number, number, number] }
export const substantial = (c: Check) => c.q[0] >= 25 || c.q[1] >= 13 || c.q[2] >= 13;

export function effectsOf(a: Answers, w: Who, today: number, checks: Check[] = []): Effects {
  const f: Flag[] = []; const rampWhy: string[] = []; const cautiousWhy: string[] = [];
  const medYes = MED_KEYS.some((k) => yes(a, k));
  const acute = yes(a, 'med.chest') || yes(a, 'med.faint');
  if (acute) f.push({ level: 'medical', parts: ['Douleur dans la poitrine ou malaise : consulte un médecin avant toute séance intense.', 'Si ça arrive pendant une sortie, arrête-toi et appelle les secours (112).'], src: ['parq'] });
  else if (medYes && !yes(a, 'med.ok')) f.push({ level: 'medical', parts: ['Tu as répondu « oui » à une question de santé : demande l’avis d’un médecin avant les séances intenses.', 'Elles sont marquées dans le plan.'], src: ['parq'] });
  const medical = (medYes && !yes(a, 'med.ok')) || acute;

  // blessures
  const inj = arr<Injury>(a, 'inj.list').filter((x) => x && x.zone);
  const recent = inj.filter((x) => { const t = Date.parse((x.month || '') + '-01'); return isFinite(t) && today - t < 365 * DAY; });
  const open = inj.filter((x) => !x.healed);
  if (recent.length) rampWhy.push('blessure dans l’année');
  if (open.length) f.push({ level: 'warn', parts: ['Blessure pas encore guérie :', { b: open.map((x) => (ZONES.find((z) => z[0] === x.zone) || ['', x.zone])[1]).join(', ') }, '. Reprends progressivement, et sans douleur.'], src: ['vanpoppel2021'] });
  let pain = n(a, 'inj.pain') ?? 0; let painZone = s(a, 'inj.painZone') || null;
  const lastCheck = checks.filter((c) => today - c.at < 8 * DAY).sort((x, y) => y.at - x.at)[0];
  const checkBad = !!lastCheck && substantial(lastCheck);
  const painActive = pain >= 4 || yes(a, 'inj.painLimits') || checkBad;
  if (checkBad && pain < 4) pain = Math.max(pain, 4);
  if (painActive) f.push({ level: 'warn', parts: ['Douleur qui limite ta course : les séances dures de la semaine deviennent des footings faciles.', 'Si elle dure plus de 2 semaines, consulte un médecin ou un kiné.'], src: ['ostrc2020'] });

  // historique
  const years = s(a, 'hist.years');
  if (years === '0') rampWhy.push('moins d’un an de course');
  if (yes(a, 'hist.returning')) rampWhy.push('reprise après une pause');

  // énergie (REDs)
  const reds = ['en.fatigue', 'en.boneInj', 'en.ill', 'en.weightLoss'].filter((k) => yes(a, k)).length + (yes(a, 'cy.amen') ? 2 : 0);
  let ramp: number | null = rampWhy.length ? 0.05 : null;
  if (reds >= 2) {
    f.push({ level: 'medical', parts: ['Plusieurs signaux de manque d’énergie (fatigue, os, infections, poids ou cycle) : fais un bilan chez ton médecin (fer, vitamine D, os).', 'En attendant, le plan n’augmente plus le volume.'], src: ['reds2023', 'leafq2014'] });
    ramp = 0; rampWhy.push('signaux de manque d’énergie');
  }
  if (yes(a, 'en.iron')) f.push({ level: 'info', parts: ['Carence en fer connue : un contrôle sanguin tous les 3 à 6 mois est utile chez les coureurs d’endurance.'], src: ['reds2023'] });

  // vie quotidienne et sommeil
  const sh = n(a, 'sleep.hours');
  if (sh != null && sh < 7) cautiousWhy.push(`${String(sh).replace('.', ',')} h de sommeil`);
  if ((n(a, 'sleep.quality') ?? 5) <= 2) cautiousWhy.push('sommeil de mauvaise qualité');
  if ((n(a, 'life.stress') ?? 0) >= 4) cautiousWhy.push('stress élevé');
  if (yes(a, 'life.night')) cautiousWhy.push('travail de nuit');
  if (yes(a, 'life.kids')) cautiousWhy.push('nuits coupées');
  if (s(a, 'life.job') === 'physique') cautiousWhy.push('métier physique');
  if ((n(a, 'life.commute') ?? 0) >= 45) cautiousWhy.push('trajets actifs quotidiens');
  if ((n(a, 'hist.otherH') ?? 0) >= 4) cautiousWhy.push('autres sports');
  if (yes(a, 'life.night')) f.push({ level: 'info', parts: ['Après une nuit de travail, fais le footing prévu plutôt qu’une séance dure.'], src: ['milewski2014'] });

  const days = arr(a, 'life.days').map(Number).filter((d) => d >= 0 && d <= 6);
  const ld = s(a, 'life.longDay');
  // chaussures
  const sd = s(a, 'gear.shoesDate');
  const access = arr(a, 'gear.access');
  const focus = [...new Set([...recent.map((x) => x.zone), ...(painZone ? [painZone] : [])])];
  // cycle : jours difficiles des 3 prochains cycles
  const cycleHard: string[] = [];
  const last = Date.parse(s(a, 'cy.last')); const len = n(a, 'cy.len') ?? 28; const hard = arr(a, 'cy.hard');
  if (w.sex === 'F' && isFinite(last) && hard.length && s(a, 'cy.type') === 'regulier') {
    for (let c = 0; c < 6; c++) {
      const start = last + c * len * DAY;
      for (const h of hard) { const offs = h === 'pre' ? [-2, -1] : [+h - 1]; for (const o of offs) { const t = start + o * DAY; if (t >= today - DAY && t < today + 70 * DAY) cycleHard.push(key(t)); } }
    }
  }
  const focusGoal = s(a, 'goal.focus');
  return {
    flags: f, ramp, rampWhy, medical, hrUnreliable: yes(a, 'med.beta'), asthma: yes(a, 'med.asthma'),
    days: days.length ? [...new Set(days)].sort() : null, maxWeek: n(a, 'life.maxWeek'), maxWeekend: n(a, 'life.maxWeekend'), longDay: ld !== '' && isFinite(+ld) ? +ld : null,
    pain, painZone, painActive, cautious: cautiousWhy.length > 0, cautiousWhy, focus,
    off: arr<Range>(a, 'life.off').filter((r) => r && r.from && r.to), noHills: access.length > 0 && !access.includes('cotes') && !access.includes('tapis'),
    oneQuality: focusGoal === 'plaisir' || focusGoal === 'sante', fuelTip: s(a, 'en.fuel') === 'non' || s(a, 'en.pre') === 'jeun',
    cycleHard: [...new Set(cycleHard)], shoesSince: sd || null,
  };
}

/* ------------------------------------------------------------------ application au plan */
const r1 = (x: number) => Math.round(x * 10) / 10;
const kmTxt = (x: number) => String(r1(x)).replace('.', ',');
const setKm = (d: PlanDay, km: number) => { d.km = r1(km); d.det = d.det.replace(/^([\d.,]+) km/, () => `${kmTxt(d.km)} km`); };
const easy = (km: number, why = 'facile, en aisance respiratoire'): PlanDay => ({ k: 'E', title: 'Footing', det: `${kmTxt(km)} km ${why}`, km: r1(km), z: 'Z1–Z2' });
const isBuild = (w: PlanWeek) => ['développement', 'spécifique', 'entretien'].includes(w.phase) && !w.deload;
/** Allure moyenne prévue (s/km) d'une séance, pour estimer sa durée. */
const paceOf = (d: PlanDay, w: PlanWeek) => { const e = (w.pc.E[0] + w.pc.E[1]) / 2; return d.k === 'Q' ? (e + w.pc.T) / 2 : d.k === 'R' ? w.pc.T : e; };

export function applyAnamnesis(plan0: Plan, E: Effects, today: number): { plan: Plan; log: LogEntry[] } {
  const plan: Plan = structuredClone(plan0); const log: LogEntry[] = [];
  const t0 = Math.floor(today / DAY) * DAY; const tk = key(t0);
  // plan multisport (natation, vélo) : les règles qui recalculent des kilomètres de course ne s'appliquent pas
  const multi = !!(plan as { multi?: boolean }).multi;
  const text = (p: Part[]) => p.map((x) => (typeof x === 'string' ? x : x.b)).join(' ');
  const note = (d: PlanDay | null, date: string, parts: Part[], src: string[], from?: PlanDay) => {
    if (d) (d.adj ||= []).push({ rule: 'bilan', reason: text(parts), parts, src, from: from && { title: from.title, km: from.km, det: from.det } });
    log.push({ date, rule: 'bilan', reason: text(parts), parts, src });
  };
  const W = plan.W;

  // 1. périodes sans course
  if (E.off.length) {
    let nOff = 0;
    for (const w of W) w.days.forEach((d, i) => { const k = key(w.t + i * DAY); if (d.k !== 'X' && E.off.some((r) => k >= r.from && k <= r.to)) { w.days[i] = { k: 'X', title: 'Indisponible', det: 'Période sans course que tu as indiquée.', km: 0, z: '', min: 0 } as PlanDay; nOff++; } });
    if (nOff) note(null, tk, [`${nOff} séance${nOff > 1 ? 's' : ''} retirée${nOff > 1 ? 's' : ''} pendant tes périodes sans course.`], []);
  }

  // 2. jours disponibles et sortie longue
  if (E.days && E.days.length) {
    const ok = new Set(E.days); let moved = 0, dropped = 0;
    for (const w of W) {
      if (w.phase === 'course') continue;
      const acts = w.days.map((d, i) => ({ d, i })).filter((x) => x.d.k !== 'X');
      const longDay = E.longDay != null && ok.has(E.longDay) ? E.longDay : null;
      const longOk = acts.every((x) => x.d.k !== 'L' || longDay == null || x.i === longDay);
      if (acts.every((x) => ok.has(x.i)) && longOk) continue;
      const rank = (d: PlanDay) => (d.k === 'L' ? 0 : d.k === 'R' ? 0 : d.k === 'Q' ? 1 : 2);
      const sessions = acts.map((x) => x.d).sort((a, b) => rank(a) - rank(b));
      const days: (PlanDay | null)[] = Array(7).fill(null);
      const free = (i: number) => ok.has(i) && !days[i];
      const hardNear = (i: number) => days.some((d, j) => d && (d.k === 'Q' || d.k === 'L') && Math.abs(i - j) < 2);
      for (const d of sessions) {
        let slot = -1;
        if (d.k === 'L') slot = longDay != null && free(longDay) ? longDay : [6, 5, 4, 3, 2, 1, 0].find(free) ?? -1;
        else if (d.k === 'Q') slot = [1, 3, 2, 4, 0, 5, 6].find((i) => free(i) && !hardNear(i)) ?? [1, 3, 2, 4, 0, 5, 6].find(free) ?? -1;
        else slot = [2, 4, 0, 5, 3, 1, 6].find(free) ?? -1;
        if (slot >= 0) days[slot] = d; else dropped++;
      }
      days.forEach((d, i) => { if (d && w.days[i] !== d) moved++; });
      w.days = days.map((d) => d || { k: 'X', title: 'Repos', det: '', km: 0, z: '', min: 0 } as PlanDay);
    }
    if (moved || dropped) note(null, tk, ['Séances placées sur tes jours disponibles' + (E.longDay != null ? ', sortie longue le jour choisi' : '') + '.', ...(dropped ? [`${dropped} footing${dropped > 1 ? 's' : ''} en trop retiré${dropped > 1 ? 's' : ''} : pas assez de jours libres.`] : [])], []);
  }

  // 3. durée maximale par jour
  if (!multi && (E.maxWeek || E.maxWeekend)) {
    let cut = 0;
    for (const w of W) w.days.forEach((d, i) => {
      if (d.k !== 'E' && d.k !== 'L') return; const max = i >= 5 ? E.maxWeekend : E.maxWeek; if (!max) return;
      const min = (d.km * paceOf(d, w)) / 60; if (min > max * 1.03) { const from = { ...d }; setKm(d, (d.km * max) / min); cut++; if (w.t + i * DAY >= t0 && w.t + i * DAY < t0 + 14 * DAY) (d.adj ||= []).push({ rule: 'bilan', reason: `Raccourcie à ${max} min, ton temps disponible ce jour-là.`, parts: [`Raccourcie à ${max} min, ton temps disponible ce jour-là.`], src: [], from }); }
    });
    if (cut) note(null, tk, [`${cut} sortie${cut > 1 ? 's' : ''} raccourcie${cut > 1 ? 's' : ''} pour tenir dans ton temps disponible.`], []);
  }

  // 4. progression du volume plafonnée
  if (!multi && E.ramp != null) {
    let ref = 0, n = 0;
    for (const w of W) {
      const tot = w.days.reduce((s, d) => s + d.km + (d.dbl || 0), 0);
      if (!isBuild(w)) { if (!ref) ref = tot; continue; }
      if (ref && tot > ref * (1 + E.ramp)) {
        const target = ref * (1 + E.ramp); const easyKm = w.days.filter((d) => d.k === 'E' || d.k === 'L').reduce((s, d) => s + d.km, 0);
        const f = Math.max(0.5, 1 - (tot - target) / Math.max(1, easyKm));
        w.days.forEach((d) => { if (d.k === 'E' || d.k === 'L') setKm(d, d.km * f); }); n++;
        // volume maintenu (signaux de manque d'énergie) : la référence ne monte jamais ; sinon elle suit le volume atteint
        if (E.ramp > 0) ref = w.days.reduce((s, d) => s + d.km + (d.dbl || 0), 0);
      } else if (E.ramp > 0 || !ref) ref = Math.max(ref, tot);
    }
    if (n) note(null, tk, [E.ramp === 0 ? 'Volume maintenu au niveau actuel' : 'Progression du volume limitée à 5 % par semaine', 'pour :', ...E.rampWhy.map((x, i) => (i < E.rampWhy.length - 1 ? x + ',' : x + '.')), 'Les hausses brutales de volume sont associées à plus de blessures.'], ['nielsen2014', 'vanpoppel2021']);
  }

  // 5. une seule séance dure par semaine (plaisir, santé)
  if (!multi && E.oneQuality) {
    let n = 0;
    for (const w of W) { const q = w.days.map((d, i) => ({ d, i })).filter((x) => x.d.k === 'Q'); for (const x of q.slice(1)) { w.days[x.i] = { ...easy(Math.max(5, x.d.km * 0.9), 'facile + 6 lignes droites de 20 s'), strength: x.d.strength }; n++; } }
    if (n) note(null, tk, ['Une seule séance dure par semaine : tu cours d’abord pour le plaisir ou la santé.', 'La deuxième devient un footing avec lignes droites.'], ['seiler2010']);
  }

  // 6. pas de côtes ni de tapis
  if (E.noHills) for (const w of W) w.days.forEach((d) => { if (/côte/.test(d.title)) { d.title = 'Footing + accélérations'; d.det = d.det.replace(/8 × 20 s en côte raide à fond contrôlé, retour en marchant/, '8 × 20 s vite sur le plat ou dans des escaliers, retour en marchant'); } });

  // 7. fréquence cardiaque non fiable, asthme, accord médical, ravitaillement
  for (const w of W) w.days.forEach((d) => {
    if (E.hrUnreliable) d.det = d.det.replace(/, FC < \d+/g, ', en aisance respiratoire (effort 3 à 4 sur 10)');
    const add = (x: string) => { (d.notes ||= []).includes(x) || d.notes!.push(x); };
    if (d.k === 'Q' && E.asthma) add('Échauffement allongé de 5 min (asthme d’effort).');
    if (d.k === 'Q' && E.medical) add('Seulement avec l’accord de ton médecin.');
    if (d.k === 'L' && E.fuelTip && (d.km * paceOf(d, w)) / 60 > 90) add('Mange 2 à 3 h avant et emporte de quoi te ravitailler (30 à 60 g de glucides par heure).');
  });
  if (E.hrUnreliable) note(null, tk, ['Ton traitement ralentit le cœur : les footings se guident à l’aisance respiratoire, pas à la fréquence cardiaque.'], ['parq']);

  // 8. douleur : 7 jours sans séance dure
  if (E.painActive) {
    for (const w of W) w.days.forEach((d, i) => {
      const t = w.t + i * DAY; if (t < t0 || t >= t0 + 7 * DAY) return;
      if (multi) { if (d.k === 'Q' || d.k === 'L') note(d, key(t), ['Douleur signalée : fais cette séance en endurance facile, sans les blocs intenses.', 'Si la douleur dure plus de 2 semaines, consulte.'], ['ostrc2020']); return; }
      if (d.k === 'Q') { const from = { ...d }; w.days[i] = easy(Math.min(d.km * 0.7, 8), 'très facile, seulement si ça ne fait pas mal (sinon vélo ou natation)'); note(w.days[i], key(t), ['Douleur signalée : séance dure remplacée par un footing très facile.', 'Si la douleur dure plus de 2 semaines, consulte.'], ['ostrc2020'], from); }
      else if (d.k === 'L') { const from = { ...d }; setKm(d, d.km * 0.7); note(d, key(t), ['Douleur signalée : sortie longue réduite de 30 %.'], ['ostrc2020'], from); }
    });
  }

  // 9. jours du cycle signalés difficiles
  if (E.cycleHard.length) {
    for (const w of W) w.days.forEach((d, i) => {
      const t = w.t + i * DAY; if (multi || t < t0 || d.k !== 'Q' || !E.cycleHard.includes(key(t))) return;
      // échange avec un footing des 2 jours suivants, sinon footing
      const j = [i + 1, i + 2].find((x) => x < 7 && w.days[x].k === 'E' && !E.cycleHard.includes(key(w.t + x * DAY)));
      const from = { ...d };
      if (j != null) { const e = w.days[j]; w.days[j] = d; w.days[i] = e; note(w.days[j], key(w.t + j * DAY), ['Séance dure décalée : tu as signalé ce jour du cycle comme souvent difficile.'], ['mcnulty2020'], from); }
      else { w.days[i] = easy(Math.min(d.km, 8)); note(w.days[i], key(t), ['Jour du cycle signalé difficile : footing à la place de la séance dure.'], ['mcnulty2020'], from); }
    });
  }
  for (const w of W) w.total = w.days.reduce((s, d) => s + d.km + (d.dbl || 0), 0);
  return { plan, log };
}

/** Km parcourus avec les chaussures actuelles. */
export function shoeKm(E: Effects, runs: { date: number; km: number }[]) {
  if (!E.shoesSince) return null; const t = Date.parse(E.shoesSince); if (!isFinite(t)) return null;
  return Math.round(runs.filter((r) => r.date >= t).reduce((s, r) => s + r.km, 0));
}
/** Sections à montrer pour ce coureur, et part des questions visibles déjà répondues. */
export function visibleSections(a: Answers, w: Who) { return SECTIONS.filter((s) => !s.show || s.show(a, w)).map((s) => ({ ...s, qs: s.qs.filter((q) => !q.show || q.show(a, w)) })); }
export function completion(a: Answers, w: Who) {
  const qs = visibleSections(a, w).flatMap((s) => s.qs); const done = qs.filter((q) => a[q.id] !== undefined && a[q.id] !== '' && a[q.id] !== null);
  return qs.length ? done.length / qs.length : 0;
}
