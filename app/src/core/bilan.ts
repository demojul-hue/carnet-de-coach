// Bilan complet de l'entraînement : toutes les sorties reçues relues d'un coup, pour trouver ce qui a pu freiner la
// progression, dire quoi mettre en place et projeter ce que cela pourrait donner. Module pur, testé dans app/test/bilan.test.ts.
// Proposition validée par judo le 20 déc. 2026 (Claude Doc « Bilan complet de l'entraînement : proposition »).
//
// 1. Qualité des données d'abord (règle de judo) : chaque sortie est classée jugeable ou non. L'allure ne se juge que si le
//    dénivelé a été reçu et que le parcours n'est pas vallonné (moins de 12 m/km) ; elle est ramenée au plat (0,34 s par
//    mètre de D+, Daniels, comme pour le niveau). Le cardio ne sert que s'il vient d'une ceinture.
// 2. Allures de référence de l'époque : le VDOT de chaque sortie est celui de la course, du chrono saisi ou du test le plus
//    récent avant elle (12 mois au plus), sinon le premier connu après, sinon le VDOT actuel ; allures du plan (engine.ts).
// 3. Erreurs E1 à E13 (voir chaque fonction) : un constat chiffré, les sorties ou semaines en cause, pourquoi ça freine,
//    l'action à mettre en place et sa source. Sous un minimum de données, l'erreur est « à confirmer » et n'entre pas dans
//    la projection.
// 4. Projection : modèle impulsion-réponse de Banister (Banister 1991 ; Morton 1990) calé sur tes propres semaines et tes
//    VDOT passés quand il y a assez de points, sinon repères publiés (Daniels pour les arrêts, Muñoz 2014 pour la
//    répartition des intensités). Toujours une fourchette, toujours une estimation.
// Les seuils (12 m/km, 1,5 × la charge, 30 % des footings…) sont des règles de terrain, dites comme telles à l'écran.

import { pacesOf, vdotOf, timeOf, predict, fvdotPause } from './engine.ts';
import { typeDe } from './qualite.ts';
import { decouper } from './blocs.ts';
import type { RunQ } from './qualite.ts';

const DAY = 864e5, WEEK = 7 * DAY;
/** coût d'un mètre de D+ en secondes (Daniels ; même repère que core/niveausources.ts) */
const D_PLUS_S = (13.5 - 8) / 16.09;
const COURSE_RE = /\bcourse\b(?! ?(à|a) pied)|race|semi|marathon|\b(5|10|15|20) ?km\b|parkrun|chrono|10k|5k|\bcross\b/i;

export interface RunB extends RunQ { date: number; race?: boolean; outlier?: boolean; src?: string; hasStream?: boolean }
export interface PointV { date: number; vdot: number; label: string }
export interface EntreeBilan {
  now: number; runs: RunB[];
  /** chronos saisis et tests d'effort (VDOT déjà calculé) */
  points?: PointV[];
  /** VDOT actuel (Progrès › Niveau) : point de départ de la projection */
  vdotActuel: number | null;
  /** la montre a-t-elle enregistré quelque chose entre a et b ? (nuit mesurée, autre sport) */
  preuve?: (a: number, b: number) => boolean;
  /** autres sports (vélo, natation…) : une pause couverte par 1 h par semaine ou plus compte comme FVDOT-2 */
  croise?: (a: number, b: number) => boolean;
  /** vitesse critique (m/s) et D′ (m) des 6 dernières semaines (core/niveausources.ts) */
  vitesseCritique?: { cs: number; dp: number } | null;
}

export type IdErreur = 'E1' | 'E2' | 'E3' | 'E4' | 'E5' | 'E6' | 'E7' | 'E8' | 'E9' | 'E10' | 'E11' | 'E12' | 'E13';
export interface Gain { bas: number; haut: number; /** 'vdot' = points de VDOT ; 'course' = % de temps le jour de la course */ unite: 'vdot' | 'course'; base: string }
export interface Erreur {
  id: IdErreur; titre: string; constat: string; pourquoi: string; action: string;
  /** dates des sorties ou des lundis des semaines en cause, les plus récentes d'abord */
  quand: number[]; semaines?: boolean;
  /** gravité 0–1 et ordre d'affichage (gain estimé, sinon gravité × importance) */
  gravite: number; ordre: number;
  confirme: boolean; base: string; gain: Gain | null; src: string[]; terrain: boolean;
}
export interface Donnees {
  sorties: number; debut: number | null; fin: number | null; semaines: number; semainesVides: number; semainesInconnues: number;
  tours: number; km: number; moyennes: number; ceinture: number; poignet: number; sansCardio: number; sansDp: number; vallonnees: number;
  jugeables: number; points: number; ecartees: number;
}
export interface Scenario { s12: [number, number]; s24: [number, number] }
export interface Projection {
  vdot0: number; methode: 'modele' | 'reperes';
  /** pourquoi le modèle personnel n'a pas pu servir */
  raison?: string;
  modele?: Modele & { n: number };
  sansChangement: Scenario; avecActions: Scenario;
  temps: { m: number; t0: number; t24: [number, number] }[];
  /** gains du jour de la course (affûtage), à part du VDOT */
  course?: Gain | null;
  src: string[];
}
export interface Bilan { date: number; donnees: Donnees; erreurs: Erreur[]; profond: Profond[]; projection: Projection | null; src: string[] }

const med = (xs: number[]) => { if (!xs.length) return 0; const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const moy = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const et = (xs: number[]) => { const m = moy(xs); return Math.sqrt(moy(xs.map((x) => (x - m) ** 2))); };
const pc = (x: number) => `${Math.round(x * 100)} %`;
const fr1 = (x: number) => String(Math.round(x * 10) / 10).replace('.', ',');
const mmss = (s: number) => { s = Math.round(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const jour = (t: number) => { const d = new Date(t); return `${d.getDate()} ${MOIS[d.getMonth()]} ${d.getFullYear()}`; };
const lundi = (t: number) => { const d = new Date(t); const j = (d.getDay() + 6) % 7; return new Date(d.getFullYear(), d.getMonth(), d.getDate() - j).getTime(); };
const pl = (n: number, s: string, p = s + 's') => `${n} ${n > 1 ? p : s}`;

/** Une sortie préparée pour le bilan. */
export interface Sortie {
  r: RunB; vdot: number; P: ReturnType<typeof pacesOf>;
  dpConnu: boolean; dpKm: number; jugeable: boolean;
  /** allure moyenne ramenée au plat (s/km) */
  plat: number; type: ReturnType<typeof typeDe>;
  /** temps (s) en zone 1 (facile), 2 (modérée), 3 (dure), sur les sorties jugeables */
  z: [number, number, number];
  /** charge : heures × (vitesse / vitesse au seuil)², × 100 (même principe que le rTSS ; allure ramenée au plat) */
  charge: number; dure: boolean; course: boolean;
}

/** VDOT de l'époque : point le plus récent avant la date (12 mois au plus), sinon le premier après, sinon le VDOT actuel. */
export function vdotA(t: number, points: PointV[], actuel: number | null): number | null {
  const av = points.filter((p) => p.date <= t && t - p.date <= 365 * DAY).sort((a, b) => b.date - a.date)[0];
  if (av) return av.vdot;
  const ap = points.filter((p) => p.date > t).sort((a, b) => a.date - b.date)[0];
  return ap ? ap.vdot : actuel;
}

/** Courses reconnues (marquées course ou nom de course, 3 km et plus, D+ reçu, pas vallonnées) → VDOT ramené au plat. */
export function pointsCourses(runs: RunB[]): PointV[] {
  return runs.filter((r) => !r.outlier && r.km >= 3 && r.mov > 0 && (r.race || COURSE_RE.test(r.name || ''))
    && (r.asc != null || (r.elev || 0) > 0) && ((r.asc || r.elev || 0) / r.km) < 20)
    .map((r) => ({ date: r.date, vdot: vdotOf(r.km * 1000, Math.max(r.mov * 0.9, r.mov - D_PLUS_S * (r.asc || r.elev || 0))), label: r.name || 'Course' }))
    .filter((p) => p.vdot > 25 && p.vdot < 90);
}

/** Écarte les points à plus de 6 points de VDOT de la médiane de leurs voisins (6 mois) : faute de frappe ou course ratée. */
function pointsPropres(P: PointV[]): { ok: PointV[]; ecartes: number } {
  const ok = P.filter((p) => { const v = P.filter((q) => q !== p && Math.abs(q.date - p.date) < 183 * DAY).map((q) => q.vdot); return v.length < 2 || Math.abs(p.vdot - med(v)) <= 6; });
  return { ok, ecartes: P.length - ok.length };
}

export function preparer(E: EntreeBilan, points: PointV[]): Sortie[] {
  const out: Sortie[] = [];
  for (const r of E.runs) {
    if (!r || !(r.km > 0) || !(r.mov > 0) || r.outlier || !(r.date <= E.now)) continue;
    const vd = vdotA(r.date, points, E.vdotActuel); if (!vd) continue;
    const P = pacesOf(vd);
    const dpConnu = r.asc != null || (r.elev || 0) > 0, dp = r.asc || r.elev || 0, dpKm = dp / r.km;
    const jugeable = dpConnu && dpKm < 12;
    const plat = Math.max(r.mov * 0.9, r.mov - D_PLUS_S * dp) / r.km;
    const ctx = { paces: { E: P.E as [number, number], M: P.M, T: P.T, I: P.I, R: P.R } };
    let type: Sortie['type'] = 'footing'; try { type = typeDe(r, ctx as any); } catch { type = 'footing'; }
    const course = !!r.race || COURSE_RE.test(r.name || '') || type === 'course';
    // zones : 1 = plus lent que le milieu entre le footing le plus vif et l'allure marathon, 3 = seuil et plus vite (règle de terrain)
    const lim1 = (P.E[0] + P.M) / 2, lim3 = P.T * 1.02;
    const z: [number, number, number] = [0, 0, 0];
    if (jugeable) {
      const corr = D_PLUS_S * dpKm;
      const sp = (r.splits || []).filter((x) => x > 120 && x < 900);
      const segs = sp.length >= 2 ? sp.map((s) => [s, s - corr]) : [[r.mov, plat]];
      for (const [t, p] of segs) z[p >= lim1 ? 0 : p > lim3 ? 1 : 2] += sp.length >= 2 ? t : r.mov;
    }
    const IF = P.T / plat;
    out.push({ r, vdot: vd, P, dpConnu, dpKm, jugeable, plat, type, z, charge: (r.mov / 3600) * IF * IF * 100,
      dure: type === 'fractionne' || type === 'seuil' || course || (type === 'longue' && r.mov >= 90 * 60), course });
  }
  return out.sort((a, b) => a.r.date - b.r.date);
}

interface Semaine { t: number; km: number; charge: number; n: number; S: Sortie[]; jours: number[] }
function semaines(S: Sortie[], now: number): Semaine[] {
  if (!S.length) return [];
  const W: Semaine[] = [];
  for (let t = lundi(S[0].r.date); t <= now; t = lundi(t + 8 * DAY)) W.push({ t, km: 0, charge: 0, n: 0, S: [], jours: [0, 0, 0, 0, 0, 0, 0] });
  for (const s of S) {
    const w = W.find((x) => s.r.date >= x.t && s.r.date < lundi(x.t + 8 * DAY)); if (!w) continue;
    w.km += s.r.km; w.charge += s.charge; w.n++; w.S.push(s); w.jours[(new Date(s.r.date).getDay() + 6) % 7] += s.charge;
  }
  return W;
}

/** Pauses de 14 jours et plus entre deux sorties. */
export function pauses(S: Sortie[], now: number, preuve?: EntreeBilan['preuve']): { a: number; b: number; jours: number; prouvee: boolean }[] {
  const d = S.map((s) => s.r.date); const out: { a: number; b: number; jours: number; prouvee: boolean }[] = [];
  for (let i = 1; i <= d.length; i++) {
    const a = d[i - 1], b = i < d.length ? d[i] : now; const j = (b - a) / DAY;
    if (j >= 14) out.push({ a, b, jours: Math.round(j), prouvee: preuve ? preuve(a, b) : true });
  }
  return out;
}

const SRC_TERRAIN = 'Règle de terrain de Tempo';

/* ───────────── Erreurs ───────────── */

function e1(S: Sortie[], now: number): Erreur | null {
  const F = S.filter((s) => s.jugeable && s.type === 'footing' && s.r.date > now - 365 * DAY && !s.course);
  if (F.length < 8) return null;
  const vifs = F.filter((s) => s.plat < s.P.E[0] * 0.99);
  const part = vifs.length / F.length; if (part < 0.3) return null;
  const ecart = med(vifs.map((s) => s.P.E[0] - s.plat));
  const last = F[F.length - 1];
  return { id: 'E1', titre: 'Footings trop rapides', gravite: Math.min(1, (part - 0.2) / 0.5), ordre: 0,
    constat: `${pc(part)} de tes footings des 12 derniers mois (${vifs.length} sur ${F.length}) sont plus rapides que ton allure facile, de ${Math.round(ecart)} s/km en moyenne.`,
    pourquoi: 'Un footing plus vif ne développe pas plus l’endurance, mais il fatigue davantage : les séances de qualité qui suivent sont moins bonnes.',
    action: `Footings entre ${mmss(last.P.E[0])} et ${mmss(last.P.E[1])}/km, même en forme ; garder la vitesse pour les séances prévues.`,
    quand: vifs.map((s) => s.r.date).reverse(), confirme: F.length >= 12, base: `${F.length} footings jugeables`, gain: null, src: ['seiler2010', 'munoz2014', 'stoggl2014'], terrain: false };
}

function e2(S: Sortie[], now: number): Erreur | null {
  const J = S.filter((s) => s.jugeable && s.r.date > now - 365 * DAY);
  const z = J.reduce((a, s) => [a[0] + s.z[0], a[1] + s.z[1], a[2] + s.z[2]], [0, 0, 0]); const tot = z[0] + z[1] + z[2];
  if (J.length < 20 || tot < 20 * 3600) return null;
  const p = z.map((x) => x / tot);
  if (p[0] >= 0.75 && p[1] < 0.15) return null;
  return { id: 'E2', titre: 'Trop de temps à intensité moyenne', gravite: Math.min(1, Math.max(0.75 - p[0], p[1] - 0.1) / 0.25), ordre: 0,
    constat: `Sur 12 mois : ${pc(p[0])} de ton temps de course en facile, ${pc(p[1])} en intensité moyenne, ${pc(p[2])} en dur.`,
    pourquoi: 'Les coureurs qui progressent le plus passent environ 80 % de leur temps en facile. Dans une étude chez des coureurs amateurs, 77 % de facile a fait gagner 5,0 % sur 10 km en 10 semaines, contre 3,6 % avec 46 % de facile (écart non significatif).',
    action: 'Viser environ 80 % du temps en facile : footings vraiment lents, et l’intensité réservée aux 1 ou 2 séances de qualité de la semaine.',
    quand: [], confirme: J.length >= 40, base: `${J.length} sorties jugeables, ${Math.round(tot / 3600)} h`, gain: null, src: ['seiler2010', 'munoz2014', 'haugen2022'], terrain: true };
}

function e3(W: Semaine[], P: ReturnType<typeof pauses>): Erreur | null {
  const R = W.slice(-52).filter((w) => !P.some((p) => w.t >= p.a && w.t + WEEK <= p.b));
  const pleines = R.filter((w) => w.n > 0); if (pleines.length < 10) return null;
  const m = med(pleines.map((w) => w.km)); const cv = et(R.map((w) => w.km)) / (moy(R.map((w) => w.km)) || 1);
  const creuses = R.filter((w) => w.km < 0.5 * m);
  if (cv < 0.35 && creuses.length < 4) return null;
  return { id: 'E3', titre: 'Volume irrégulier', gravite: Math.min(1, Math.max(cv - 0.25, creuses.length / R.length) / 0.4), ordre: 0,
    constat: `${pl(creuses.length, 'semaine')} sous la moitié de ton volume habituel (${Math.round(m)} km) sur les 12 derniers mois, hors arrêts ; le volume varie de ${pc(cv)} d’une semaine à l’autre.`,
    pourquoi: 'Le corps s’adapte à une charge répétée : des semaines creuses non prévues font perdre une partie du travail des semaines pleines.',
    action: `Garder au moins ${Math.max(2, Math.round(med(pleines.map((w) => w.n))) - 1)} sorties même les semaines chargées, quitte à les raccourcir ; les semaines allégées se prévoient (1 sur 3 ou 4).`,
    quand: creuses.map((w) => w.t).reverse(), semaines: true, confirme: R.length >= 20, base: `${R.length} semaines`, gain: null, src: ['daniels'], terrain: true };
}

/** Charge quotidienne et moyennes mobiles exponentielles (EWMA) : aiguë 7 j, chronique 28 j (Williams 2017) ; forme 42 j et
 *  fatigue 7 j pour la fraîcheur (constantes de terrain de Coggan). */
export function quotidien(S: Sortie[], now: number): { t: number; c: number; aigu: number; chro: number; ctl: number; atl: number }[] {
  if (!S.length) return [];
  const d0 = new Date(S[0].r.date); let t = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate()).getTime();
  const par = new Map<number, number>(); S.forEach((s) => { const d = new Date(s.r.date); const k = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); par.set(k, (par.get(k) || 0) + s.charge); });
  const la = 2 / 8, lc = 2 / 29; let aigu = 0, chro = 0, ctl = 0, atl = 0; const out = [];
  for (; t <= now; t = new Date(new Date(t).getFullYear(), new Date(t).getMonth(), new Date(t).getDate() + 1).getTime()) {
    const c = par.get(t) || 0; aigu = c * la + aigu * (1 - la); chro = c * lc + chro * (1 - lc);
    ctl += (c - ctl) / 42; atl += (c - atl) / 7; out.push({ t, c, aigu, chro, ctl, atl });
  }
  return out;
}

function e4(Q: ReturnType<typeof quotidien>, now: number): Erreur | null {
  // épisodes : jours où la charge aiguë dépasse 1,5 fois la chronique (après 6 semaines de données, chronique non négligeable)
  const ep: { t: number; r: number; arret: boolean }[] = [];
  for (let i = 42; i < Q.length; i++) {
    const q = Q[i]; if (q.t < now - 365 * DAY || q.chro < 10) continue; const r = q.aigu / q.chro; if (r <= 1.5) continue;
    if (ep.length && q.t - ep[ep.length - 1].t < 14 * DAY) { ep[ep.length - 1].r = Math.max(ep[ep.length - 1].r, r); continue; }
    const suite = Q.slice(i + 1, i + 29); let vide = 0, mx = 0; suite.forEach((x) => { vide = x.c > 0 ? 0 : vide + 1; mx = Math.max(mx, vide); });
    ep.push({ t: q.t, r, arret: mx >= 14 });
  }
  if (ep.length < 2) return null;
  const arrets = ep.filter((h) => h.arret).length;
  return { id: 'E4', titre: 'Hausses brusques de charge', gravite: Math.min(1, ep.length / 6 + arrets / 3), ordre: 0,
    constat: `${pl(ep.length, 'épisode')} sur 12 mois où ta charge des 7 derniers jours a dépassé 1,5 fois ta charge habituelle des 4 semaines (jusqu’à ${fr1(Math.max(...ep.map((h) => h.r)))} fois)${arrets ? `, dont ${arrets} suivi${arrets > 1 ? 's' : ''} d’un arrêt de 2 semaines ou plus dans le mois` : ''}.`,
    pourquoi: 'Au-delà de 1,5 fois la charge habituelle, le risque de blessure monte ; un arrêt coûte plus que la semaine n’a rapporté. Ce ratio est un signal, pas une prédiction.',
    action: 'Monter la charge par paliers (de l’ordre de +10 % par semaine) ; après une coupure, reprendre progressivement.',
    quand: ep.map((h) => h.t).reverse(), confirme: ep.length >= 3, base: 'charge jour par jour, moyennes exponentielles 7 et 28 jours', gain: null, src: ['williams2017', 'gabbett2016', 'impellizzeri2020'], terrain: true };
}

function e5(P: ReturnType<typeof pauses>, now: number, croise?: EntreeBilan['croise']): Erreur | null {
  const R = P.filter((p) => p.b > now - 365 * DAY); if (!R.length) return null;
  const prouvees = R.filter((p) => p.prouvee);
  const perte = prouvees.map((p) => 1 - fvdotPause(p.jours, croise ? croise(p.a, p.b) : false));
  const tot = prouvees.reduce((a, p) => a + p.jours, 0);
  return { id: 'E5', titre: 'Arrêts', gravite: Math.min(1, tot / 60 + (perte.length ? Math.max(...perte) * 4 : 0)), ordre: 0,
    constat: `${pl(R.length, 'arrêt')} de 2 semaines ou plus sur 12 mois (${R.map((p) => `${p.jours} j`).join(', ')})${prouvees.length < R.length ? ` ; ${R.length - prouvees.length} sans preuve que la montre était portée (couru sans elle ?)` : ''}.`,
    pourquoi: perte.length ? `D’après la table de Daniels, ${prouvees.length > 1 ? 'ces arrêts ont' : 'cet arrêt a'} coûté jusqu’à ${pc(Math.max(...perte))} de VDOT, à regagner ensuite.` : 'Un arrêt de plus de 2 semaines fait baisser la VO2max ; il faut ensuite des semaines pour revenir.',
    action: 'Quand la vie est chargée, garder 2 sorties courtes par semaine : cela suffit à garder l’essentiel de la forme. En cas de douleur, le dire dans l’appli pour passer en mode reprise.',
    quand: R.map((p) => p.a).reverse(), confirme: prouvees.length > 0, base: `${pl(R.length, 'arrêt')}`, gain: null, src: ['danielsPause', 'mujika2000'], terrain: false };
}

function e6(W: Semaine[]): Erreur | null {
  const R = W.slice(-52).filter((w) => w.n >= 3);
  const mono = R.filter((w) => { const s = et(w.jours); return s > 0 && moy(w.jours) / s > 2; });
  if (R.length < 10 || mono.length < Math.max(3, R.length * 0.25)) return null;
  return { id: 'E6', titre: 'Semaines trop uniformes', gravite: Math.min(1, mono.length / R.length), ordre: 0,
    constat: `${pl(mono.length, 'semaine')} sur ${R.length} où tous les jours se ressemblent (monotonie de Foster au-dessus de 2).`,
    pourquoi: 'Une charge identique tous les jours, sans vrai jour facile ni vrai jour dur, est associée au surmenage et aux maladies.',
    action: 'Alterner : jours vraiment faciles (ou repos) et jours durs, plutôt que des sorties moyennes tous les jours.',
    quand: mono.map((w) => w.t).reverse(), semaines: true, confirme: R.length >= 20, base: `${R.length} semaines de 3 sorties ou plus`, gain: null, src: ['foster1998'], terrain: false };
}

function e7(S: Sortie[], now: number): Erreur | null {
  const D = S.filter((s) => s.dure && s.r.date > now - 365 * DAY); if (D.length < 6) return null;
  const coll: number[] = [];
  for (let i = 1; i < D.length; i++) { const a = new Date(D[i - 1].r.date), b = new Date(D[i].r.date);
    const j = Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime() - new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime()) / DAY);
    if (j === 1) coll.push(D[i].r.date); }
  if (coll.length < Math.max(3, D.length * 0.1)) return null;
  return { id: 'E7', titre: 'Jours durs enchaînés', gravite: Math.min(1, coll.length / D.length * 2), ordre: 0,
    constat: `${pl(coll.length, 'fois', 'fois')} sur 12 mois, une séance dure (qualité, course ou longue de 90 min et plus) le lendemain d’une autre.`,
    pourquoi: 'Enchaînées, la deuxième séance se fait fatigué : moins vite, moins longtemps, et le risque de blessure monte.',
    action: 'Au moins un jour facile ou de repos entre deux séances dures.',
    quand: coll.reverse(), confirme: D.length >= 12, base: `${D.length} séances dures`, gain: null, src: ['daniels'], terrain: true };
}

function e8(W: Semaine[], P: ReturnType<typeof pauses>): Erreur | null {
  const R = W.slice(-52).filter((w) => w.n > 0 && !P.some((p) => w.t >= p.a && w.t + WEEK <= p.b));
  if (R.length < 12) return null;
  const q = (w: Semaine) => w.S.filter((s) => s.type === 'fractionne' || s.type === 'seuil').length;
  let run = 0, best = 0, fin = 0; R.forEach((w) => { if (q(w) === 0 && !w.S.some((s) => s.course)) { run++; if (run > best) { best = run; fin = w.t; } } else run = 0; });
  const trop = R.filter((w) => w.S.filter((s) => s.dure).length > 3);
  if (best < 8 && trop.length < 3) return null;
  const peu = best >= 8;
  return { id: 'E8', titre: peu ? 'Pas assez de séances de qualité' : 'Trop de séances dures', gravite: peu ? Math.min(1, best / 16) : Math.min(1, trop.length / 8), ordre: 0,
    constat: peu ? `${best} semaines de suite sans séance de seuil ni de fractionné (jusqu’à la semaine du ${jour(fin)}).` : `${pl(trop.length, 'semaine')} avec plus de 3 séances dures.`,
    pourquoi: peu ? 'Sans séance au seuil ou plus vite, le niveau se maintient mais monte peu.' : 'Au-delà de 2 à 3 séances dures par semaine, la récupération ne suit plus.',
    action: peu ? 'Une à deux séances de qualité par semaine (seuil, VO2max), le reste en facile.' : 'Deux séances dures par semaine au plus, longue comprise dans les semaines chargées.',
    quand: peu ? [fin] : trop.map((w) => w.t).reverse(), semaines: true, confirme: R.length >= 20, base: `${R.length} semaines`, gain: null, src: ['daniels', 'seiler2010'], terrain: true };
}

function e9(W: Semaine[]): Erreur | null {
  const R = W.slice(-26).filter((w) => w.n > 0 && w.km >= 20); if (R.length < 8) return null;
  const avec = R.filter((w) => w.S.some((s) => s.r.mov >= 75 * 60));
  const lourdes = R.filter((w) => { const l = Math.max(...w.S.map((s) => s.r.km)); return w.km >= 30 && l > 0.35 * w.km; });
  const absente = avec.length < R.length * 0.4;
  if (!absente && lourdes.length < 4) return null;
  return { id: 'E9', titre: absente ? 'Sortie longue trop rare' : 'Sortie longue trop lourde dans la semaine', gravite: absente ? 1 - avec.length / R.length : Math.min(1, lourdes.length / R.length * 2), ordre: 0,
    constat: absente ? `Une sortie de 75 min ou plus dans ${avec.length} semaines sur ${R.length} (6 derniers mois).` : `${pl(lourdes.length, 'semaine')} où la sortie la plus longue dépasse 35 % du volume de la semaine.`,
    pourquoi: absente ? 'La sortie longue développe l’endurance de fond et la résistance à la fatigue de fin de course.' : 'Une longue trop grosse par rapport au reste de la semaine pèse sur la récupération et le risque de blessure.',
    action: absente ? 'Une sortie longue par semaine (75 min et plus), en facile.' : 'Rééquilibrer : ajouter du volume facile en semaine plutôt que d’allonger encore la longue.',
    quand: (absente ? R.filter((w) => !avec.includes(w)) : lourdes).map((w) => w.t).reverse(), semaines: true, confirme: R.length >= 12, base: `${R.length} semaines de 20 km et plus`, gain: null, src: ['daniels'], terrain: true };
}

function e10(S: Sortie[], now: number): Erreur | null {
  const Q = S.filter((s) => s.r.date > now - 365 * DAY && (s.type === 'fractionne' || s.type === 'seuil'));
  if (Q.length < 8) return null;
  const zone = (s: Sortie) => { try { return decouper(s.r, { E: s.P.E as [number, number], M: s.P.M, T: s.P.T, I: s.P.I, R: s.P.R })?.zone || s.type; } catch { return s.type; } };
  const c: Record<string, number> = {}; Q.forEach((s) => { const z = zone(s); c[z] = (c[z] || 0) + 1; });
  const [zMax, nMax] = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
  if (nMax / Q.length < 0.8) return null;
  const NOM: Record<string, string> = { R: 'vitesse', I: 'VO2max', T: 'seuil', M: 'allure marathon', seuil: 'seuil', fractionne: 'fractionné' };
  return { id: 'E10', titre: 'Toujours le même type de séance', gravite: Math.min(1, (nMax / Q.length - 0.6) * 2.5), ordre: 0,
    constat: `${pc(nMax / Q.length)} de tes séances de qualité sur 12 mois (${nMax} sur ${Q.length}) travaillent la même allure (${NOM[zMax] || zMax}).`,
    pourquoi: 'Le corps s’habitue à un stimulus répété : varier seuil, VO2max et vitesse fait progresser plusieurs qualités à la fois.',
    action: 'Varier les séances de qualité selon la période : seuil, VO2max, et un peu de vitesse.',
    quand: Q.map((s) => s.r.date).reverse(), confirme: Q.length >= 12, base: `${Q.length} séances de qualité`, gain: null, src: ['daniels'], terrain: true };
}

function e11(S: Sortie[]): Erreur | null {
  const C = S.filter((s) => s.course && s.jugeable && s.r.km >= 5 && (s.r.splits || []).filter((x) => x > 120 && x < 900).length >= 4);
  const pos = C.map((s) => { const sp = (s.r.splits || []).filter((x) => x > 120 && x < 900); const h = sp.length >> 1;
    return { s, d: moy(sp.slice(sp.length - h)) / moy(sp.slice(0, h)) - 1 }; }).filter((x) => x.d > 0.03);
  if (C.length < 2 || pos.length < Math.max(2, C.length * 0.5)) return null;
  return { id: 'E11', titre: 'Départs trop rapides en course', gravite: Math.min(1, med(pos.map((x) => x.d)) / 0.08), ordre: 0,
    constat: `${pl(pos.length, 'course')} sur ${C.length} avec une 2e moitié plus lente de plus de 3 % (médiane ${fr1(med(pos.map((x) => x.d)) * 100)} %).`,
    pourquoi: 'Un départ trop rapide se paie plus cher en fin de course qu’il ne rapporte au début : sur les efforts longs, une allure régulière est la plus efficace.',
    action: 'En course, partir à l’allure visée (pas plus vite) les premiers kilomètres, puis accélérer si possible.',
    quand: pos.map((x) => x.s.r.date).reverse(), confirme: C.length >= 3, base: `${pl(C.length, 'course')} avec temps au kilomètre`, gain: null, src: ['abbiss2008'], terrain: true };
}

function e12(S: Sortie[]): Erreur | null {
  const C = S.filter((s) => s.course && s.r.km >= 9.5);
  const vol = (a: number, b: number) => S.filter((s) => s.r.date >= a && s.r.date < b).reduce((x, s) => x + s.r.km, 0);
  const mal: { t: number; f: number }[] = []; let n = 0;
  for (const c of C) {
    const t = c.r.date, base = vol(t - 42 * DAY, t - 14 * DAY) / 4; if (base < 15) continue; n++;
    const f = vol(t - 14 * DAY, t - DAY / 2) / 2 / base;
    if (f > 0.85 || f < 0.3) mal.push({ t, f });
  }
  if (n < 1 || !mal.length) return null;
  const pas = mal.filter((x) => x.f > 0.85).length;
  return { id: 'E12', titre: 'Affûtage manqué avant les courses', gravite: Math.min(1, mal.length / n), ordre: 0,
    constat: `${pl(mal.length, 'course')} de 10 km et plus sur ${n} : ${pas ? `volume des 2 semaines d’avant non baissé (${pas})` : ''}${pas && mal.length > pas ? ', ' : ''}${mal.length > pas ? `volume baissé de plus de 70 % (${mal.length - pas})` : ''}.`,
    pourquoi: 'Un affûtage de 2 semaines, volume réduit de 41 à 60 % en gardant l’intensité, améliore la performance le jour de la course (de l’ordre de 3 %, de 0,5 à 6 % selon les études).',
    action: 'Les 2 semaines avant une course : baisser le volume de 40 à 60 %, garder une ou deux séances courtes à allure de course.',
    quand: mal.map((x) => x.t).reverse(), confirme: n >= 2, base: `${pl(n, 'course')} avec 4 semaines de données avant`,
    gain: { bas: 0.5, haut: 3, unite: 'course', base: 'Mujika et Padilla 2003 ; Bosquet 2007' }, src: ['bosquet2007', 'mujika2003'], terrain: false };
}

function e13(S: Sortie[], now: number): Erreur | null {
  const L = S.filter((s) => s.r.date > now - 365 * DAY && s.r.mov >= 75 * 60 && s.r.capteur === 'ceinture' && (!s.r.hrQ || s.r.hrQ.ok) && s.r.dec != null && s.jugeable);
  if (L.length < 4) return null;
  const hauts = L.filter((s) => (s.r.dec as number) > 0.05); if (hauts.length < L.length * 0.5) return null;
  return { id: 'E13', titre: 'Endurance qui lâche sur la longue', gravite: hauts.length / L.length, ordre: 0,
    constat: `${pl(hauts.length, 'sortie longue', 'sorties longues')} sur ${L.length} (cardio à la ceinture) où le cardio dérive de plus de 5 % par rapport à l’allure.`,
    pourquoi: 'Une dérive au-delà de 5 % montre que l’endurance de fond n’est pas encore solide sur cette durée.',
    action: 'Allonger les sorties longues par petites étapes, en facile, et manger pendant celles de plus de 90 min (30 à 60 g de glucides par heure).',
    quand: hauts.map((s) => s.r.date).reverse(), confirme: L.length >= 6, base: `${L.length} longues avec ceinture`, gain: null, src: ['maunder2021', 'jeukendrup2014'], terrain: true };
}

/* ───────────── Projection (Banister) ───────────── */

/** τ1 = 42 j (forme), τ2 = 7 j (fatigue), k2 = 2 × k1 : constantes usuelles du modèle en course à pied (Morton 1990), gardées
 *  quand il y a peu de points (p0 et k1 calés sur tes VDOT passés). Avec 6 points ou plus, τ1, τ2, k1 et k2 sont calés sur
 *  toi (grille de constantes, moindres carrés) : c'est ce qui rend l'affûtage calculé vraiment personnel. */
export const TAU1 = 42, TAU2 = 7, RAPPORT_K = 2;
export interface Modele { p0: number; k1: number; k2: number; tau1: number; tau2: number; perso: boolean; sigma: number; r2: number; points: { date: number; vdot: number; modele: number }[] }
export function reponse(charges: { t: number; c: number }[], t: number, tau1 = TAU1, tau2 = TAU2): { g: number; h: number } {
  let g = 0, h = 0; for (const x of charges) { if (x.t >= t) continue; const d = (t - x.t) / DAY; g += x.c * Math.exp(-d / tau1); h += x.c * Math.exp(-d / tau2); }
  return { g, h };
}
export const perf = (M: Modele, charges: { t: number; c: number }[], t: number) => { const { g, h } = reponse(charges, t, M.tau1, M.tau2); return M.p0 + M.k1 * g - M.k2 * h; };
function finir(M: Omit<Modele, 'sigma' | 'r2' | 'points'>, charges: { t: number; c: number }[], pts: PointV[], ddl: number): Modele {
  const pr = pts.map((p) => ({ date: p.date, vdot: p.vdot, modele: perf(M as Modele, charges, p.date) }));
  const my = moy(pts.map((p) => p.vdot)); const ss = pr.reduce((a, x) => a + (x.vdot - x.modele) ** 2, 0), st = pts.reduce((a, p) => a + (p.vdot - my) ** 2, 0);
  return { ...M, sigma: Math.sqrt(ss / Math.max(1, pts.length - ddl)), r2: st > 0 ? 1 - ss / st : 0, points: pr };
}
/** Moindres carrés à 2 paramètres (p0, k1 ; k2 = 2 k1, τ fixes). */
export function caler(charges: { t: number; c: number }[], pts: PointV[]): Modele | null {
  const X = pts.map((p) => { const { g, h } = reponse(charges, p.date); return { y: p.vdot, x: g - RAPPORT_K * h }; });
  if (X.length < 3) return null;
  const mx = moy(X.map((a) => a.x)), my = moy(X.map((a) => a.y));
  const sxx = X.reduce((s, a) => s + (a.x - mx) ** 2, 0); if (sxx <= 0) return null;
  const k1 = X.reduce((s, a) => s + (a.x - mx) * (a.y - my), 0) / sxx;
  return finir({ p0: my - k1 * mx, k1, k2: RAPPORT_K * k1, tau1: TAU1, tau2: TAU2, perso: false }, charges, pts, 2);
}
const resoudre3 = (A: number[][], y: number[]): number[] | null => {
  const M = A.map((r, i) => [...r, y[i]]);
  for (let c = 0; c < 3; c++) { let p = c; for (let r = c + 1; r < 3; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; if (Math.abs(M[p][c]) < 1e-12) return null; [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < 3; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k < 4; k++) M[r][k] -= f * M[c][k]; } }
  return M.map((r, i) => r[3] / M[i][i]);
};
/** Moindres carrés à 3 paramètres (p0, k1, k2) sur une grille de τ1 et τ2 ; 6 points au moins, k1 et k2 positifs. */
export function calerPerso(charges: { t: number; c: number }[], pts: PointV[]): Modele | null {
  if (pts.length < 6) return null;
  let best: Modele | null = null; let bestSS = Infinity;
  for (const tau1 of [28, 35, 42, 50, 60]) for (const tau2 of [4, 7, 10, 15]) {
    const X = pts.map((p) => { const { g, h } = reponse(charges, p.date, tau1, tau2); return [1, g, -h]; });
    const A = [0, 1, 2].map((i) => [0, 1, 2].map((j) => X.reduce((s, x) => s + x[i] * x[j], 0))); const y = [0, 1, 2].map((i) => X.reduce((s, x, n) => s + x[i] * pts[n].vdot, 0));
    const b = resoudre3(A, y); if (!b || !(b[1] > 0) || !(b[2] > 0)) continue;
    const ss = X.reduce((s, x, n) => s + (pts[n].vdot - (b[0] + b[1] * x[1] + b[2] * x[2])) ** 2, 0);
    if (ss < bestSS) { bestSS = ss; best = finir({ p0: b[0], k1: b[1], k2: b[2], tau1, tau2, perso: true }, charges, pts, 3); }
  }
  return best;
}

/** Charges futures : la semaine type des 8 dernières semaines répétée (sans changement), ou chaque semaine portée au moins à
 *  ta charge médiane des 6 derniers mois hors arrêts (avec les actions : plus de semaines creuses ni d'arrêts évitables). */
function futur(S: Sortie[], W: Semaine[], now: number, semainesN: number, corrige: boolean): { t: number; c: number }[] {
  const der = W.slice(-8); const pleines = W.slice(-26).filter((w) => w.n > 0);
  const cible = med(pleines.map((w) => w.charge));
  const type = [0, 1, 2, 3, 4, 5, 6].map((j) => moy(der.map((w) => w.jours[j])));
  const typeTot = type.reduce((a, b) => a + b, 0);
  const out: { t: number; c: number }[] = [];
  const l0 = lundi(now + 7 * DAY);
  for (let k = 0; k < semainesN; k++) {
    const w = der.length ? der[k % der.length] : null; let jours = w ? [...w.jours] : type;
    if (corrige) { const tot = jours.reduce((a, b) => a + b, 0); if (tot < cible) jours = typeTot > 0 ? type.map((x) => (x * cible) / typeTot) : jours; }
    jours.forEach((c, j) => { if (c > 0) out.push({ t: l0 + k * WEEK + j * DAY + 12 * 3600e3, c }); });
  }
  void S; return out;
}

/** VDOT qui donne un temps plus court de g (fraction) sur 10 km. */
const vdotGain = (vd: number, g: number) => vdotOf(10000, timeOf(vd, 10000) * (1 - g));

export function projeter(E: EntreeBilan, S: Sortie[], W: Semaine[], pts: PointV[], erreurs: Erreur[], P: ReturnType<typeof pauses>): Projection | null {
  const v0 = E.vdotActuel; if (!v0 || !S.length) return null;
  const now = E.now;
  const charges = S.map((s) => ({ t: s.r.date, c: s.charge }));
  // modèle : au moins 3 points de VDOT sur 4 mois et plus, chacun précédé de 6 semaines de données
  const debut = S[0].r.date;
  const utiles = pts.filter((p) => p.date - debut >= 42 * DAY && p.date <= now);
  const span = utiles.length ? Math.max(...utiles.map((p) => p.date)) - Math.min(...utiles.map((p) => p.date)) : 0;
  let raison: string | undefined; let M: Modele | null = null;
  if (utiles.length < 3) raison = `il faut au moins 3 courses, chronos ou tests précédés de 6 semaines de sorties ; Tempo en a ${utiles.length}`;
  else if (span < 120 * DAY) raison = 'tes courses, chronos ou tests sont trop proches dans le temps (moins de 4 mois entre le premier et le dernier)';
  else { const Mp = calerPerso(charges, utiles), Mf = caler(charges, utiles); M = Mp && Mf && Mp.r2 > Mf.r2 + 0.1 ? Mp : Mf; if (!M || M.k1 <= 0) { raison = 'sur tes données, la performance ne suit pas la charge d’entraînement (le modèle ne trouve pas de lien)'; M = null; } else if (M.r2 < 0.2) { raison = `le modèle explique trop peu de tes performances (${pc(Math.max(0, M.r2))})`; M = null; } }
  const SRC = ['banister1991', 'morton1990'];
  const intens = erreurs.filter((e) => e.confirme && (e.id === 'E1' || e.id === 'E2'));
  const gInt = intens.length ? Math.max(...intens.map((e) => e.gravite)) : 0;
  // repère publié : 5,0 % contre 3,6 % sur 10 km en 10 semaines (Muñoz 2014), soit au plus 1,4 % de temps, au prorata de la gravité
  const gainInt = (f: number) => vdotGain(v0, 0.014 * gInt * f) - v0;
  const arr = (x: number) => Math.round(x * 10) / 10;
  const sc = (a: number, b: number): [number, number] => [arr(Math.min(a, b)), arr(Math.max(a, b))];
  let sans: Scenario, avec: Scenario;
  if (M) {
    const at = (fut: { t: number; c: number }[], t: number) => perf(M!, charges.concat(fut), t);
    const ici = at([], now);
    const f0 = futur(S, W, now, 26, false), f1 = futur(S, W, now, 26, true);
    const t12 = lundi(now + 7 * DAY) + 12 * WEEK, t24 = lundi(now + 7 * DAY) + 24 * WEEK;
    const s = Math.max(M.sigma, 0.01 * v0);
    const d0 = [at(f0, t12) - ici, at(f0, t24) - ici], d1 = [at(f1, t12) - ici, at(f1, t24) - ici];
    sans = { s12: sc(v0 + d0[0] - s, v0 + d0[0] + s), s24: sc(v0 + d0[1] - s, v0 + d0[1] + s) };
    avec = { s12: sc(v0 + d1[0] - s, v0 + d1[0] + s + gainInt(12 / 10)), s24: sc(v0 + d1[1] - s, v0 + d1[1] + s + gainInt(1)) };
  } else {
    // repères : la perte des arrêts de la dernière année (table de Daniels) évitée au prorata de la période ; la répartition des intensités (Muñoz 2014)
    const an = P.filter((p) => p.b > now - 365 * DAY && p.prouvee);
    const perte = an.reduce((a, p) => a + (1 - fvdotPause(p.jours, E.croise ? E.croise(p.a, p.b) : false)), 0) * v0;
    const reg = (sem: number) => Math.min(perte, perte * sem / 52) * (erreurs.some((e) => e.id === 'E5') ? 1 : 0);
    sans = { s12: [arr(v0), arr(v0)], s24: [arr(v0), arr(v0)] };
    avec = { s12: sc(v0, v0 + reg(12) + gainInt(1)), s24: sc(v0, v0 + reg(24) + gainInt(1)) };
    SRC.length = 0; SRC.push('danielsPause', 'munoz2014');
  }
  if (gInt > 0 && !SRC.includes('munoz2014')) SRC.push('munoz2014');
  const km4 = moy(W.slice(-4).map((w) => w.km));
  const temps = [5000, 10000, 21097.5, 42195].map((m) => ({ m, t0: Math.round(predict(v0, m, km4)), t24: [Math.round(predict(avec.s24[1], m, km4)), Math.round(predict(avec.s24[0], m, km4))] as [number, number] }));
  const taper = erreurs.find((e) => e.id === 'E12' && e.confirme);
  return { vdot0: arr(v0), methode: M ? 'modele' : 'reperes', raison, modele: M ? { ...M, n: M.points.length, sigma: arr(M.sigma) } : undefined,
    sansChangement: sans, avecActions: avec, temps, course: taper ? taper.gain : null, src: SRC.concat(taper ? ['bosquet2007', 'mujika2003'] : []) };
}

/* ───────────── Approfondissements (P1 à P10) ───────────── */
// Analyses plus techniques, demandées par judo le 20 déc. 2026. Chacune n'apparaît que si les données le permettent ;
// « alerte » = elle révèle un point à corriger (l'action s'ajoute alors à la liste).

export type IdProfond = 'P1' | 'P2' | 'P3' | 'P4' | 'P5' | 'P6' | 'P7' | 'P8' | 'P9' | 'P10';
export interface Profond { id: IdProfond; titre: string; constat: string; lecture: string; action?: string; alerte: boolean; base: string; src: string[]; terrain: boolean; tableau?: { entetes: string[]; lignes: string[][] } }

/** Ce qui précède une course : 8 semaines de volume, répartition, longues, qualité, affûtage. */
export function avantCourse(S: Sortie[], t: number) {
  const A = S.filter((s) => s.r.date >= t - 56 * DAY && s.r.date < t - DAY / 2);
  const z = A.reduce((a, s) => [a[0] + s.z[0], a[1] + s.z[1], a[2] + s.z[2]], [0, 0, 0]); const tot = z[0] + z[1] + z[2];
  const base = A.filter((s) => s.r.date < t - 14 * DAY).reduce((a, s) => a + s.r.km, 0) / 6, fin = A.filter((s) => s.r.date >= t - 14 * DAY).reduce((a, s) => a + s.r.km, 0) / 2;
  return { km: A.reduce((a, s) => a + s.r.km, 0) / 8, n: A.length, facile: tot > 0 ? z[0] / tot : null, longues: A.filter((s) => s.r.mov >= 75 * 60).length,
    qualite: A.filter((s) => s.type === 'fractionne' || s.type === 'seuil').length / 8, affutage: base > 0 ? 1 - fin / base : null };
}

function p1(S: Sortie[], pts: PointV[]): Profond | null {
  // courses (pas les chronos saisis : on ne connaît pas ce qui les précède) avec 8 semaines de données avant
  const C = pts.filter((p) => S.some((s) => s.r.date === p.date) && S.some((s) => s.r.date < p.date - 49 * DAY));
  if (C.length < 4) return null;
  // performance relative : écart au VDOT médian des courses à ± 6 mois (retire la tendance de fond)
  const rel = C.map((p) => ({ p, d: p.vdot - med(C.filter((q) => Math.abs(q.date - p.date) < 183 * DAY).map((q) => q.vdot)), a: avantCourse(S, p.date) }));
  rel.sort((a, b) => b.d - a.d); const k = Math.max(1, Math.floor(rel.length / 3));
  const hauts = rel.slice(0, k), bas = rel.slice(-k);
  const m = (xs: typeof rel, f: (a: ReturnType<typeof avantCourse>) => number | null) => { const v = xs.map((x) => f(x.a)).filter((y): y is number => y != null); return v.length ? moy(v) : null; };
  const L: [string, (a: ReturnType<typeof avantCourse>) => number | null, (x: number) => string][] = [
    ['km par semaine', (a) => a.km, (x) => String(Math.round(x))], ['sorties sur 8 semaines', (a) => a.n, (x) => String(Math.round(x))],
    ['temps en facile', (a) => a.facile, pc], ['longues de 75 min et plus', (a) => a.longues, (x) => fr1(x)],
    ['séances de qualité par semaine', (a) => a.qualite, fr1], ['baisse de volume les 2 dernières semaines', (a) => a.affutage, pc]];
  const lignes = L.map(([n, f, fmt]) => { const h = m(hauts, f), b = m(bas, f); return [n, h == null ? '—' : fmt(h), b == null ? '—' : fmt(b)]; });
  const ecarts = L.map(([n, f]) => { const h = m(hauts, f), b = m(bas, f); return { n, r: h != null && b != null && Math.abs(b) > 1e-6 ? h / b - 1 : 0 }; }).sort((a, b) => Math.abs(b.r) - Math.abs(a.r));
  const top = ecarts.filter((e) => Math.abs(e.r) >= 0.15).slice(0, 2);
  return { id: 'P1', titre: 'Ce qui a marché pour toi', alerte: false, terrain: true, src: ['banister1991'],
    constat: k === 1 ? 'Ta meilleure course (par rapport à ton niveau du moment) comparée à ta moins bonne, sur les 8 semaines qui les ont précédées.' : `Tes ${k} meilleures courses (par rapport à ton niveau du moment) comparées à tes ${k} moins bonnes, sur les 8 semaines qui les ont précédées.`,
    lecture: top.length ? `${top.map((e) => `Avant tes meilleures courses, ${e.n} : ${e.r > 0 ? 'plus' : 'moins'} ${pc(Math.abs(e.r))}.`).join(' ')} Avec si peu de courses, c’est une piste, pas une preuve.` : 'Pas de différence nette entre ce qui a précédé tes meilleures et tes moins bonnes courses.',
    base: `${C.length} courses avec 8 semaines de sorties avant`, tableau: { entetes: ['', 'Meilleures', 'Moins bonnes'], lignes } };
}

function p2(S: Sortie[], pts: PointV[], now: number, cs: { cs: number; dp: number } | null): Profond | null {
  const C = S.filter((s) => s.course && s.jugeable && s.r.date > now - 730 * DAY && s.r.km >= 1.5);
  const par = new Map<number, Sortie>(); C.forEach((s) => { const k = Math.round(Math.log(s.r.km * 1000) * 4); const x = par.get(k); if (!x || s.plat < x.plat) par.set(k, s); });
  const P = [...par.values()]; let b: number | null = null;
  if (P.length >= 2 && Math.max(...P.map((s) => s.r.km)) / Math.min(...P.map((s) => s.r.km)) >= 2) {
    const X = P.map((s) => Math.log(s.r.km)), Y = P.map((s) => Math.log(s.plat * s.r.km)); const mx = moy(X), my = moy(Y);
    b = X.reduce((a, x, i) => a + (x - mx) * (Y[i] - my), 0) / X.reduce((a, x) => a + (x - mx) ** 2, 0);
  }
  if (b == null && !cs) return null;
  const lect: string[] = []; let alerte = false, action: string | undefined;
  if (b != null) {
    if (b > 1.08) { lect.push(`Ton exposant de fatigue est de ${String(b.toFixed(3)).replace('.', ',')} (norme 1,06) : tu perds plus que la moyenne quand la distance s’allonge. C’est l’endurance qui te limite, plus que la vitesse.`); alerte = true; action = 'Priorité au fond : volume facile, sortie longue, séances au seuil plutôt que de la VO2max.'; }
    else if (b < 1.04) { lect.push(`Ton exposant de fatigue est de ${String(b.toFixed(3)).replace('.', ',')} (norme 1,06) : tu tiens très bien la distance ; c’est la vitesse qui te limite.`); alerte = true; action = 'Ajouter du travail de VO2max et de vitesse (allures I et R), le fond est déjà là.'; }
    else lect.push(`Ton exposant de fatigue est de ${String(b.toFixed(3)).replace('.', ',')}, proche de la norme (1,06) : vitesse et endurance sont équilibrées.`);
  }
  if (cs) lect.push(`Vitesse critique ${mmss(1000 / cs.cs)}/km (limite haute de l’état stable, proche du 2e seuil), réserve D′ ${Math.round(cs.dp)} m (ce que tu peux courir au-dessus).`);
  return { id: 'P2', titre: 'Ton profil vitesse / endurance', alerte, action, terrain: false, src: ['riegel1981', 'jones2017', 'jones2019'],
    constat: b != null ? `${P.length} courses de distances différentes sur 2 ans, temps ramenés au plat.` : 'Meilleurs efforts de 3 à 20 min des 6 dernières semaines.',
    lecture: lect.join(' '), base: b != null ? `${P.length} distances` : 'meilleurs efforts' };
}

export function indicePolarisation(z: [number, number, number]): number | null {
  const tot = z[0] + z[1] + z[2]; if (tot <= 0) return null; const [a, b, c] = z.map((x) => x / tot);
  if (c > a) return null; if (c === 0) return 0; return Math.log10((a / Math.max(b, 0.01)) * c * 100);
}
function p3(S: Sortie[], now: number): Profond | null {
  const tranche = (j0: number, j1: number) => S.filter((s) => s.jugeable && s.r.date > now - j0 * DAY && s.r.date <= now - j1 * DAY).reduce((a, s) => [a[0] + s.z[0], a[1] + s.z[1], a[2] + s.z[2]] as [number, number, number], [0, 0, 0] as [number, number, number]);
  const an = tranche(365, 0), rec = tranche(84, 0); if (an[0] + an[1] + an[2] < 20 * 3600) return null;
  const pa = indicePolarisation(an), pr = indicePolarisation(rec);
  const tot = an[0] + an[1] + an[2]; const f = an.map((x) => x / tot);
  const type = f[0] > f[1] && f[1] > f[2] ? 'pyramidale' : pa != null && pa > 2 ? 'polarisée' : f[1] >= f[0] ? 'centrée sur le seuil' : 'ni polarisée ni pyramidale';
  return { id: 'P3', titre: 'Indice de polarisation', alerte: pa != null && pa <= 2 && f[1] > 0.15, terrain: false, src: ['treff2019', 'seiler2010', 'stoggl2014'],
    constat: `Sur 12 mois : indice ${pa == null ? 'non calculable (plus de dur que de facile)' : fr1(pa)}${pr != null ? ` ; 12 dernières semaines : ${fr1(pr)}` : ''} (au-dessus de 2,0 = polarisée).`,
    lecture: `Ta répartition ${type === 'ni polarisée ni pyramidale' ? 'n’est' : 'est'} ${type} (${pc(f[0])} facile, ${pc(f[1])} moyenne, ${pc(f[2])} dure). Les répartitions polarisée et pyramidale sont celles des meilleurs coureurs ; trop de moyenne coûte de la fraîcheur pour peu de gain.`,
    action: pa != null && pa <= 2 && f[1] > 0.15 ? 'Déplacer le temps d’intensité moyenne vers du facile, et garder 1 à 2 séances vraiment dures.' : undefined,
    base: `${Math.round(tot / 3600)} h de course jugeables` };
}

function p4(Q: ReturnType<typeof quotidien>, now: number): Profond | null {
  if (Q.length < 200) return null;
  const at = (j: number) => Q.find((q) => q.t >= now - j * DAY)?.ctl ?? null;
  const c0 = Q[Q.length - 1].ctl, c13 = at(91), c26 = at(182), pic = Math.max(...Q.filter((q) => q.t > now - 365 * DAY).map((q) => q.ctl));
  if (c13 == null || c26 == null || c26 <= 0) return null;
  const d26 = c0 / c26 - 1, d13 = c0 / c13 - 1; const plat = Math.abs(d26) < 0.05 && Math.abs(d13) < 0.05;
  return { id: 'P4', titre: 'Charge de fond (forme chronique)', alerte: plat || d26 < -0.15, terrain: true, src: ['banister1991', 'coggan'],
    constat: `Charge de fond (moyenne exponentielle 42 j) : ${Math.round(c0)} aujourd’hui, ${Math.round(c13)} il y a 3 mois, ${Math.round(c26)} il y a 6 mois ; pic de l’année ${Math.round(pic)}.`,
    lecture: plat ? 'Elle ne monte plus depuis 6 mois : sans surcharge progressive, le corps n’a plus de raison de s’adapter.' : d26 < -0.15 ? `Elle a baissé de ${pc(-d26)} en 6 mois : ta forme de fond s’érode.` : `Elle a ${d26 > 0 ? 'monté' : 'baissé'} de ${pc(Math.abs(d26))} en 6 mois.`,
    action: plat || d26 < -0.15 ? 'Remonter la charge de fond par blocs de 3 semaines en hausse (+5 à 10 %) puis 1 semaine allégée.' : undefined,
    base: `${Q.length} jours de charge` };
}

function p6(Q: ReturnType<typeof quotidien>, pts: PointV[], S: Sortie[]): Profond | null {
  const C = pts.filter((p) => S.some((s) => s.r.date === p.date && s.course));
  const L = C.map((p) => { const q = [...Q].reverse().find((x) => x.t < p.date - DAY / 2); return q && q.ctl > 5 ? { p, tsb: (q.ctl - q.atl) / q.ctl } : null; }).filter((x): x is { p: PointV; tsb: number } => !!x);
  if (L.length < 3) return null;
  const fatigue = L.filter((x) => x.tsb < -0.1);
  const lignes = L.slice(-8).reverse().map((x) => [jour(x.p.date), fr1(x.p.vdot), (x.tsb > 0 ? '+' : '') + pc(x.tsb)]);
  let lien = '';
  if (L.length >= 5) { const mx = moy(L.map((x) => x.tsb)), my = moy(L.map((x) => x.p.vdot)); const r = L.reduce((a, x) => a + (x.tsb - mx) * (x.p.vdot - my), 0) / Math.sqrt(L.reduce((a, x) => a + (x.tsb - mx) ** 2, 0) * L.reduce((a, x) => a + (x.p.vdot - my) ** 2, 0) || 1);
    lien = r > 0.3 ? ' Chez toi, plus tu arrives frais, meilleure est la course.' : ''; }
  return { id: 'P6', titre: 'Forme le jour des courses', alerte: fatigue.length >= Math.max(2, L.length * 0.4), terrain: true, src: ['banister1991', 'coggan'],
    constat: `${pl(fatigue.length, 'course')} sur ${L.length} courue${L.length > 1 ? 's' : ''} avec une fraîcheur nettement négative (fatigue plus de 10 % au-dessus de la forme).`,
    lecture: (fatigue.length ? 'Arriver fatigué au départ coûte souvent plus que les dernières séances n’ont rapporté.' : 'Tu arrives en général frais à tes courses.') + lien,
    action: fatigue.length >= Math.max(2, L.length * 0.4) ? 'Faire de chaque course visée l’aboutissement d’un affûtage (voir « Affûtage idéal »).' : undefined,
    base: `${L.length} courses`, tableau: { entetes: ['Course', 'VDOT', 'Fraîcheur'], lignes } };
}

/** Affûtage qui maximise la performance du modèle le jour J : durée 0 à 21 j, baisse de 20 à 80 % de la charge habituelle. */
export function affutageIdeal(M: Modele, semaineType: number[]): { jours: number; baisse: number; gain: number } {
  const charge = (jours: number, baisse: number) => { const out: { t: number; c: number }[] = []; for (let d = 120; d >= 1; d--) { const c = semaineType[(7 - (d % 7)) % 7]; out.push({ t: -d * DAY, c: d <= jours ? c * (1 - baisse) : c }); } return out; };
  const ref = perf(M, charge(0, 0), 0); let best = { jours: 0, baisse: 0, gain: 0 };
  for (let j = 4; j <= 21; j++) for (let b = 0.2; b <= 0.81; b += 0.1) { const g = perf(M, charge(j, b), 0) - ref; if (g > best.gain) best = { jours: j, baisse: Math.round(b * 100) / 100, gain: g }; }
  return best;
}
function p7(M: Modele | null, W: Semaine[]): Profond | null {
  if (!M) return null; const der = W.slice(-8).filter((w) => w.n > 0); if (der.length < 4) return null;
  const type = [0, 1, 2, 3, 4, 5, 6].map((j) => moy(der.map((w) => w.jours[j])));
  const A = affutageIdeal(M, type); if (!A.jours) return null;
  return { id: 'P7', titre: 'Affûtage idéal pour toi', alerte: false, terrain: !M.perso, src: ['fitzclarke1991', 'banister1991', 'bosquet2007'],
    constat: `D’après ${M.perso ? `ton propre modèle (forme ${M.tau1} j, fatigue ${M.tau2} j)` : 'le modèle avec des constantes usuelles (forme 42 j, fatigue 7 j ; pas assez de courses pour caler les tiennes)'} : ${A.jours} jours d’affûtage, charge baissée de ${pc(A.baisse)}.`,
    lecture: `Gain estimé le jour de la course : +${fr1(A.gain)} point de VDOT. ${M.perso ? 'Ces durées sont calées sur la façon dont ton corps a répondu.' : 'Les études trouvent 2 semaines et 41 à 60 % de baisse de volume, en gardant l’intensité.'}`,
    action: `Avant chaque course visée : ${A.jours} jours d’affûtage, volume baissé d’environ ${pc(A.baisse)}, intensité gardée.`, base: `${M.points.length} points de performance` };
}

function p8(S: Sortie[]): Profond | null {
  const C = S.filter((s) => s.course && s.jugeable && s.r.km >= 9.5 && S.some((x) => x.r.date < s.r.date - 49 * DAY)); if (!C.length) return null;
  const lignes: string[][] = []; let faibles = 0;
  for (const c of C.slice(-6).reverse()) {
    const cible = c.plat; let t = 0;
    S.filter((s) => s.r.date >= c.r.date - 56 * DAY && s.r.date < c.r.date - DAY / 2 && s.jugeable).forEach((s) => {
      const corr = D_PLUS_S * s.dpKm; const sp = (s.r.splits || []).filter((x) => x > 120 && x < 900);
      (sp.length >= 2 ? sp.map((x) => [x, x - corr]) : [[s.r.mov, s.plat]]).forEach(([d, p]) => { if (Math.abs(p / cible - 1) <= 0.03) t += sp.length >= 2 ? d : s.r.mov; });
    });
    if (t < c.r.mov) faibles++;
    lignes.push([jour(c.r.date), `${fr1(c.r.km)} km`, `${mmss(cible)}/km`, `${Math.round(t / 60)} min`]);
  }
  return { id: 'P8', titre: 'Spécificité avant les courses', alerte: faibles >= Math.max(1, lignes.length / 2), terrain: true, src: ['daniels', 'casado2022'],
    constat: `Temps couru à l’allure de la course (± 3 %) dans les 8 semaines avant chacune ; ${faibles ? `${faibles} sur ${lignes.length} avec moins que la durée de la course elle-même` : 'chaque fois au moins la durée de la course'}.`,
    lecture: 'Le corps s’adapte à ce qu’il fait : plus la course approche, plus l’entraînement doit ressembler à l’effort visé.',
    action: faibles ? 'Dans les 8 semaines avant une course, accumuler au moins une fois et demie sa durée à l’allure visée (blocs au seuil ou à l’allure marathon selon la distance).' : undefined,
    base: `${lignes.length} courses`, tableau: { entetes: ['Course', 'Distance', 'Allure', 'À l’allure avant'], lignes } };
}

function p9(S: Sortie[], now: number): Profond | null {
  const F = S.filter((s) => s.r.date > now - 365 * DAY && s.jugeable && s.type === 'footing' && s.r.capteur === 'ceinture' && (!s.r.hrQ || s.r.hrQ.ok) && (s.r.hrAvg || 0) > 80);
  const mois = new Map<number, number[]>(); F.forEach((s) => { const d = new Date(s.r.date); const k = d.getFullYear() * 12 + d.getMonth(); const ef = (1000 / s.plat) * 60 / (s.r.hrAvg as number); (mois.get(k) || mois.set(k, []).get(k)!).push(ef); });
  const M = [...mois.entries()].filter(([, v]) => v.length >= 2).sort((a, b) => a[0] - b[0]).map(([k, v]) => ({ k, ef: med(v) }));
  if (M.length < 4) return null;
  const mx = moy(M.map((x) => x.k)), my = moy(M.map((x) => x.ef)); const pente = M.reduce((a, x) => a + (x.k - mx) * (x.ef - my), 0) / M.reduce((a, x) => a + (x.k - mx) ** 2, 0);
  const t3 = (pente * 3) / my;
  return { id: 'P9', titre: 'Efficacité aérobie', alerte: t3 < 0.01, terrain: true, src: ['coggan', 'friel'],
    constat: `Vitesse à cardio égal sur tes footings (ceinture seulement), ${M.length} mois : ${t3 >= 0 ? '+' : '−'}${fr1(Math.abs(t3) * 100)} % tous les 3 mois.`,
    lecture: t3 >= 0.02 ? 'Ton moteur aérobie progresse : tu cours plus vite pour le même cardio.' : t3 >= 0.01 ? 'Ton moteur aérobie progresse lentement.' : 'Ton moteur aérobie ne progresse plus : à cardio égal, tu ne cours pas plus vite.',
    action: t3 < 0.01 ? 'Plus de volume en vraie endurance (allure facile, cardio stable) et de la régularité.' : undefined,
    base: `${F.length} footings à la ceinture` };
}

function p10(S: Sortie[], now: number): Profond | null {
  const L = S.filter((s) => s.r.date > now - 365 * DAY && s.r.mov >= 75 * 60 && s.jugeable && !s.course && (s.r.splits || []).filter((x) => x > 120 && x < 900).length >= 10);
  if (L.length < 4) return null;
  const fades = L.map((s) => { const sp = (s.r.splits || []).filter((x) => x > 120 && x < 900).slice(1); const k = Math.floor(sp.length / 3); return moy(sp.slice(-k)) / moy(sp.slice(0, k)) - 1; });
  const cad = L.map((s) => s.r.cadFade).filter((x): x is number => x != null);
  const f = med(fades), mauvais = fades.filter((x) => x > 0.03).length, c = cad.length ? med(cad) : null;
  return { id: 'P10', titre: 'Durabilité sur la longue', alerte: mauvais >= L.length * 0.5 || (c != null && c < -0.03), terrain: true, src: ['maunder2021', 'hunter2025'],
    constat: `Sur ${L.length} longues : dernier tiers ${f >= 0 ? 'plus lent' : 'plus rapide'} de ${fr1(Math.abs(f) * 100)} % que le premier (médiane), ${mauvais} avec plus de 3 % de perte${c != null ? ` ; cadence ${c >= 0 ? '+' : '−'}${fr1(Math.abs(c) * 100)} % en fin de sortie` : ''}.`,
    lecture: mauvais >= L.length * 0.5 ? 'Tu perds de la vitesse en fin de longue alors que l’effort devrait rester facile : la durabilité (résistance à la fatigue) te limite sur les longues distances.' : 'Tu tiens ton allure jusqu’au bout de tes longues.',
    action: mauvais >= L.length * 0.5 ? 'Allonger la longue par petites étapes, finir certaines longues à l’allure marathon, et du renforcement (mollets, hanches).' : undefined,
    base: `${L.length} longues avec temps au kilomètre` };
}

/* ───────────── Bilan ───────────── */

const IMPORTANCE: Record<IdErreur, number> = { E5: 1, E1: 0.9, E2: 0.85, E4: 0.8, E3: 0.75, E8: 0.7, E9: 0.65, E7: 0.6, E12: 0.55, E6: 0.5, E10: 0.45, E11: 0.4, E13: 0.35 };

export function bilan(E: EntreeBilan): Bilan {
  const brut = pointsCourses(E.runs).concat(E.points || []);
  const { ok: pts, ecartes } = pointsPropres(brut);
  const S = preparer(E, pts);
  const W = semaines(S, E.now);
  const P = pauses(S, E.now, E.preuve);
  const Q = quotidien(S, E.now);
  const tous = E.runs.filter((r) => r && r.km > 0 && r.mov > 0 && !r.outlier && r.date <= E.now);
  const vides = W.filter((w) => w.n === 0);
  const D: Donnees = {
    sorties: tous.length, debut: S.length ? S[0].r.date : null, fin: S.length ? S[S.length - 1].r.date : null, semaines: W.length,
    semainesVides: vides.length, semainesInconnues: E.preuve ? vides.filter((w) => !E.preuve!(w.t, w.t + WEEK)).length : 0,
    tours: tous.filter((r) => (r.laps || []).length > 1 || (r.reps?.reps || []).length >= 3).length,
    km: tous.filter((r) => !((r.laps || []).length > 1) && (r.splits || []).length >= 2).length,
    moyennes: tous.filter((r) => !((r.laps || []).length > 1) && !((r.splits || []).length >= 2) && !((r.reps?.reps || []).length >= 3)).length,
    ceinture: tous.filter((r) => r.capteur === 'ceinture').length, poignet: tous.filter((r) => r.capteur === 'poignet').length,
    sansCardio: tous.filter((r) => !r.hrAvg).length,
    sansDp: S.filter((s) => !s.dpConnu).length, vallonnees: S.filter((s) => s.dpConnu && s.dpKm >= 12).length,
    jugeables: S.filter((s) => s.jugeable).length, points: pts.length, ecartees: ecartes,
  };
  const now = E.now;
  const erreurs = [e1(S, now), e2(S, now), e3(W, P), e4(Q, now), e5(P, now, E.croise), e6(W), e7(S, now), e8(W, P), e9(W), e10(S, now), e11(S), e12(S), e13(S, now)]
    .filter((x): x is Erreur => !!x);
  erreurs.forEach((e) => { e.gravite = Math.round(Math.max(0, Math.min(1, e.gravite)) * 100) / 100; e.ordre = e.gravite * IMPORTANCE[e.id] * (e.confirme ? 1 : 0.5); });
  erreurs.sort((a, b) => b.ordre - a.ordre);
  const projection = projeter(E, S, W, pts, erreurs, P);
  const M = projection?.modele || null;
  const profond = [p1(S, pts), p2(S, pts, now, E.vitesseCritique || null), p3(S, now), p4(Q, now), p6(Q, pts, S), p7(M, W), p8(S), p9(S, now), p10(S, now)]
    .filter((x): x is Profond => !!x);
  const src = [...new Set(erreurs.flatMap((e) => e.src).concat(profond.flatMap((x) => x.src), projection?.src || []))];
  return { date: now, donnees: D, erreurs, profond, projection, src };
}
