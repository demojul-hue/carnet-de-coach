/* =====================================================================
   CHARGE D'UNE SÉANCE ET D'UNE SEMAINE (cahier du coach, lot 3, P1.3)
   Deux charges, parce que le cœur et les tendons ne récupèrent pas au même rythme (Bertelsen 2017) :
   - charge interne (cardio) : minutes × effort perçu prévu de chaque bloc, sur l'échelle 0–10 (session-RPE, Foster 2001) ;
   - charge mécanique (os, tendons) : km × coefficient de vitesse (la force d'impact croît avec la vitesse, Keller 1996),
     plus 1 km par 100 m de D+ (km-effort ITRA), et une charge excentrique pour les descentes (Vernillo 2017).
   Ce sont des ESTIMATIONS calculées sur le plan (effort prévu, pas ressenti) : la session-RPE est validée quand le coureur
   note sa séance ; la charge mécanique n'a pas d'étalon validé en course à pied (règle de terrain pour les coefficients).
   ===================================================================== */

export type Allures = { E: number[] | number; REC?: number; M?: number; T?: number; I?: number; R?: number; K3?: number; K5?: number; K10?: number };
/** Effort perçu prévu (0–10) par allure. Footing 3, sortie longue 3,5 (fatigue de la durée), seuil 6, VMA 8, vitesse 9. */
export const RPE: Record<string, number> = { REC: 2, E: 3, M: 5, K10: 6, T: 6, fart: 5, K5: 7, I: 8, K3: 8, hill: 8, R: 9 };
/** Coefficient mécanique par allure : 1 en footing, jusqu'à 1,5 en vitesse (règle de terrain d'après Keller 1996). */
export const MECA: Record<string, number> = { REC: 1, E: 1, M: 1.15, fart: 1.15, K10: 1.2, T: 1.2, K5: 1.3, hill: 1.3, I: 1.35, K3: 1.4, R: 1.5 };
/** Allures comptées comme « temps intense » : seuil et au-dessus. */
const INTENSE = new Set(['T', 'K10', 'K5', 'I', 'K3', 'R', 'hill']);

export interface Charge {
  duree: number; distance: number; intensite: number;
  interne: number; meca: number; excentrique: number; denivele: { plus: number; moins: number };
  /** heures avant la prochaine séance dure (règle de terrain) */
  recuperation: number;
  /** minutes au seuil et au-dessus */
  intenseMin: number;
  dure: boolean;
}

type Seg = { k: string; km?: number; n?: number; t?: number; d?: number; p?: string; run?: number; walk?: number; rec?: { t?: number; d?: number; how?: string } | null };
export type Seance = { t?: string; f: string; km: number; sec?: number; dplus?: number; spec?: { seq: Seg[]; test?: unknown; dplus?: number; [k: string]: unknown } | null };

const allure = (A: Allures, p: string | undefined): number => {
  const E = Array.isArray(A.E) ? (A.E[0] + A.E[1]) / 2 : (A.E as number);
  if (!p || p === 'E') return E;
  if (p === 'fart') return (A.T as number) || E * 0.85;
  if (p === 'hill') return (A.I as number) || E * 0.8;
  const v = (A as Record<string, unknown>)[p]; return typeof v === 'number' ? v : E;
};

/** Charge estimée d'une séance du plan. */
export function chargeSeance(s: Seance, A: Allures): Charge {
  const vide: Charge = { duree: 0, distance: 0, intensite: 0, interne: 0, meca: 0, excentrique: 0, denivele: { plus: 0, moins: 0 }, recuperation: 0, intenseMin: 0, dure: false };
  if (!s || s.f === 'r') return vide;
  const E = allure(A, 'E'), REC = (A.REC as number) || E * 1.1;
  if (s.f === 'race' || !s.spec) {
    // course : effort presque maximal, d'autant plus soutenu que la course est courte
    const km = s.km || 0, min = (s.sec || km * E) / 60, r = km <= 5 ? 9 : km <= 10 ? 8.5 : km <= 21.1 ? 8 : 7.5;
    const dp = s.dplus || 0;
    return { duree: min, distance: km, intensite: r, interne: min * r, meca: km * 1.3 + dp / 100, excentrique: dp / 100, denivele: { plus: dp, moins: dp }, recuperation: 72, intenseMin: km <= 21.1 ? min : 0, dure: true };
  }
  const test = !!s.spec.test, long = s.f === 'l';
  let sec = 0, interne = 0, meca = 0, exc = 0, intense = 0;
  const add = (secs: number, km: number, p: string | undefined, r?: number, compte = true) => {
    const rpe = r ?? (test && p && p !== 'E' && p !== 'REC' ? 9 : (p === 'E' || !p) && long ? 3.5 : RPE[p || 'E'] ?? 3);
    sec += secs; interne += secs / 60 * rpe; meca += km * (MECA[p || 'E'] ?? 1.2);
    if (compte && p && INTENSE.has(p)) intense += secs / 60;
  };
  const descente = /Descentes/.test(s.t || '');
  for (const g of s.spec.seq) {
    if (g.k === 'drills') { add(300, 0, 'E', 3); continue; }
    if (g.k === 'strides') { const n = g.n || 0; add(n * 20, n * 20 / allure(A, 'R'), 'R', 6, false); /* lignes droites : trop courtes pour du travail intense */ add(n * 40, 0, 'REC', 1.5); continue; }
    if (g.k === 'walk') { const n = g.n || 0; add(n * (g.run || 0), n * (g.run || 0) / E, 'E'); add(n * (g.walk || 0), 0, 'REC', 1.5); continue; }
    if (g.k === 'rep') {
      const n = g.n || 0, pa = allure(A, g.p), one = g.t || ((g.d || 0) / 1000) * pa, km1 = g.d ? g.d / 1000 : one / pa;
      add(n * one, n * km1, g.p);
      if (descente) exc += n * km1 * 2;
      const rc = g.rec; if (rc && n > 1) {
        const rs = rc.how === 'descente' ? one * 1.3 : rc.t || (rc.how === 'marche' ? (rc.d || 0) * 0.75 : ((rc.d || 0) / 1000) * (REC + 30));
        const rk = rc.how === 'marche' ? 0 : rc.d ? rc.d / 1000 : rs / (REC + 30);
        add((n - 1) * rs, (n - 1) * rk, 'REC', rc.how === 'marche' ? 1.5 : 2);
        if (rc.how === 'descente') exc += (n - 1) * rk;
      }
      continue;
    }
    const km = g.km || 0; add(km * allure(A, g.p), km, g.p);
  }
  const dp = s.dplus || s.spec.dplus as number || 0;
  meca += dp / 100; exc += dp / 100;
  const min = sec / 60, hard = ['q', 'v'].includes(s.f) || test;
  const recup = long ? (min > 150 ? 72 : 24) : hard ? (/Côtes \d+ × \d+ s|Footing et/.test(s.t || '') ? 24 : 48) : intense > 0 ? 24 : 0;
  return { duree: Math.round(min), distance: s.km, intensite: Math.round(interne / Math.max(1, min) * 10) / 10, interne: Math.round(interne), meca: Math.round(meca * 10) / 10, excentrique: Math.round(exc * 10) / 10, denivele: { plus: dp, moins: dp }, recuperation: recup, intenseMin: Math.round(intense * 10) / 10, dure: hard };
}

/* —— autres sports (lot 3, P2.3) —— */
/** Heures par semaine : milieu de la tranche demandée à l'onboarding (0–1, 1–3, 3–6, 6–10, 10 h +). */
export const HEURES: Record<string, number> = { '0': 0.5, '1': 2, '3': 4.5, '6': 8, '10': 12 };
/** Charge mécanique pour la course, en km de footing par heure : nulle pour les sports portés (Millet 2009), forte pour
 * les sports à sprints, sauts et changements de direction (règle de terrain). */
export const IMPACT: Record<string, number> = { velo: 0, natation: 0, triathlon: 0, yoga: 0, muscu: 0, skidefond: 1, rando: 2, raquette: 2, combat: 3, collectif: 4 };
export const SPORTS_IMPACT = new Set(['collectif', 'combat']);
export interface Autres { heures: number; interne: number; meca: number; impact: boolean; endurance: boolean }
/** Charge des autres sports : effort moyen 4 sur 10 (intensité inconnue : estimation prudente, Foster 2001). */
/** `h` = tranche d'heures de sport de l'onboarding, course comprise (« Heures de sport par semaine · course comprise ») :
 *  les heures de course (`heuresCourse`, estimées depuis le volume actuel) en sont retirées. */
export function chargeAutres(sports: string[] | undefined, h: string | undefined, heuresCourse = 0): Autres {
  const sp = (sports || []).filter((x) => x && x !== 'aucun' && x in IMPACT);
  const vide = { heures: 0, interne: 0, meca: 0, impact: false, endurance: false };
  if (!sp.length || h == null || !(h in HEURES)) return vide;
  const heures = Math.max(0, Math.round((HEURES[h] - heuresCourse) * 2) / 2), imp = sp.reduce((a, x) => a + IMPACT[x], 0) / sp.length;
  return { heures, interne: Math.round(heures * 60 * 4), meca: Math.round(heures * imp * 10) / 10, impact: sp.some((x) => SPORTS_IMPACT.has(x)), endurance: sp.some((x) => ['velo', 'natation', 'triathlon', 'skidefond', 'rando', 'raquette'].includes(x)) };
}

export interface ChargeSemaine { interne: number; meca: number; excentrique: number; intenseMin: number; dures: number; course: { interne: number; meca: number }; autres: { interne: number; meca: number } }
/** Charge d'une semaine : séances (footings du matin compris) + autres sports. */
export function chargeSemaine(days: Seance[], A: Allures, doubles: [number, Seance][] = [], autres?: Autres): ChargeSemaine {
  const all = [...days, ...doubles.map(([, s]) => s)].map((s) => chargeSeance(s, A));
  const ci = all.reduce((a, c) => a + c.interne, 0), cm = all.reduce((a, c) => a + c.meca, 0);
  const ai = autres ? autres.interne : 0, am = autres ? autres.meca : 0;
  return {
    interne: Math.round(ci + ai), meca: Math.round((cm + am) * 10) / 10, excentrique: Math.round(all.reduce((a, c) => a + c.excentrique, 0) * 10) / 10,
    intenseMin: Math.round(all.reduce((a, c) => a + c.intenseMin, 0) * 10) / 10, dures: days.filter((s) => s && ['q', 'v'].includes(s.f)).length,
    course: { interne: Math.round(ci), meca: Math.round(cm * 10) / 10 }, autres: { interne: ai, meca: am },
  };
}
