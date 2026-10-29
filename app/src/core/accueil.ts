// Les six cases de la page d'accueil. Mots simples (Fraîcheur, Forme de fond, Hausse de charge, Cœur au repos, Jambes, Niveau) ;
// les seuils de couleur de la fraîcheur et de la charge sont ceux de la page « Détails ». Les autres (forme de fond, jambes, niveau)
// sont des estimations du carnet. Une donnée absente donne une case grise avec « — », jamais un chiffre inventé.

export type Etat = 'ok' | 'warn' | 'bad' | 'none';
export interface Case {
  id: 'fraicheur' | 'forme' | 'charge' | 'coeur' | 'jambes' | 'niveau';
  titre: string; valeur: string; etat: Etat; dit: string; conseil: string;
  /** id de la carte correspondante dans la page Détails. */
  detail: string; src: string[];
  /** vrai quand le seuil de couleur est une estimation du carnet, pas une valeur publiée. */
  estime: boolean;
  /** position du point coloré sur la silhouette (viewBox 300 × 610). */
  point: [number, number];
}
export interface AccueilIn {
  vdot: number; tsb?: number | null; acwr?: number | null; ctl?: number | null; ctlPeak?: number | null;
  hrRest?: number | null; rhrDelta?: number | null; lv?: { vPb?: number | null } | null; lab?: { decNow?: number | null } | null;
}
export interface Fmt { n0: (v: number) => string; n1: (v: number) => string }

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
export const TEXTES: Record<string, Partial<Record<Etat, [string, string]>>> = {
  chargeBasse: { ok: ['Tu cours moins que d’habitude cette semaine.', 'Rien d’inquiétant si c’est voulu ; sinon reprends tranquillement.'] },
  fraicheur: {
    ok: ['Tu es frais : ton corps a récupéré.', 'Une séance normale te va bien.'],
    warn: ['Tu es fatigué, mais c’est cette fatigue qui fait progresser.', 'Garde les séances faciles faciles.'],
    bad: ['La fatigue est élevée.', 'Lève le pied quelques jours.'],
    none: ['Pas assez de sorties récentes pour le dire.', 'Quelques semaines de sorties suffisent.'],
  },
  forme: {
    ok: ['Tu es proche de ton meilleur niveau de l’année.', 'Continue sur ce rythme.'],
    warn: ['Un peu sous ton meilleur niveau de l’année.', 'Reprends la régularité, sans te rattraper d’un coup.'],
    bad: ['Nettement sous ton meilleur niveau de l’année.', 'Reconstruis doucement, semaine après semaine.'],
    none: ['Pas assez de sorties pour le dire.', 'Quelques semaines de sorties suffisent.'],
  },
  charge: {
    ok: ['Ta semaine ressemble à tes habitudes.', 'Tu peux continuer comme ça.'],
    warn: ['Tu as augmenté vite cette semaine.', 'Ajoute un jour facile avant la prochaine séance dure.'],
    bad: ['Grosse hausse cette semaine : prudence.', 'Allège les prochains jours.'],
    none: ['Pas assez de sorties pour comparer ta semaine.', 'Quelques semaines de sorties suffisent.'],
  },
  coeur: {
    ok: ['Ton cœur bat comme d’habitude au repos.', 'Rien à changer.'],
    warn: ['Ton cœur bat plus vite que d’habitude au repos.', 'Si tu te sens fatigué, prends une séance facile.'],
    bad: ['Ton cœur bat nettement plus vite que d’habitude au repos.', 'Repose-toi : c’est souvent un signe de fatigue ou de maladie.'],
    none: ['Il faut la fréquence de repos de ta montre pour comparer.', 'Connecte ta montre ou renseigne ton profil.'],
  },
  jambes: {
    ok: ['Tes jambes tiennent bien jusqu’au bout des sorties longues.', 'Rien à changer.'],
    warn: ['Tes jambes fatiguent un peu en fin de sortie longue.', 'Pars plus lentement et mange en route.'],
    bad: ['Tes jambes lâchent en fin de sortie longue.', 'Fais des sorties longues plus lentes et plus régulières.'],
    none: ['Il faut quelques sorties longues avec le cœur pour le dire.', 'Fais une sortie longue facile.'],
  },
  niveau: {
    ok: ['Tu es proche de ton meilleur niveau.', 'Tes allures du plan sont à jour.'],
    warn: ['Un peu sous ton meilleur niveau.', 'Le plan reste prudent sur les allures.'],
    bad: ['Nettement sous ton meilleur niveau.', 'Reprends doucement : le plan s’ajuste.'],
    none: ['Ton niveau est calculé sur tes meilleures sorties récentes.', 'Une course ou un effort soutenu l’affine.'],
  },
};

// seuils de couleur propres au carnet (la fraîcheur et la charge reprennent ceux de la page Détails)
const ESTIME = new Set<Case['id']>(['forme', 'coeur', 'jambes', 'niveau']);

export function casesAccueil(A: AccueilIn, f: Fmt): Case[] {
  const mk = (id: Case['id'], titre: string, valeur: string, etat: Etat, detail: string, src: string[], point: [number, number], basse = false): Case => {
    const t = (basse ? TEXTES.chargeBasse.ok : TEXTES[id][etat]) as [string, string];
    return ({ id, titre, valeur, etat, dit: t[0], conseil: t[1], detail, src, point, estime: ESTIME.has(id) });
  };
  const t = A.tsb, a = A.acwr;
  const etFra: Etat = !fin(t) ? 'none' : t >= -10 ? 'ok' : t >= -30 ? 'warn' : 'bad';
  const r = fin(A.ctl) && fin(A.ctlPeak) && A.ctlPeak > 0 ? A.ctl / A.ctlPeak : null;
  const etForme: Etat = r == null ? 'none' : r >= 0.9 ? 'ok' : r >= 0.75 ? 'warn' : 'bad';
  const etCharge: Etat = !fin(a) ? 'none' : a <= 1.3 ? 'ok' : a <= 1.5 ? 'warn' : 'bad';
  const d = A.rhrDelta;
  const etCoeur: Etat = !fin(A.hrRest) || !fin(d) ? 'none' : d >= 8 ? 'bad' : d >= 5 ? 'warn' : 'ok';
  const dec = A.lab?.decNow;
  const etJambes: Etat = !fin(dec) ? 'none' : dec < 0.05 ? 'ok' : dec < 0.08 ? 'warn' : 'bad';
  const pb = A.lv?.vPb;
  const q = fin(pb) && pb > 0 ? A.vdot / pb : null;
  const etNiveau: Etat = q == null ? 'none' : q >= 0.97 ? 'ok' : q >= 0.92 ? 'warn' : 'bad';
  return [
    mk('fraicheur', 'Fraîcheur', fin(t) ? (t >= 0 ? '+' : '') + f.n0(t) : '—', etFra, 'd-fraicheur', ['banister1991'], [150, 44]),
    mk('forme', 'Forme de fond', fin(A.ctl) ? f.n0(A.ctl) : '—', etForme, 'd-forme', ['banister1991', 'coggan'], [150, 272]),
    mk('charge', 'Hausse de charge', fin(a) ? f.n1(a) : '—', etCharge, 'd-charge', ['gabbett2016', 'impellizzeri2020'], [186, 590], etCharge === 'ok' && fin(a) && a < 0.8),
    mk('coeur', 'Cœur au repos', fin(A.hrRest) ? `${f.n0(A.hrRest)} bpm` : '—', etCoeur, 'd-coeur', ['buchheit2014'], [168, 178]),
    mk('jambes', 'Jambes', fin(dec) ? `${f.n1(dec * 100)} %` : '—', etJambes, 'd-jambes', ['maunder2021'], [175, 398]),
    mk('niveau', 'Niveau', f.n1(A.vdot), etNiveau, 'd-niveau', ['daniels', 'billat1996'], [116, 150]),
  ];
}

export interface Disponibles { tsb?: number | null; acwr?: number | null; hrv?: 'low' | 'ok' | 'high' | null; rhrDelta?: number | null }
/**
 * Les entrées de la page d'accueil. `R` vient de readinessFrom (adapt.ts), qui donne la fraîcheur du jour même ; l'accueil
 * garde celle de la veille (A.tsb), comme la page Détails. Le modèle de charge démarre à zéro : avant 42 jours de sorties,
 * un coureur régulier paraît fatigué à tort, donc ni verdict ni cases de charge.
 */
export function entreesAccueil(A: AccueilIn & { pmc?: unknown[] }, R: Disponibles): { accueil: AccueilIn; dispo: Disponibles } {
  const { pmc, ...rest } = A;
  const ok = (pmc?.length ?? 0) >= 42 && fin(R.tsb) && fin(A.tsb);
  const tsb = ok ? (A.tsb as number) : null, acwr = ok && fin(R.acwr) ? R.acwr : null;
  return {
    accueil: { ...rest, tsb, acwr, ctl: ok ? A.ctl ?? null : null, rhrDelta: R.rhrDelta ?? null },
    dispo: { tsb, acwr, hrv: R.hrv ?? null, rhrDelta: R.rhrDelta ?? null },
  };
}

export interface SeriesIn {
  pmc?: Array<{ ctl: number; tsb: number; load: number }>;
  wellness?: Array<{ date?: string; restingHr?: number | null }>;
  months?: Array<{ vd?: number | null }>;
}
/** Les petites courbes des cases : 60 derniers jours (fraîcheur, forme de fond, hausse de charge, cœur au repos), 12 derniers mois (niveau). `null` quand il n'y a pas assez de points. */
export function seriesAccueil(A: SeriesIn, n = 60): Record<Case['id'], number[] | null> {
  const ok = (v: number[]) => (v.length >= 5 && v.every(fin) ? v : null);
  const pmc = A.pmc ?? [];
  const last = <T,>(xs: T[], k = n) => xs.slice(-k);
  const charge: number[] = [];
  for (let i = Math.max(28, pmc.length - n); i < pmc.length; i++) {
    let a = 0, c = 0;
    for (let j = i - 27; j <= i; j++) { c += pmc[j].load; if (j > i - 7) a += pmc[j].load; }
    if (c > 0) charge.push(a / (c / 4));
  }
  const rhr = (A.wellness ?? []).filter((d) => fin(d.restingHr) && (d.restingHr as number) > 0).map((d) => d.restingHr as number);
  const vd = (A.months ?? []).map((m) => m.vd).filter(fin);
  return {
    fraicheur: pmc.length >= 10 ? ok(last(pmc).map((d) => d.tsb)) : null,
    forme: pmc.length >= 10 ? ok(last(pmc).map((d) => d.ctl)) : null,
    charge: ok(charge),
    coeur: ok(last(rhr)),
    jambes: null,
    niveau: ok(last(vd, 12)),
  };
}
