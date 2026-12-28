import { zonesFc, enduranceSeuil, ENDURANCE } from './zonesfc.ts';
import { volumePropose } from './planrules.ts';
import { blocs, reprise as repriseApres } from './absences.ts';
export { erreurPeriode, joursAbsence } from './absences.ts'; // servis aux écrans avec le moteur (window.TempoEngine)
// Moteur de plan de Tempo v2 : profil (onboarding + montre + Strava) → plan semaine par semaine, et contrôles de sécurité.
// Calculs purs, testés dans app/test/engine.test.ts (dont les 200 profils simulés de l'audit du 3 décembre 2026).
// Sources : Daniels & Gilbert (VDOT), Frandsen 2025 (+10 % de la plus longue sortie), Seiler 2010 (80/20), Swain 1997 (cardio),
// Houmard 1992 et Mujika 2000 (désentraînement), Bosquet 2007 (affûtage), Vickers 2016 (marathon et volume). Les autres seuils
// sont des règles de terrain, dites comme telles dans l'appli.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { choisirFcMax } from './fcmax.ts';
import { evaluerSante, messageSante } from './sante.ts';
import { trailValide, distanceEffort, libelleTrail, longueMax, adapterSemaineV2 } from './trail.ts';
import { chargeAutres, chargeSemaine, chargeSeance } from './charge.ts';
/* Moteur de plan de Tempo v2 : profil (onboarding + montre + Strava) → plan semaine par semaine.
 Fonctions pures, sans DOM : utilisées par l'appli (plan.js) et par les tests (scripts/audit-200). */
export const fr = (n: number): string => (Math.round(n * 10) / 10).toString().replace('.', ',');
/** Niveau affiché (cahier du coach, lot 4, P3.1) : une décimale s'il vient d'un chrono ou d'un test, entier précédé de « ≈ »
 * et suivi de « estimé » s'il est estimé sans chrono (statut et volume, cardio) : ne pas afficher une précision non justifiée. */
export const vdotEstime = (src: unknown): boolean => /^estimé|cardio/i.test(String(src || ''));
export const niveauTexte = (vdot: number, estime: boolean): string => estime ? `≈ ${Math.round(vdot)} (estimé)` : fr(vdot);
export const mmss = (s: number): string => { s = Math.round(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const hms = (s: number): string => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
const clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
const K = (x: number): number => Math.max(1, Math.round(x));

/* ═════════ Daniels & Gilbert : VDOT ↔ temps ↔ allures ═════════ */
const vo2 = (v: number): number => -4.6 + 0.182258 * v + 0.000104 * v * v; // v en m/min
const pct = (t: number): number => 0.8 + 0.1894393 * Math.exp(-0.012778 * t) + 0.2989558 * Math.exp(-0.1932605 * t); // t en min
export const vdotOf = (m: number, sec: number): number => { const t = sec / 60; return vo2(m / t) / pct(t); };
export const timeOf = (vd: number, m: number): number => { let lo = 1, hi = 1000; for (let i = 0; i < 70; i++) { const t = (lo + hi) / 2; vo2(m / t) / pct(t) > vd ? lo = t : hi = t; } return (lo + hi) / 2 * 60; };
const vAt = (vd: number, f: number): number => { const target = vd * f; let lo = 50, hi = 800; for (let i = 0; i < 60; i++) { const v = (lo + hi) / 2; vo2(v) < target ? lo = v : hi = v; } return (lo + hi) / 2; }; // m/min à f × VO2max
const secPerKm = (v: number): number => 60000 / v;
// allures d'entraînement (Daniels) en s/km. R = allure de course sur le mile (Daniels), comme Progrès (core/analyse.ts) ;
// avant : allure du 1 500 m − 1,5 %, soit environ 2 % trop vite (un 400 m en 1:06 au lieu de 1:08 vers VDOT 66).
export interface Paces { E: [number, number]; M: number; T: number; I: number; R: number; REC: number; K3?: number; K5?: number; K10?: number }
// allures voisines, pour varier dans une même séance (pyramide, échelle, seuil qui finit plus vite) :
// K3 = allure de course du 3 km, K5 = du 5 km, K10 = du 10 km, au même VDOT (Daniels). Gardées en rapport de I
// (K3, K5) et de T (K10) pour suivre un test d’effort ou les allures de la semaine. Pour les coureurs lents, un 3 km
// dure plus que les 12 min où l'on tient la VO2 max et se court moins vite que I : K3 reste alors 1,5 % plus vite
// que I, et K10 1,5 % plus vite que T (règle de terrain, pour que l'écart se sente).
const ecarts = (vd: number) => { const I = secPerKm(vAt(vd, 0.975)), T = secPerKm(vAt(vd, 0.88));
  return { k3: Math.min(timeOf(vd, 3000) / 3 / I, 0.985), k5: Math.max(timeOf(vd, 5000) / 5 / I, 1.005), k10: Math.min(timeOf(vd, 10000) / 10 / T, 0.985) }; };
export const avecDerivees = <P extends Paces>(P: P, vd: number): P => { const e = ecarts(vd); return Object.assign(P, { K3: P.I * e.k3, K5: P.I * e.k5, K10: P.T * e.k10 }); };
export const pacesOf = (vd: number): Paces => {
  const T = secPerKm(vAt(vd, 0.88));
  // endurance : 70 à 80 % de la vitesse au seuil (core/zonesfc.ts, 25 déc. 2026 ; avant : E de Daniels, 65 à 74 % de la VO2max, plus vif)
  const P: any = { E: enduranceSeuil(T), M: timeOf(vd, 42195) / 42.195, T, I: secPerKm(vAt(vd, 0.975)), R: timeOf(vd, 1609.34) / 1.60934 };
  P.REC = P.E[1] + 10; return avecDerivees(P, vd);
};
// temps prédit : Daniels jusqu'au semi ; au-delà, correction par le volume (règle de terrain, d'après Vickers & Vertosick 2016 :
// les coureurs à petit volume courent le marathon plus lentement que l'équivalence ne le prévoit)
export const predict = (vd: number, m: number, kmWeek?: number): number => { const t = timeOf(vd, m); if (m <= 21100) return t; const pen = clamp((60 - (kmWeek || 0)) / 60, 0, 1) * 0.09 * (m / 42195); return t * (1 + pen); };

/* ═════════ Fusion des sources : quelle donnée gagne ═════════ */
// Ordre : mesuré (montre, Strava) > déclaré récent > déclaré ancien > estimé par défaut. Une valeur modifiée à la main
// dans l'onboarding (champ « ed ») passe devant la montre pour le profil (âge, sexe, taille, poids), jamais pour les mesures.
const DIST: Record<string, number> = { '800': 800, '1500': 1500, '3000': 3000, '5k': 5000, '10k': 10000, semi: 21097.5, mara: 42195 };
const KMB: Record<string, number> = { '0': 5, '10': 17, '25': 32, '40': 50, '60': 70 };
/** Coefficient du VDOT après une pause (tableau de Daniels, VDOT O2 2018 : FVDOT-1 sans sport croisé, FVDOT-2 avec ;
 *  rien jusqu'à 5 jours, puis ≈ −0,3 %/jour, plancher 0,80 / 0,90 dès 72 jours ; interpolé entre les lignes du tableau).
 *  La valeur 0,994 imprimée à 42 jours pour FVDOT-2 est une coquille (entre 0,955 et 0,934) : 0,944 retenu. */
const PAUSE_J = [5, 6, 7, 10, 14, 21, 28, 35, 42, 49, 56, 63, 70, 72];
const FVDOT1 = [1, 0.997, 0.994, 0.985, 0.973, 0.952, 0.931, 0.910, 0.889, 0.868, 0.847, 0.826, 0.805, 0.800];
const FVDOT2 = [1, 0.998, 0.997, 0.992, 0.986, 0.976, 0.965, 0.955, 0.944, 0.934, 0.923, 0.913, 0.902, 0.900];
export function fvdotPause(jours: number, croise = false): number {
  const T = croise ? FVDOT2 : FVDOT1;
  if (!(jours > PAUSE_J[0])) return 1;
  if (jours >= PAUSE_J[PAUSE_J.length - 1]) return T[T.length - 1];
  const i = PAUSE_J.findIndex((j) => j >= jours), a = PAUSE_J[i - 1], b = PAUSE_J[i];
  return T[i - 1] + (T[i] - T[i - 1]) * (jours - a) / (b - a);
}

export function merge(o: any): { profile: any; src: Record<string, string>; warn: string[] } {
  const src: Record<string, string> = {}, out: any = {}, warn: string[] = [];
  const pick = (k: any, cands: any) => { const c = cands.find(([, v]: any) => v !== undefined && v !== null && v !== '' && !(typeof v === 'number' && isNaN(v))); if (c) { out[k] = c[1]; src[k] = c[0]; } };
  const W: any = o.watch || {}, S: any = o.strava || {}, D: any = o.declared || {};
  pick('age', [['déclaré', D.ed && D.ed.naiss ? D.age : undefined], ['montre', W.age], ['déclaré', D.age]]);
  pick('sexe', [['déclaré', D.ed && D.ed.sexe ? D.sexe : undefined], ['montre', W.sexe], ['déclaré', D.sexe]]);
  pick('poids', [['déclaré', D.ed && D.ed.poids ? D.poids : undefined], ['montre', W.poids], ['déclaré', D.poids]]);
  // volume de départ = celui réglé dans l'onboarding (la montre ou Strava le préremplissent, la personne le confirme) ;
  // les mesures ne servent que s'il manque (demande de Julien, décembre 2026)
  const decl = Number.isFinite(+D.kmv) && +D.kmv > 0 ? Math.round(+D.kmv) : undefined;
  pick('kmWeek', [['déclaré', decl], ['montre', W.km4w], ['Strava', S.km4w], ['déclaré (tranche)', D.km != null ? KMB[D.km] : undefined]]);
  pick('long30', [['montre', W.long30], ['Strava', S.long30]]);
  // la plus longue sortie vraiment mesurée (montre, Strava) : seule elle sert de plancher à la sortie longue du plan
  // (cahier du coach, lot 2 ; avant : l'estimation à 30 % du volume aussi, d'où 33 km pour un spécialiste du 5 km)
  if (out.long30 !== undefined) out.long30Mes = out.long30;
  // volume réglé plus haut que ce que montrent les sorties récentes : la sortie longue de référence suit (25 % du volume)
  if (decl && out.long30 !== undefined && out.long30 < decl * 0.25) { out.long30 = Math.round(decl * 0.25); src.long30 = 'ajusté à ton volume'; }
  if (out.long30 === undefined && out.kmWeek !== undefined) { const nS = Math.max(1, +(o.goal && o.goal.sessions) || 3); out.long30 = Math.round(Math.max(out.kmWeek * 0.3, out.kmWeek / nS * 1.2)); src.long30 = 'estimé d’après ton volume et tes séances'; }
  // une plus longue sortie incompatible avec le volume (2 km pour 90 km par semaine) est corrigée : au moins 1/10 du volume
  if (out.long30 !== undefined && out.kmWeek) out.long30 = Math.max(out.long30, Math.round(out.kmWeek / 10), out.kmWeek >= 10 ? 4 : 0);
  // FC max : même règle que Progrès (core/fcmax.ts) — saisie, puis vue dans les sorties si elle est plausible, puis réglage de la
  // montre, puis formule d'âge. Avant, la plus haute valeur vue était prise sans contrôle : trop basse sans effort à fond.
  {
    const vues = [W.hrMaxMeasured, S.hrMaxMeasured].filter((v: any) => Number.isFinite(+v) && +v > 0).map(Number);
    const sx = out.sexe === 'f' || out.sexe === 'F' ? 'F' : out.sexe ? 'M' : null;
    const T: any = o.test || {}, tMax = Number.isFinite(+T.hrMax) && +T.hrMax >= 120 && +T.hrMax <= 230 ? +T.hrMax : null;
    const F = choisirFcMax({ saisie: tMax ?? D.fcmax, vue: vues.length ? Math.max(...vues) : null, montre: W.hrMaxMontre, age: out.age, sexe: sx });
    if (F.bpm != null) { out.hrMax = F.bpm; src.hrMax = F.src === 'saisie' ? (tMax != null ? 'test d’effort' : 'saisie') : F.src === 'mesurée' ? 'mesurée dans tes sorties' : F.src === 'montre' ? 'réglage de la montre' : sx === 'F' ? 'formule de Gulati' : 'formule de Tanaka'; }
  }
  pick('hrRest', [['test d’effort', o.test && Number.isFinite(+o.test.hrRest) && +o.test.hrRest >= 30 && +o.test.hrRest <= 100 ? +o.test.hrRest : undefined], ['montre', W.hrRest]]);
  // niveau : la meilleure performance, puis ajustée par ce que l'entraînement dit de l'évolution depuis.
  // Une performance ancienne n'est pas « périmée » : la personne a pu progresser comme régresser. Ce qui tranche :
  //  1) (retiré le 7 déc. 2026, cardio de montre jugé peu fiable par Julien) le cardio à l'entraînement ne corrige plus le chrono ;
  //  2) le volume et les pauses : une pause de 2 à 4 semaines coûte ≈ 4 % de VO2max (Houmard 1992),
  //     plus longue jusqu'à 8 % ; un volume en forte baisse coûte un peu ; le volume seul ne prouve pas un progrès ;
  //  3) sans aucune donnée : la performance est gardée telle quelle jusqu'à 12 mois, puis perd 0,4 % par mois (8 % au plus),
  //     ignorée après 3 ans ; la réponse « depuis, je m'entraîne moins » retire 3 %. Le plan se réajuste après 2 à 3 semaines.
  // date du jour : o.now (l'appli la passe toujours) ; `year` seul ne sert qu'aux tests reproductibles (3 décembre de l'année).
  // Avant, l'appli ne passait que l'année : dès janvier, chaque performance paraissait vieillie de 11 mois de trop.
  const now = Number.isFinite(+o.now) && +o.now > 0 ? +o.now : o.year ? Date.UTC(o.year, 11, 3) : Date.now(), DAY = 864e5, perfs: any[] = [];
  const tOf = (p: any) => p.t || (p.year ? Date.UTC(p.year, p.month != null ? p.month - 1 : 6, 15) : now);
  // « Jamais couru » déclaré dans l'onboarding : aucun chrono ni niveau d'avant ne fixe le plan (bug du 18 déc. 2026 : en
  // refaisant l'onboarding, les chronos saisis la première fois servaient encore ; refaire l'onboarding doit changer le plan)
  const jamais = D.cur === 'jamais';
  if (!jamais) (W.perfs || []).forEach((p: any) => perfs.push({ ...p, from: 'montre' }));
  if (!jamais) (S.perfs || []).forEach((p: any) => perfs.push({ ...p, from: 'Strava' }));
  if (!jamais) Object.entries(D.refs || {}).forEach(([k, r]: any) => { if (r && r.s && DIST[k]) perfs.push({ m: DIST[k], s: r.s, year: r.year, month: r.month, from: 'déclaré' }); });
  const runs = (W.runs && W.runs.length ? W.runs : S.runs) || [];
  const hrMaxM = out.hrMax, hrRestM = W.hrRest || S.hrRest;
  const cardio = (end: any) => { // médiane des 8 meilleures estimations sur les 90 jours qui finissent à `end`
    if (!hrMaxM || !hrRestM || hrMaxM - hrRestM < 40) return null;
    const est = runs.filter((r: any) => r.t <= end && r.t > end - 90 * DAY && r.hr && r.sec >= 1200 && r.km >= 3).map((r: any) => { const f = (r.hr - hrRestM) / (hrMaxM - hrRestM); if (f < 0.55 || f > 0.92) return null; const x = 3.5 + (vo2(r.km * 1000 / (r.sec / 60)) - 3.5) / f; return x > 20 && x < 90 ? x : null; }).filter(Boolean).sort((a: any, b: any) => b - a).slice(0, 8);
    if (est.length < 3) return null; const m = est.length >> 1; return est.length % 2 ? est[m] : (est[m - 1] + est[m]) / 2;
  };
  // dates de toutes les sorties de course (12 derniers mois, montre puis Strava) ; sinon les séances avec cardio (120 jours).
  // La pause ne se compte qu'à partir du début des données : avant, un chrono de juillet paraissait suivi d'une pause de
  // plusieurs semaines parce que les séances transmises commençaient 120 jours avant aujourd'hui (bug du 12 déc. 2026).
  const jours: number[] = (W.jours && W.jours.length ? W.jours : S.jours && S.jours.length ? S.jours : runs.map((r: any) => r.t)).filter((x: any) => x > 0);
  const debutDonnees = jours.length ? Math.min(...jours) : now;
  const croiseMesure: any[] | null = Array.isArray(W.croise) ? W.croise : Array.isArray(S.croise) ? S.croise : null;
  const SPORTS_CROISES = ['velo', 'natation', 'triathlon', 'skidefond', 'rando'];
  const longestGap = (from: any) => { const t0 = Math.max(from, debutDonnees); const ts = jours.filter((x) => x > t0).sort((a, b) => a - b); let g = 0, a = t0, b = t0, prev = t0; ts.concat(now).forEach((x: any) => { if (x - prev > g) { g = x - prev; a = prev; b = x; } prev = x; }); return { j: g / DAY, a, b }; };
  // sport croisé pendant la pause (Daniels, FVDOT-2) : vélo, natation, ski de fond ou marche en montagne enregistrés par la
  // montre pendant la pause, au moins 1 h par semaine de pause (règle de terrain de Tempo) ; sans ces données, les sports
  // déclarés dans l'onboarding
  const croiseEntre = (a: number, b: number) => croiseMesure ? croiseMesure.filter((x: any) => x && x.t > a && x.t < b && SPORTS_CROISES.includes(x.sport)).reduce((s: number, x: any) => s + (+x.sec || 0), 0) / 3600 >= Math.max(1, (b - a) / (7 * DAY))
    : (D.sports || []).some((x: string) => SPORTS_CROISES.includes(x));
  const adjust = (p: any) => {
    const t = tOf(p), months = (now - t) / (30.44 * DAY);
    if (months < 1) return { f: 1, why: '' };
    // plus de correction par le cardio à l'entraînement (avant : −10 à +6 % selon l'estimation de Swain) : choix de Julien
    // (7 déc. 2026), le cardio de la montre est souvent faux ; le niveau suit les chronos, les pauses et le volume.
    if (jours.some((x) => x > t)) {
      // niveau confirmé depuis : une séance ou un meilleur effort mesuré après ce chrono vaut au moins autant (à 0,5 point
      // près, et pas plus de 8 points au-dessus : sinon une mesure aberrante) ; pas de baisse pour une pause ou un volume en
      // baisse, que les séances démentent (choix de judo, 12 déc. 2026 : 5 km à 64 baissé à 58,8 alors que ses séances valaient 67)
      const raw = vdotOf(p.m, p.s), vaut = (x: number) => x >= raw - 0.5 && x <= raw + 8 && x < 85;
      const confirme = runs.some((r: any) => r.t > t && r.km >= 3 && r.sec > 0 && vaut(vdotOf(r.km * 1000, r.sec)))
        || [...(W.perfs || []), ...(S.perfs || [])].some((q: any) => q && q.m && q.s && tOf(q) > t && vaut(vdotOf(q.m, q.s)));
      if (confirme) return { f: 1, why: 'niveau confirmé par tes séances depuis' };
      // pause la plus longue depuis le chrono : tableau de Daniels (choix de judo, 12 déc. 2026 ; avant : paliers de Tempo
      // −4 % dès 2 semaines, −8 % dès 4 semaines, et jusqu'à −6 % pour un volume en baisse, sans source)
      const P = longestGap(t), gap = P.j, croise = gap > 5 && croiseEntre(P.a, P.b);
      const f = fvdotPause(gap, croise);
      const dj = (x: number) => new Date(x).toLocaleDateString('fr-BE', { day: 'numeric', month: 'short', timeZone: 'UTC' }); // dates de la pause : un seul chiffre possible (retour du coach, 19 déc. 2026 : « 9 ou 10 semaines »)
      return { f, why: f < 1 ? `−${fr((1 - f) * 100)} % : pause de ${gap >= 14 ? Math.round(gap / 7) + ' semaines' : Math.round(gap) + ' jours'} sans sortie (du ${dj(P.a)} au ${dj(P.b)}) depuis (tableau de Daniels${croise ? ', avec sport croisé' : ''})` : 'entraînement régulier depuis, valeur gardée' };
    }
    if (months > 36) return { f: 0, why: '' };
    let f = months > 12 ? 1 - Math.min(0.08, (months - 12) * 0.004) : 1; if (D.since === 'moins') f -= 0.03;
    return { f, why: f < 1 ? `−${fr((1 - f) * 100)} % : ${months > 12 ? 'performance de plus d’un an' : ''}${D.since === 'moins' ? (months > 12 ? ', ' : '') + 'entraînement en baisse depuis' : ''}` : '' };
  };
  const scored = perfs.map((p: any) => { const raw = vdotOf(p.m, p.s), a = adjust(p); return { ...p, raw, vd: raw * a.f, why: a.why, age: (now - tOf(p)) / (30.44 * DAY) }; }).filter((p: any) => p.raw > 15 && p.raw < 90 && p.vd > 0);
  // cohérence : une performance mesurée isolée, nettement au-dessus de toutes les autres (mesurées ou déclarées, sur d'autres
  // distances), est une erreur probable (GPS qui saute, vélo enregistré en course, temps mal lu) : écartée et signalée.
  // Seuil de 6 % : règle de terrain de Tempo (les VDOT d'un même coureur sur des distances différentes restent proches).
  const isolee = (p: any) => { const autres = scored.filter((q: any) => q !== p && q.m !== p.m); if (!autres.length) return false; return p.raw > Math.max(...autres.map((q: any) => q.raw)) * 1.06; };
  // les temps validés dans l'onboarding (moins de 2 ans) font référence : un temps mesuré plus de 8 % au-dessus du meilleur
  // d'entre eux est douteux (une seule séance aberrante donne souvent des « meilleurs temps » sur plusieurs distances à la fois)
  const declRec = scored.filter((p: any) => p.from === 'déclaré' && p.age <= 24);
  const plafond = declRec.length ? Math.max(...declRec.map((q: any) => q.raw)) * 1.08 : Infinity;
  // et le cardio à l'entraînement (Swain) : un temps mesuré plus de 15 % au-dessus du niveau qu'il indique est écarté
  const vCardio = cardio(now), plafondC = vCardio ? vCardio * 1.15 : Infinity;
  // et le niveau du plan en cours (D.niveauConnu) : un temps mesuré plus de 8 points au-dessus est écarté (bug du 8 déc. 2026 :
  // 10 km prévu en 55 min, puis en 26:14 après l'envoi d'une seule activité ; règle de terrain de Tempo)
  // et le chrono visé (bug du 12 déc. 2026 : 10 km visé en 49:00, estimé à 25 min) : un temps mesuré plus de 12 points
  // au-dessus du niveau de ce chrono est une erreur probable (vélo enregistré en course, GPS) ; personne ne vise deux fois
  // son temps. Le niveau du plan en cours n'est plus une référence s'il est lui-même au-dessus (règle de terrain de Tempo).
  const Gm = o.goal || {}, gM = Gm.dist === 'autre' ? (+Gm.km || 0) * 1000 : (GOALM as any)[Gm.dist] || 0;
  const vdCible = Gm.target > 0 && gM >= 800 ? vdotOf(gM, +Gm.target) : 0;
  const plafondT = vdCible > 15 && vdCible < 85 ? vdCible + 12 : Infinity;
  const niveauConnu = Number(D.niveauConnu) > 15 && Number(D.niveauConnu) <= plafondT ? Number(D.niveauConnu) : 0;
  const plafondN = niveauConnu ? niveauConnu + 8 : Infinity;
  const ecartees = scored.filter((p: any) => p.from !== 'déclaré' && (isolee(p) || p.raw > plafond || p.raw > plafondC || p.raw > plafondN || p.raw > plafondT));
  ecartees.forEach((p: any) => warn.push(`Ton ${lbl(p.m)} en ${hms(p.s)} (${p.from}) est bien plus rapide que tous tes autres temps : probablement une erreur de mesure, Tempo ne s’en sert pas.`));
  const measured = scored.filter((p: any) => p.from !== 'déclaré' && !ecartees.includes(p)), declared = scored.filter((p: any) => p.from === 'déclaré');
  const best = (arr: any) => arr.slice().sort((a: any, b: any) => b.vd - a.vd)[0];
  const bm = best(measured), bd = best(declared);
  // les temps saisis dans l'onboarding priment sur ceux trouvés dans les séances (meilleurs segments Strava ou montre),
  // comme le test d'effort prime sur la montre (choix de Julien, 7 déc. 2026) ; un écart net reste signalé.
  if (bm && bd && Math.abs(bm.raw - bd.raw) / bm.raw > 0.05 && Math.abs(bm.age - bd.age) < 6) warn.push(`Ton ${lbl(bd.m)} déclaré (${hms(bd.s)}) ne colle pas avec tes données mesurées (${lbl(bm.m)} en ${hms(bm.s)}) : Tempo garde ta saisie. Corrige-la dans Moi › Modifier mes réponses si elle n’est plus d’actualité.`);
  const lvl = bd || bm;
  // deux niveaux (cahier du coach, lot 2) : le meilleur chrono, toutes distances, donne la vitesse (VMA, répétitions) ;
  // le meilleur chrono de 3 000 m ou plus donne l'endurance (footings, sortie longue, marathon, seuil). Daniels conseille de
  // tirer les allures de la course la plus proche de l'effort visé : un 800 m rapide ne dit rien de l'endurance.
  // Écart d’un point au moins (règle de terrain de Tempo), sinon un seul niveau comme avant.
  if (lvl) {
    const pool = bd ? declared : measured, longues = pool.filter((p: any) => p.m >= 3000);
    const e = longues.length ? best(longues) : pool.slice().sort((a: any, b: any) => b.m - a.m)[0];
    if (e && lvl.vd - e.vd >= 1) { out.vdotE = Math.round(e.vd * 10) / 10; src.vdotE = `${e.from} · ${lbl(e.m)} en ${hms(e.s)}`; }
  }
  if (lvl) { out.vdot = Math.round(lvl.vd * 10) / 10; src.vdot = `${lvl.from} · ${lbl(lvl.m)} en ${hms(lvl.s)}${lvl.age >= 1 ? `, il y a environ ${Math.round(lvl.age)} mois` : ''}${lvl.why ? ` (${lvl.why})` : ''}`; }
  // niveau combiné (core/niveaucombine.ts, choix de judo du 18 déc. 2026) : toutes les sources pondérées par leur précision,
  // calculé par l'appli avec ce qu'elle a reçu ; il remplace le meilleur chrono quand il existe (un seul niveau, plus de vdotE)
  const NC: any = jamais ? null : o.niveau;
  // Version 2 (19 déc. 2026) : `plan` donne le niveau du plan, prudent quand l'estimation est incertaine (v − 0,43 σ), et un
  // niveau d'endurance (vdotE) quand il est plus bas d'un point que celui de vitesse, comme avant le niveau combiné.
  if (NC && Number(NC.vdot) > 15 && Number(NC.vdot) < 90) {
    const pv = NC.plan && Number(NC.plan.vdot) > 15 && Number(NC.plan.vdot) < 90 ? +NC.plan.vdot : +NC.vdot;
    out.vdot = Math.round(pv * 10) / 10; delete out.vdotE; delete src.vdotE;
    src.vdot = `niveau combiné · ${NC.n || 0} source${(NC.n || 0) > 1 ? 's' : ''} (fourchette ${fr(NC.bas)}–${fr(NC.haut)})${NC.principale ? `, surtout ${NC.principale}` : ''}`;
    if (NC.plan && Number(NC.plan.vdotE) > 15 && +NC.plan.vdotE < pv - 1) { out.vdotE = Math.round(+NC.plan.vdotE * 10) / 10; src.vdotE = `niveau combiné · endurance (3 000 m et plus, seuil)`; }
  }
  // pas de performance du tout, mais du cardio : niveau estimé par le cardio seul (prudent)
  else if (!lvl && !jamais) { const c = cardio(now); if (c) { out.vdot = Math.round(c * 10) / 10; src.vdot = 'estimé par ton cardio à l’entraînement (90 derniers jours)'; } }
  out.status = D.cur || (out.kmWeek > 0 ? 'reg' : 'jamais');
  out.years = D.dur || null;
  out.sports = D.sports || []; out.hoursOther = D.h; out.terrain = D.terrain || [];
  out.health = D.sante || {};
  out.santeAccord = Number(D.santeAccord) > 0 ? Number(D.santeAccord) : null; // date de l'accord du médecin (Plan)
  // conflit de volume : déclaré très différent du mesuré
  // pas d'avertissement « Tempo part du mesuré » : le volume réglé dans l'onboarding fait foi
  return { profile: out, src, warn };
}
export const lbl = (m: number): string => ({ 800: '800 m', 1500: '1 500 m', 3000: '3 000 m', 5000: '5 km', 10000: '10 km', 21097.5: 'semi', 42195: 'marathon' })[m] || `${fr(m / 1000)} km`;

/* ═════════ Séances (même structure que l'écran Plan) ═════════ */
export function kit(P: Paces, hr: { vt1: number; vt2: number; z?: number[] } | null): any {
  const paceMid = (k: string): number => k === 'E' ? (P.E[0] + P.E[1]) / 2 : k === 'REC' ? P.REC + 10 : k === 'hill' ? P.E[0] : k === 'fart' ? (P.E[0] + P.T) / 2 : (P as any)[k] as number;
  const recSec = (g: any) => !g.rec ? 0 : g.rec.how === 'descente' ? (g.t || 30) * 1.3 : g.rec.t || (g.rec.how === 'marche' ? g.rec.d * 0.75 : g.rec.d / 1000 * (P.REC + 30));
  const repKm = (g: any) => g.n * (g.d ? g.d / 1000 : g.t / paceMid(g.p)) + (g.n - 1) * (!g.rec || g.rec.how === 'marche' ? 0 : g.rec.d ? g.rec.d / 1000 : recSec(g) / (P.REC + 30));
  const segKm = (g: any) => g.k === 'rep' ? repKm(g) : g.k === 'strides' || g.k === 'drills' ? 0 : g.k === 'walk' ? g.n * (g.run / paceMid('E') + g.walk / 570) : g.km;
  const segSec = (g: any) => g.k === 'rep' ? g.n * (g.t || g.d / 1000 * paceMid(g.p)) + (g.n - 1) * recSec(g) : g.k === 'strides' ? g.n * 60 : g.k === 'drills' ? 300 : g.k === 'walk' ? g.n * (g.run + g.walk) : g.km * paceMid(g.p || 'E');
  const specKm = (sp: any) => sp ? Math.max(1, Math.round(sp.seq.reduce((a: any, g: any) => a + segKm(g), 0))) : 0;
  // sortie longue : sa partie facile se compte à `lp` (borne rapide de l'endurance, revue coach des 500 plans, déc. 2026 :
  // la longue courue au milieu de la plage était 35 % plus lente que l'allure marathon ; repère 10 à 20 %, Pfitzinger)
  const specSec = (sp: any) => sp ? sp.seq.reduce((a: any, g: any) => a + (sp.lp && g.k === 'run' && g.p === 'E' ? g.km * sp.lp : segSec(g)), 0) : 0;
  const z = hr && hr.z;
  const HR: Record<string, string> = z ? { E: `FC < ${z[1]}`, REC: `FC < ${z[0]}`, M: `FC ${z[1]}–${z[2]}`, T: `FC ${z[2]}–${z[3]}`, I: `FC ≥ ${z[3]} en fin de bloc`, R: 'cardio sans objet, trop court', hill: 'effort fort, contrôlé', fart: 'au ressenti' }
    : hr ? { E: `FC < ${hr.vt1}`, REC: `FC < ${hr.vt1 - 10}`, M: `FC ${hr.vt1 - 2}–${hr.vt1 + 8}`, T: `FC ${hr.vt2}–${hr.vt2 + 8}`, I: `FC ≥ ${hr.vt2 + 8} en fin de bloc`, R: 'cardio sans objet, trop court', hill: 'effort fort, contrôlé', fart: 'au ressenti' }
    : { E: 'aisance respiratoire : tu peux parler', REC: 'très facile', M: 'soutenu, phrases courtes', T: 'quelques mots', I: 'très dur, pas de phrase', R: 'vite et relâché', hill: 'effort fort, contrôlé', fart: 'au ressenti' };
  // allure 10 km : haut de Z4 (zones de Karvonen) ou un peu au-dessus du 2e seuil (test d'effort)
  Object.assign(HR, { K3: HR.I, K5: HR.I, K10: z ? `FC ${Math.round((z[2] + z[3]) / 2)}–${z[3]}` : hr ? `FC ${hr.vt2 + 4}–${hr.vt2 + 10}` : 'quelques mots, à peine' });
  const ZONE: Record<string, string> = { E: 'Z1–Z2', REC: 'Z1', M: 'Z3', T: 'Z4', I: 'Z5', R: 'Z5+', hill: 'Z5', fart: 'Z2–Z4', K3: 'Z5', K5: 'Z5', K10: 'Z4' };
  const tps = (sec: any) => sec < 60 ? `${sec} s` : sec % 60 ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : `${sec / 60} min`;
  const mk = (t: any, f: any, seq: any, o: any = {}) => { const spec = { seq, ...o }; const s: any = { t, f, spec, renfo: !!o.renfo }; s.km = specKm(spec); s.sec = specSec(spec); return s; };
  // échauffement et retour au calme : 5 km au plus, le volume en trop va aux footings (ou au footing du matin)
  const wu = (km: any) => ({ k: 'wu', km: Math.min(km, 5), p: 'E' }), cd = (km: any) => ({ k: 'cd', km: Math.min(km, 5), p: 'REC' });
  const S = {
    footing: (km: any, o: any = {}) => mk(o.title || 'Footing', 'e', [{ k: 'run', km: K(km), p: o.rec ? 'REC' : 'E' }, ...(o.strides ? [{ k: 'strides', n: o.strides }] : [])], { zone: o.rec ? ZONE.REC : ZONE.E, hr: o.rec ? HR.REC : HR.E, renfo: o.renfo }),
    runwalk: (n: any, run: any, walk: any, o: any = {}) => mk(o.title || `Course-marche ${n} × (${tps(run)} course + ${tps(walk)} marche)`, 'e', [{ k: 'walk', n, run, walk, p: 'E' }], { zone: 'Z1–Z2', hr: HR.E, renfo: o.renfo }),
    longue: (km: any, am: any = null, o: any = {}) => {
      km = K(km);
      if (!am) return mk(o.title || 'Sortie longue', 'l', [{ k: 'run', km, p: 'E' }], { zone: 'Z2', hr: HR.E, fuel: km * P.E[0] > 75 * 60, renfo: o.renfo, lp: Math.round(P.E[0]) });
      const core = am.n * am.km + (am.n - 1);
      return mk(`Sortie longue · ${am.n > 1 ? `${am.n} × ${fr(am.km)} km` : fr(am.km) + ' km'} à l’allure ${am.p === 'T' ? 'semi' : 'marathon'}`, 'l', [{ k: 'run', km: Math.max(4, km - core), p: 'E' }, { k: 'rep', n: am.n, d: am.km * 1000, p: am.p || 'M', rec: am.n > 1 ? { d: 1000, how: 'trot facile' } : null }], { zone: 'Z2 + Z3', hr: `${HR.E}, puis ${HR.M}`, fuel: true, renfo: o.renfo, lp: Math.round(P.E[0]) });
    },
    seuil: (km: any, n: any, min: any, o: any = {}) => { const g = { k: 'rep', n, t: min * 60, p: 'T', rec: { t: Math.max(60, Math.round(min / 5) * 60), how: 'trot' } }; const core = repKm(g); const w = Math.max(2, Math.round((km - core) / 2)), c = Math.max(1, K(km - core - w));
      return mk(`Seuil ${n} × ${min} min`, 'q', [wu(w), { k: 'drills' }, { k: 'strides', n: 3 }, g, cd(c)], { zone: ZONE.T, hr: HR.T, renfo: o.renfo }); },
    vma: (km: any, n: any, d: any, o: any = {}) => { const g = { k: 'rep', n, d, p: 'I', rec: { t: Math.max(60, Math.round(d / 1000 * P.I * 0.85 / 30) * 30), how: 'trot' }, lap: true }; const core = repKm(g); const w = Math.max(2, Math.round((km - core) / 2)), c = Math.max(1, K(km - core - w));
      return mk(`VMA ${n} × ${d} m`, 'v', [wu(w), { k: 'drills' }, { k: 'strides', n: 4 }, g, cd(c)], { zone: ZONE.I, hr: HR.I, piste: !!o.piste, renfo: o.renfo }); },
    vitesse: (km: any, n: any, d: any, o: any = {}) => { const g = { k: 'rep', n, d, p: 'R', rec: { d, how: d <= 200 ? 'marche' : 'trot' }, lap: true }; const core = repKm(g); const w = Math.max(2, Math.round((km - core) / 2)), c = Math.max(1, K(km - core - w));
      return mk(`Vitesse ${n} × ${d} m`, 'v', [wu(w), { k: 'drills' }, { k: 'strides', n: 4 }, g, cd(c)], { zone: ZONE.R, hr: HR.R, piste: !!o.piste, renfo: o.renfo }); },
    cotes: (km: any, n: any, sec: any, o: any = {}) => { const g = { k: 'rep', n, t: sec, p: 'hill', rec: { how: 'descente' } }; const core = repKm(g); const w = Math.max(2, K(km - core - 1.5));
      return mk(`Côtes ${n} × ${tps(sec)}`, 'v', [wu(w), { k: 'drills' }, g, cd(Math.max(1, K(km - core - w)))], { zone: ZONE.hill, hr: HR.hill, renfo: o.renfo }); },
    fartlek: (km: any, n: any, o: any = {}) => { const g = { k: 'rep', n, t: 60, p: 'fart', rec: { t: 60, how: 'trot' } }; const core = repKm(g); const w = Math.max(2, K(km - core - 1.5));
      return mk(`Footing et ${n} × 1 min allègres`, 'e', [wu(w), g, cd(Math.max(1, K(km - core - w)))], { zone: ZONE.fart, hr: HR.fart, renfo: o.renfo }); },
    allure: (km: any, n: any, dkm: any, p: any, o: any = {}) => { const g = { k: 'rep', n, d: dkm * 1000, p, rec: { t: p === 'M' ? 120 : 90, how: 'trot' } }; const core = repKm(g); const w = Math.max(2, Math.round((km - core) / 2)), c = Math.max(1, K(km - core - w));
      return mk(`Allure ${o.label || 'marathon'} ${n} × ${fr(dkm)} km`, 'q', [wu(w), { k: 'strides', n: 3 }, g, cd(c)], { zone: ZONE[p], hr: HR[p], renfo: o.renfo }); },
    // plusieurs blocs dans une séance (pyramide, échelle, 30/30, fartlek Mona…) : chaque bloc est un groupe « rep » ;
    // « apres » = trot entre deux blocs (en secondes), écrit comme un segment de récupération
    blocs: (km: any, title: any, f: any, groups: any[], o: any = {}) => {
      const seq: any[] = []; let core = 0;
      groups.forEach((g0: any, i: number) => {
        const { apres, ...g1 } = g0; const G = { k: 'rep', rec: null, ...(g1.d ? { lap: true } : {}), ...g1 }; seq.push(G); core += repKm(G);
        if (apres && i < groups.length - 1) { const kr = apres / (P.REC + 30); seq.push({ k: 'run', km: Math.round(kr * 100) / 100, p: 'REC', label: 'Récupération', note: `${tps(apres)} de trot` }); core += kr; }
      });
      const w = Math.max(2, Math.round((km - core) / 2)), c = Math.max(1, K(km - core - w));
      const warm = f === 'e' ? [wu(w)] : [wu(w), { k: 'drills' }, { k: 'strides', n: 3 }];
      return mk(title, f, [...warm, ...seq, cd(c)], { zone: o.zone, hr: o.hr, piste: !!o.piste, renfo: o.renfo, jeu: o.jeu || null });
    },
    // footing progressif : facile, puis allure marathon, puis seuil sur la fin
    progressif: (km: any, o: any = {}) => { km = K(km); const a = Math.max(2, Math.round(km * 0.5)), b = Math.max(1, Math.round(km * 0.3)), c = Math.max(1, km - a - b);
      return mk('Footing progressif', 'q', [{ k: 'run', km: a, p: 'E', label: `${fr(a)} km facile` }, { k: 'run', km: b, p: 'M', label: `${fr(b)} km plus soutenu` }, { k: 'run', km: c, p: 'T', label: `${fr(c)} km au seuil` }, cd(1)], { zone: 'Z2 → Z4', hr: `${HR.E}, puis ${HR.T}`, renfo: o.renfo }); },
    // forme courte de la qualité (cahier du coach, lot 4) : quand la séance ne tient pas dans le temps disponible, on garde
    // son intention avec 5 min d'échauffement, 5 min d'éducatifs, un bloc de 8 à 12 min et 5 min de retour au calme (25 min
    // au moins). Avant : remplacée par un footing, et P08 (30 min par séance) n'avait aucune séance de qualité en 12 semaines.
    court: (kind: any, durMax: number, o: any = {}) => {
      const B: any = {
        T: [3, (n: any) => `Seuil ${n} × 3 min`, 'q', { t: 180, p: 'T', rec: { t: 60, how: 'trot' } }],
        I: [6, (n: any) => `VMA ${n} × 1 min`, 'v', { t: 60, p: 'I', rec: { t: 60, how: 'trot' } }],
        R: [8, (n: any) => `Vitesse ${n} × 20 s`, 'v', { t: 20, p: 'R', rec: { t: 70, how: 'marche' } }],
        M: [2, (n: any) => `Allure marathon ${n} × 6 min`, 'q', { t: 360, p: 'M', rec: { t: 60, how: 'trot' } }],
        SEMI: [2, (n: any) => `Allure semi ${n} × 5 min`, 'q', { t: 300, p: 'T', rec: { t: 60, how: 'trot' } }],
        hill: [6, (n: any) => `Côtes ${n} × 30 s`, 'v', { t: 30, p: 'hill', rec: { how: 'descente' } }],
        hillL: [3, (n: any) => `Côtes longues ${n} × 2 min · effort seuil`, 'q', { t: 120, p: 'hill', rec: { how: 'descente' } }],
        fart: [6, (n: any) => `Footing et ${n} × 1 min allègres`, 'e', { t: 60, p: 'fart', rec: { t: 60, how: 'trot' } }],
      };
      const b = B[kind === 'TN' ? 'T' : kind] || B.fart; const [n0, title, f, g0] = b;
      let kmW = Math.round(300 / paceMid('E') * 10) / 10, kmC = Math.round(300 / P.REC * 10) / 10;
      const g: any = { k: 'rep', n: n0 + (o.plus ? 1 : 0), ...g0 };
      const zo = kind === 'hillL' ? { zone: ZONE.T, hr: HR.T } : { zone: ZONE[g.p] || ZONE.fart, hr: HR[g.p] || HR.fart };
      const make = () => mk(title(g.n), f, [{ k: 'wu', km: kmW, p: 'E' }, { k: 'drills' }, { ...g }, { k: 'cd', km: kmC, p: 'REC' }], { ...zo, court: true, piste: !!o.piste, renfo: o.renfo });
      let s = make();
      while (s.sec > durMax * 1.05 && g.n > 2) { g.n--; s = make(); }
      // le reste du temps prévu va à l'échauffement et au retour au calme (sinon le volume part au footing suivant)
      const extra = Math.min((o.km || 0) - s.km, (durMax - s.sec) / paceMid('E'));
      if (extra >= 0.5) { kmW = Math.round((kmW + extra / 2) * 10) / 10; kmC = Math.round((kmC + extra / 2) * 10) / 10; s = make(); }
      return s;
    },
    // test de fin de cycle (objectif « Progresser ») : un chrono à fond qui recale les allures
    test: (d: number) => mk(`Test ${d / 1000} km · à fond`, 'q', [wu(1.5), { k: 'drills' }, { k: 'strides', n: 3 }, { k: 'rep', n: 1, d, p: d <= 3000 ? 'K3' : 'K5', rec: null, lap: true }, cd(1)], { zone: ZONE.K5, hr: 'au ressenti : à fond', test: d }),
    repos: () => ({ t: 'Repos', f: 'r', spec: null, km: 0, sec: 0, renfo: false }),
    race: (m: any, name: any, goal: any) => ({ t: name, f: 'race', km: Math.round(m / 100) / 10, sec: goal, spec: { seq: [{ k: 'run', km: m / 1000, p: m >= 21000 ? 'M' : 'T' }], zone: 'course', hr: '' } })
  };
  return { S, specKm, specSec, paceMid, repKm, segSec, HR, ZONE };
}

/* ═════════ Le plan ═════════ */
const GOALM: Record<string, number> = { '1500': 1500, '3000': 3000, '5k': 5000, '10k': 10000, semi: 21097.5, mara: 42195 };
const MINW: Record<string, number> = { '1500': 4, '3000': 4, '5k': 4, '10k': 6, semi: 8, mara: 12, trail: 10, autre: 6 };
const DAYS = ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'];
// volume de référence au pic (km/sem) pour un coureur de VDOT 50 avec 5 sorties ; × niveau ; règle de terrain inspirée des plans de Daniels et Pfitzinger
const PEAK: Record<string, number> = { '1500': 50, '3000': 50, '5k': 48, '10k': 55, semi: 62, mara: 75, autre: 55 };
// part de la semaine que la sortie longue ne dépasse pas (cahier du coach, lot 2 ; avant : rien, jusqu'à 69 à 78 % de la
// semaine). Règle de terrain d'après les plans de Pfitzinger et Higdon : 35 % ; semi avec 4 sorties ou moins : 40 % ;
// marathon et trail long : 50 % avec 4 sorties ou moins (plans « novice » de Higdon), 45 % au-delà. Avec 3 sorties, 50 %
// (Higdon novice : 3 footings courts et la sortie longue), avec 2 sorties, 62 % : sinon un footing devrait dépasser la sortie
// longue pour remplir la semaine.
// semi avec 3 sorties : 55 % (audit du 18 déc. 2026 ; plans débutants de Higdon : 16 km de sortie longue pour ~30 km par
// semaine) ; avant, 50 % faisait passer 9 semis au 10 km avec 3 sorties de 45 à 60 min
/* part de la semaine que la sortie longue ne dépasse pas. Retour du coach (19 déc. 2026) : à 3 sorties, le semi passe de 55 à
   50 % ; dès 50 ans avec 4 sorties ou moins, 5 points de moins (tendons et articulations récupèrent plus lentement ; règle de terrain, pas de seuil publié) */
export const partLongueMax = (goalM: number, n: number, age?: number): number => {
  // revue coach des 500 plans (25 déc. 2026) : 85 plans à 50 % de la semaine ou plus ; repère 25 à 35 %, 40 à 45 % au plus
  // avec 3 sorties (Pfitzinger, Daniels) → 45 % au plus, 50 % avec 2 sorties ; le marathon garde 50 % à 4 sorties et moins
  // (Higdon : 32 km de longue pour ≈ 64 km au pic), sinon la longue ne dépasse pas 22 km sous 55 km/sem
  const p = Math.max(goalM >= 42000 ? (n <= 4 ? 0.5 : 0.45) : goalM >= 21000 && n <= 4 ? 0.45 : 0.35, n <= 2 ? 0.5 : n === 3 ? 0.45 : 0); // semi à 4 sorties : 45 % (revue des 1000 plans : longue de 11 km pour 33 km/sem ; Higdon : 16 km pour ≈ 32)
  return (age || 0) >= 50 && n <= 4 ? Math.max(0.35, p - 0.05) : p; // à 5 sorties et plus, la part est déjà basse (45 % marathon)
};
function core(input: any): any {
  const { profile: Pf, src, warn } = merge(input), G = input.goal || {};
  const notes = [], H = Pf.health || {};
  // santé (core/sante.ts, cahier du coach, P0.1) : niveau 3 = avis médical avant l'intensité (endurance douce, pas de course),
  // niveau 4 = symptôme (aucune séance) ; l'accord du médecin indiqué dans l'appli lève les deux
  const SA = evaluerSante(H, Pf.santeAccord), stop = SA.niveau >= 3, sansSeance = SA.niveau === 4;
  // autres sports (cahier du coach, lot 3, P2.3) : heures de l'onboarding (tranches, course comprise), moins les heures de
  // course du volume actuel (allure d'endurance du niveau, 6:30/km sans niveau) ; charge estimée (core/charge.ts)
  const hCourse = (Pf.kmWeek || 0) * (Pf.vdot ? (pacesOf(Pf.vdot).E[0] + pacesOf(Pf.vdot).E[1]) / 2 : 390) / 3600;
  const AU = chargeAutres(Pf.sports, Pf.hoursOther, hCourse);
  const injured = H.blessure === 'oui', pregnant = H.grossesse === 'oui';
  // débutant, reprise ou régulier (cahier du coach, lot 2) : moins de 8 km par semaine ne fait pas un débutant quand on a
  // déjà couru (un chrono, ou deux ans de pratique et plus) : c'est une reprise, en footing continu dès la 1re semaine.
  // Avant : tout coureur sous 8 km/sem partait en course-marche (P30, semi en 1:40 il y a 10 mois).
  const aRef = !!Pf.vdot && !/estimé/.test(src.vdot || '');
  const reprise = Pf.status !== 'jamais' && (Pf.kmWeek || 0) < 8 && (aRef || ['2-5', '5p'].includes(Pf.years));
  const beginner = Pf.status === 'jamais' || ((Pf.kmWeek || 0) < 8 && !reprise);
  // trail : distance et D+ ; le plan se calcule sur le km-effort ITRA (core/trail.ts), la course garde son vrai nom
  const TR = G.dist === 'trail' ? trailValide({ km: G.km || 10, dplus: G.dplus || 0 }) : null;
  const goalM = TR ? distanceEffort(TR) : G.dist === 'autre' ? (G.km || 10) * 1000 : GOALM[G.dist] || 10000;
  const nomCourse = TR ? libelleTrail(TR) : lbl(goalM);
  const courseVoulue = G.type === 'course' && G.weeks != null;
  const course = courseVoulue && !stop; // plan de course suspendu tant que la santé le demande
  let weeks = courseVoulue ? G.weeks : 12;
  const minW = MINW[G.dist] || 6;
  if (course && weeks < minW) notes.push({ k: 'court', t: `${weeks} semaine${weeks > 1 ? 's' : ''} pour un ${nomCourse} : c’est court. Plan d’entretien, rappels d’allure, puis affûtage.` });
  if (weeks > 30) { notes.push({ k: 'long', t: `Course dans ${weeks} semaines : Tempo construit un plan de 24 semaines et te propose d’entretenir ta forme avant.` }); weeks = 24; }
  weeks = Math.max(1, weeks);
  // séances et jours (cahier du coach, P0.4) : « séances » est le total de la semaine, footings du matin compris ;
  // jours de course = total − jours doublés. Avant : n = min(séances, jours cochés), puis les footings du matin en plus.
  const n0 = clamp(+G.sessions || 3, 1, 14);
  const days = (G.days && G.days.length ? G.days : DAYS.slice(0, Math.min(7, n0))).slice().sort((a: any, b: any) => DAYS.indexOf(a) - DAYS.indexOf(b));
  const dbl0 = G.bi === 'oui' && !beginner ? clamp(+G.doubles || 0, 0, Math.floor(n0 / 2)) : 0;
  let n = Math.min(n0 - dbl0, days.length);
  let doubles = Math.min(dbl0, n);
  const dayIdx = (d: any) => DAYS.indexOf(d);
  const longDay = days.includes(G.long) ? G.long : days[days.length - 1];
  // jours de qualité : pas la veille ni le lendemain de la sortie longue, pas deux de suite (nombre selon le total de séances)
  // coureur confirmé (demande de judo, 8 déc. 2026, modèle Hansons : 3 séances clés) : 3 séances de qualité et la sortie
  // longue avec 6 sorties et plus, dès 6 mois de course, sans blessure, avant 50 ans, moins de 6 h d'autres sports.
  // Hansons (2016) donne 3 séances clés à tous les niveaux, débutants compris : plus de seuil de VDOT (avant : VDOT ≥ 50 et
  // 2 ans de course, règle de Tempo retirée le 9 déc. 2026, demande de judo « des vrais entraînements »)
  const confirme = !stop && !pregnant && !beginner && !reprise && !injured && (Pf.age || 0) < 50 && AU.heures < 6 && !(AU.impact && AU.heures >= 3)
    && Pf.years !== 'lt6' && n >= 6;
  // 2 séances de qualité dès 4 sorties pour un coureur de plus de 6 mois sans blessure ni reprise (Daniels 2Q, Pfitzinger ;
  // revue coach des 500 plans, 25 déc. 2026 : 49 coureurs sur 53 à 4 sorties et VDOT ≥ 45 n'en avaient qu'une)
  const deux = n + doubles >= 5 || (n >= 4 && Pf.years !== 'lt6' && !injured && !reprise);
  const nQual = stop || pregnant ? 0 : beginner ? (n >= 3 ? 1 : 0) : confirme ? 3 : deux ? 2 : n + doubles >= 2 ? 1 : 0;
  const adj = (a: any, b: any) => Math.abs(dayIdx(a) - dayIdx(b)) === 1 || Math.abs(dayIdx(a) - dayIdx(b)) === 6;
  // le jour de piste choisi porte toujours une séance de qualité (même la veille ou le lendemain de la sortie longue),
  // sauf s'il tombe le jour de la sortie longue ; deux jours de piste de suite : le premier seulement
  const pisteDays: string[] = G.piste === 'oui' && Array.isArray(G.pisteDays) ? G.pisteDays.filter((d: any) => days.includes(d) && d !== longDay).sort((a: any, b: any) => dayIdx(a) - dayIdx(b)) : [];
  const qDays: string[] = []; const pref = ['ma', 'je', 'me', 've', 'sa', 'lu', 'di'];
  for (const d of pisteDays) { if (qDays.length >= nQual) break; if (qDays.some((q: any) => q === d || adj(q, d))) continue; qDays.push(d); }
  for (const d of pref) { if (qDays.length >= nQual) break; if (!days.includes(d) || d === longDay || adj(d, longDay) || qDays.some((q: any) => q === d || adj(q, d))) continue; qDays.push(d); }
  // coureur confirmé : la 3e séance, modérée (côtes ou fartlek), peut se placer la veille de la sortie longue, comme chez
  // Hansons et Pfitzinger (choix de judo, 19 déc. 2026, « comme demandé le 9 déc. ») ; jamais le lendemain, jamais collée à
  // une autre séance de qualité. Les autres coureurs gardent un jour facile avant la longue (cas 7 de l'audit).
  if (confirme && qDays.length < nQual) { const v = DAYS[(dayIdx(longDay) + 6) % 7]; if (days.includes(v) && v !== longDay && !qDays.some((q: any) => q === v || adj(q, v))) qDays.push(v); }
  if (!qDays.length && nQual) for (const d of pref) { if (!days.includes(d) || d === longDay) continue; qDays.push(d); break; } // au moins une séance de qualité
  // plus de repli sur la veille ou le lendemain de la sortie longue (audit du 18 déc. 2026 : 83 séances de vitesse ou de côtes
  // la veille de la longue) : un jour facile entre deux sollicitations, moins de séances de qualité s'il le faut (dit dans le plan)
  if (qDays.length < nQual) notes.push({ k: 'jours', t: `Avec tes jours disponibles, Tempo ne peut placer que ${qDays.length} séance${qDays.length > 1 ? 's' : ''} de qualité sans deux jours durs d’affilée.` });
  // un footing du matin se place un jour facile (ni sortie longue, ni séance de qualité) ; s'il en manque, un jour de course
  // de plus et un doublé de moins (même total)
  const runDaysOf = (k: number) => [...new Set([longDay, ...qDays, ...days])].slice(0, k).sort((a: any, b: any) => dayIdx(a) - dayIdx(b));
  const easyOf = (r: string[]) => r.filter((d: any) => d !== longDay && !qDays.includes(d)).length;
  let runDays = runDaysOf(n);
  while (doubles > easyOf(runDays) && n < days.length) { n++; doubles--; runDays = runDaysOf(n); }
  if (doubles > easyOf(runDays)) doubles = easyOf(runDays);
  const nS = n + doubles; // séances par semaine, footings du matin compris
  if (nS < n0) notes.push({ k: 'jours', t: `Avec tes jours disponibles, Tempo place ${nS} séance${nS > 1 ? 's' : ''} par semaine au lieu de ${n0} : un footing du matin ne se place qu’un jour facile, ni sortie longue ni séance de qualité.` });
  let durMax = (+G.dur || 60) * 60; // durée max d'une séance du lundi au vendredi
  /* week-end et jour de la sortie longue (audit du 18 déc. 2026) : la durée est demandée dans l'objectif (G.durWe, minutes).
     Sans réponse, Tempo suppose 2 h (3 h pour la sortie longue), et le plan le dit. Avant, ces 2 h n'étaient jamais
     demandées, et une sortie longue posée un jour de semaine était bornée par la durée de semaine. */
  const durWe0 = Number(G.durWe), durWe = Number.isFinite(durWe0) && durWe0 >= 30 && durWe0 <= 360 ? durWe0 * 60 : null;
  const durOf = (d: any) => (d === 'sa' || d === 'di' || d === longDay) ? Math.max(durMax, durWe ?? 7200) : durMax;
  if (!durWe && !beginner) notes.push({ k: 'temps', t: 'Durée du week-end non indiquée : Tempo suppose 2 h, et jusqu’à 3 h pour la sortie longue. Indique-la dans ton objectif.' });
  const kmNow = beginner ? Math.min(Pf.kmWeek || 0, 10) : Pf.kmWeek || 20;
  // volume réglé bien au-dessus de ce que la montre a mesuré sur 4 semaines (audit du 18 déc. 2026, cas 5) : le plan part du
  // volume réglé (choix de Julien : le volume de l'onboarding fait foi), mais l'écart est dit, sans être caché
  const kmMes = Number((input.watch || {}).km4w) || Number((input.strava || {}).km4w) || 0;
  if (src.kmWeek === 'déclaré' && kmMes > 0 && (Pf.kmWeek || 0) > kmMes * 1.3 + 5) notes.push({ k: 'volume-ecart', t: `Tu as réglé ${Math.round(Pf.kmWeek)} km par semaine, ta montre en mesure ${Math.round(kmMes)} sur les 4 dernières semaines. Le plan part de ${Math.round(Pf.kmWeek)} km : si les ${Math.round(kmMes)} km sont ton vrai volume, règle-le dans ton objectif.` });
  // niveau : mesuré/déclaré, sinon estimation prudente par le statut
  let vd = Pf.vdot;
  if (!vd) { vd = beginner ? 28 : Pf.status === 'rep' ? 33 : clamp(28 + (kmNow || 0) * 0.25, 30, 42); notes.push({ k: 'niveau', t: 'Pas de référence de course récente : allures prudentes au départ, réajustées après 2 à 3 semaines de séances.' }); src.vdot = 'estimé (statut et volume)'; }
  // deux niveaux (merge) : endurance (chronos de 3 000 m et plus) pour les footings, la sortie longue, le marathon et le seuil ;
  // vitesse (meilleur chrono) pour la VMA et les répétitions. Le niveau du plan (prévision, volume) est celui de l'endurance,
  // sauf pour un objectif de moins de 3 000 m.
  const vdS = vd, vdE = Pf.vdotE && Pf.vdotE < vd ? Pf.vdotE : vd;
  if (goalM >= 3000 && vdE < vd) { vd = vdE; src.vdotVitesse = src.vdot; if (src.vdotE) src.vdot = src.vdotE; }
  const P = pacesOf(vd);
  if (vdS > vd + 0.05) { const Q = pacesOf(vdS); P.I = Q.I; P.R = Q.R; }
  if (vdE < vd - 0.05) { const Q = pacesOf(vdE); P.E = Q.E; P.M = Q.M; P.T = Q.T; P.REC = Q.REC; }
  if (vdE < vdS - 0.05) notes.push({ k: 'allures', t: `Allures d’endurance et de seuil tirées de ton ${src.vdotE ? src.vdotE.replace(/^[^·]*· /, '') : 'chrono le plus long'} ; VMA et vitesse de ton meilleur chrono (${src.vdot ? src.vdot.replace(/^[^·]*· /, '').replace(/,.*$/, '') : ''}). Un chrono court ne dit rien de l’endurance.` });
  if (reprise) notes.push({ k: 'reprise', t: 'Reprise : tu as déjà couru. Footing continu dès la 1re semaine, sans intensité les 2 premières, puis le volume remonte doucement. Allures réajustées après 2 à 3 semaines.' });
  const hrMax = Pf.hrMax || 190;
  // zones cardiaques : même règle que Progrès (core/zonesfc.ts) : Karvonen si la FC de repos est connue, sinon % de FC max.
  // Avant : Karvonen à 72 et 86 % avec une FC de repos de 60 inventée quand la montre n'en donnait pas.
  const ZF = zonesFc(hrMax, Pf.hrRest);
  let hr: { vt1: number; vt2: number; z?: number[] } | null = Pf.hrMax ? { vt1: ZF.bornes[1], vt2: ZF.bornes[2], z: ZF.bornes } : null;
  // test d'effort saisi (input.test : { hrMax, hrRest, vt1, vt2, paceVt1, paceVt2, vma, date }) : les seuils mesurés passent avant
  // les repères de Karvonen et les allures de Daniels (un test avec analyse des gaz ou de terrain mesure la personne ; les formules
  // l'estiment). Allures et VMA d'un test de plus de 12 mois ne servent plus (la forme a changé) ; FC max et seuils cardiaques restent.
  const TE: any = input.test || {}, num = (x: any, lo: number, hi: number) => (x != null && x !== '' && Number.isFinite(+x) && +x >= lo && +x <= hi ? +x : null);
  const tVt1 = num(TE.vt1, 90, 215), tVt2 = num(TE.vt2, 100, 225), tAge = num(TE.date, 1, 1e14) != null ? ((+input.now || Date.now()) - +TE.date) / 864e5 : 0;
  const tFrais = tAge <= 365, tPv1 = tFrais ? num(TE.paceVt1, 150, 600) : null, tPv2 = tFrais ? num(TE.paceVt2, 120, 500) : null, tVma = tFrais ? num(TE.vma, 8, 30) : null;
  if (tVt1 != null || tVt2 != null) {
    const v1 = tVt1 ?? (hr ? hr.vt1 : Math.round((tVt2 as number) * 0.88)), v2 = tVt2 ?? (hr ? hr.vt2 : Math.round((tVt1 as number) / 0.88));
    if (v2 > v1 + 4) { hr = { vt1: Math.round(v1), vt2: Math.round(v2) }; src.seuils = 'test d’effort'; } else warn.push('Test d’effort : le 2e seuil doit être au-dessus du 1er ; seuils cardiaques estimés à la place.');
  }
  // allures faciles calées sur le cardio : allure médiane des séances régulières courues en Z2 (FC entre 60 % de la FC de
  // réserve et le premier seuil), 120 derniers jours, 5 séances au moins. Les footings, la récupération et la sortie longue
  // ne sont jamais plus rapides que ça ; seule la borne rapide bouge (jamais plus vite que Daniels). Règle de Tempo
  // (demande de Julien : les allures de Daniels tirées des chronos peuvent être plus rapides que l'endurance réelle).
  const runsHR: any[] = ((input.watch && input.watch.runs && input.watch.runs.length ? input.watch.runs : input.strava && input.strava.runs) || []);
  const nowC = input.now || Date.now();
  if (hr && Pf.hrMax) { // Z2 : du début de Z2 au premier seuil (core/zonesfc.ts)
    const lo = ZF.bornes[0];
    const z2 = runsHR.filter((r: any) => r && r.hr >= lo && r.hr < hr.vt1 && r.km >= 5 && r.sec >= 1500 && r.t > nowC - 120 * 864e5 && r.t <= nowC).map((r: any) => r.sec / r.km).filter((x: number) => x > 150 && x < 600).sort((a: number, b: number) => a - b);
    if (z2.length >= 5) {
      const obs = Math.round(z2.length % 2 ? z2[z2.length >> 1] : (z2[(z2.length >> 1) - 1] + z2[z2.length >> 1]) / 2);
      // choix de Julien (7 déc. 2026) : les footings suivent le chrono (65–75 % de la vitesse au seuil), plus l'allure
      // courue en Z2 (avant : la plage se centrait sur elle, jusqu'à 5:42/km pour un semi en 1:14). Elle reste un repère.
      if (Math.abs(obs - (P.E[0] + P.E[1]) / 2) > 10) notes.push({ k: 'allures', t: `Repère : en Z2 (FC de ${Math.round(lo)} à ${hr.vt1 - 1}), ta montre te voit en moyenne à ${mmss(obs)}/km (${z2.length} séances, 120 derniers jours). Footings et sortie longue du plan : ${mmss(P.E[0])} à ${mmss(P.E[1])}/km, tirés de ton chrono.${obs < P.E[0] * 0.92 ? ' Gros écart : si ton cardio est fiable, cours tes footings au ressenti (tu peux parler sans effort) plutôt qu’à l’allure affichée. Tes allures montent dès qu’une course ou tes séances le confirment.' : ''}` });
    }
  }
  // allures du test : au-dessous du 1er seuil pour le facile, le 2e seuil pour le seuil, la VMA pour la VO2max
  // (vVO2max ≈ VMA ; Daniels place l'allure I à 98–100 % de vVO2max). Le marathon et la vitesse (R) gardent Daniels.
  if (tPv1 != null) { P.E = [Math.max(P.E[0], tPv1 + 5), Math.max(P.E[1], tPv1 + 35)]; P.REC = Math.max(P.REC, P.E[1] + 10); }
  if (tPv2 != null && (tPv1 == null || tPv2 < tPv1 - 5)) P.T = tPv2;
  if (tVma != null) P.I = Math.round(3600 / tVma);
  // un test garde l'ordre des allures : la vitesse (R) suit la VMA, le marathon suit le seuil (écarts de Daniels) ;
  // des valeurs qui se contredisent (VMA plus lente que le seuil) sont écartées
  const Pd0 = pacesOf(vd);
  if (P.I >= P.T - 3) { if (tVma != null) warn.push('Test d’effort : la VMA donne une allure plus lente que le seuil ; VMA ignorée.'); P.I = Pd0.I * P.T / Pd0.T; }
  P.R = Math.min(P.R, P.I * Pd0.R / Pd0.I);
  // seuil mesuré par un test : l'allure marathon le suit, avec l'écart de Daniels (avant : seulement si elle tombait plus vite
  // que le seuil ; P29 gardait un marathon tiré du chrono à côté d'un seuil tiré du test)
  if (tPv2 != null || P.M <= P.T + 3) P.M = P.T * Pd0.M / Pd0.T;
  if (P.E[0] <= P.M + 3) P.E = [Math.max(P.E[0], P.M + 15), Math.max(P.E[1], P.M + 45)];
  P.REC = Math.max(P.REC, P.E[1] + 10);
  avecDerivees(P, vd);
  if (tPv1 != null || tPv2 != null || tVma != null) {
    src.allures = 'test d’effort';
    notes.push({ k: 'test', t: `Allures tirées de ton test d’effort : facile plus lent que ${mmss(P.E[0])}/km${tPv2 != null ? `, seuil à ${mmss(P.T)}/km` : ''}${tVma != null ? `, VMA ${tVma} km/h (${mmss(P.I)}/km)` : ''}.` });
  } else if (!tFrais && (TE.paceVt1 || TE.paceVt2 || TE.vma)) notes.push({ k: 'test', t: 'Ton test d’effort a plus d’un an : ses allures ne servent plus, refais-en un pour les mettre à jour.' });
  const KT = kit(P, hr), S = KT.S;
  /* footing le plus court qui vaille la peine (bug utilisateur du 14 déc. 2026 : « mon plan me met des footings de 3 et 4 km ») :
     20 min pour un coureur à moins de 20 km/sem, 30 min dès 20 km, 35 min dès 40 km ; 3 km pour un débutant ou une reprise.
     Règle de terrain : un footing plus court n'ajoute presque rien à l'endurance et coûte un échauffement. Jamais plus que le
     temps disponible ce jour-là. Quand la cible de la semaine est déjà atteinte, le footing garde ce minimum (la semaine
     dépasse un peu la cible) plutôt que d'être émietté. */
  const kmMinE = (d?: any): number => { const m = beginner || reprise ? 3 : Math.max(3, Math.round((kmNow >= 40 ? 35 : kmNow >= 20 ? 30 : 20) * 60 / KT.paceMid('E'))); return d ? Math.max(Math.min(3, Math.floor(durOf(d) / KT.paceMid('E'))), Math.min(m, Math.floor(durOf(d) / KT.paceMid('REC')))) : m; };
  // objectif de temps
  const pred = predict(vd, goalM, kmNow);
  let target = G.target || null;
  // niveau visé (demande de Julien, décembre 2026) : avec un chrono plus rapide que le niveau actuel, le plan est construit
  // pour ce chrono — volume au pic et allures de qualité montent jusqu'à son niveau (équivalence de Daniels). L'écart est
  // signalé, mais c'est la personne qui décide de son objectif.
  const vdT = target && course && !TR ? vdotOf(goalM, target) : null;
  const vdGoal = vdT != null && vdT > vd && vdT < 85 ? vdT : vd;
  if (target && course && target < pred * 0.95) notes.push({ k: 'cible', t: `Ton objectif (${hms(target)}) est plus rapide de ${Math.round((1 - target / pred) * 100)} % que ce que ton niveau actuel permet d’estimer (${hms(pred)}). Les allures restent celles de ton niveau actuel : elles montent quand une course, un test ou tes séances le prouvent. Le volume au pic est dosé pour ton objectif.` });
  // volume au pic
  const lvlF = clamp(Math.pow(vdGoal / 50, vdGoal >= 50 ? 2.2 : 1.4), 0.5, 3.1), sessF = clamp(nS / 5, 0.5, 1.4) * (1 + Math.max(0, nS - 7) * 0.08); // séances réelles (avant : jours de course × doublés en plus)
  let peak = (PEAK[G.dist] || 55) * lvlF * sessF;
  // ce que le temps disponible permet : (n-1) séances de semaine plafonnées + une sortie longue de 3 h au plus
  const capTemps = () => (runDays.filter((d: any) => d !== longDay).reduce((a: any, d: any) => a + durOf(d), 0) + 3 * 3600) / KT.paceMid('E') + doubles * 7;
  let timeCap = capTemps();
  // volume au pic choisi par le coureur lui-même (« Mon volume ») : respecté même au-delà de ses créneaux et de la hausse
  // conseillée, avec un avertissement (choix de judo, 8 déc. 2026). Les séances de semaine s'allongent autant qu'il faut.
  const voulu0 = Number(G.peak), libre = Number.isFinite(voulu0) && voulu0 > 0 && voulu0 < 9000 && G.peakSrc === 'moi' && !beginner && !stop && !pregnant;
  const durChoisie = durMax;
  // le temps déclaré n'est jamais dépassé, même avec « Mon volume » (décision de Julien, audit du 18 déc. 2026, qui remplace
  // l'allongement des séances du 8 déc.) : le plan monte aussi haut que les créneaux le permettent et dit ce qui manque
  if (timeCap < kmNow * 0.95) notes.push({ k: 'temps', t: `Avec ${n} séances et ${Math.round(durMax / 60)} min au plus en semaine, ton volume plafonne vers ${Math.round(timeCap)} km par semaine, sous ton volume actuel (${Math.round(kmNow)} km). Ajoute du temps ou une séance pour le garder.` });
  // plus de plafond « 1,7 × le volume actuel + 10 km » (décembre 2026) : le volume au pic suit l'objectif ; la hausse reste
  // limitée semaine après semaine (+7 % au plus, +5 % pour moins de 6 mois de course, une semaine légère sur quatre)
  const peakBut = Math.min(peak, 230);
  peak = Math.min(peak, timeCap, 230);
  if (!beginner) peak = Math.max(peak, Math.min(kmNow * (weeks >= 10 ? 1.15 : 1), timeCap, 230));
  // marathon : un pic d'au moins 45 km si le temps le permet (plans débutants de Higdon ou Hansons : 40 à 55 km au pic)
  if (goalM >= 42000 && !beginner && weeks >= 14) peak = Math.max(peak, Math.min(45, timeCap));
  // volume au pic choisi par le coureur (proposition de Tempo ou son propre chiffre) : respecté, dans les limites de sécurité
  const voulu = Number(G.peak), aVoulu = Number.isFinite(voulu) && voulu > 0 && !beginner;
  const limVoulu = libre ? 230 : Math.min(timeCap, 230);
  if (aVoulu) peak = Math.min(voulu, limVoulu);
  if (stop) { peak = Math.min(peak, kmNow || 10); notes.push({ k: 'sante', t: messageSante(SA) }); }
  else if (SA.accord) notes.push({ k: 'sante', t: 'Accord de ton médecin indiqué : plan complet. Signale toute douleur à la poitrine, essoufflement inhabituel ou malaise, et arrête la séance.' });
  else if (SA.niveau === 2) notes.push({ k: 'sante', t: 'Maladie chronique ou traitement : parles-en à ton médecin, surtout avant les séances intenses.' });
  if (pregnant) { peak = Math.min(peak, kmNow * 0.8 || 10); notes.push({ k: 'sante', t: 'Grossesse ou post-partum : pas d’intensité, volume réduit, avis médical conseillé (ACOG 2020).' }); }
  if (injured) notes.push({ k: 'sante', t: `Blessure déclarée : le plan repart vers la moitié de ton volume actuel (${Math.round(kmNow * 0.5)} km) et remonte par petits paliers. Les 3 premières semaines restent en endurance facile, sans intensité, puis l’intensité revient en douceur. Une douleur qui revient : arrête la séance et parles-en à un soignant.` });
  // phases
  const taper = !course || input.noRace ? 0 : goalM >= 42000 ? 3 : goalM >= 10000 ? 2 : weeks >= 6 && !beginner ? 2 : 1; // 5 km et demi-fond : 85 % puis 55 % sur 6 semaines et plus (revue coach des 1000 plans ; Bosquet 2007, 8 à 14 j) // 10 km : 2 semaines (70 puis 50 %), choix de Julien (déc. 2026), dans la fourchette de Bosquet 2007 (8 à 14 j)
  // plan court (5 semaines de construction ou moins) : pas de fausse phase de base, du développement puis du spécifique
  // (audit du 18 déc. 2026 : un plan de 4 semaines n'imite pas un plan de 24 semaines ; la blessure garde ses 3 semaines)
  const court = weeks - taper <= 5 && !injured;
  const build = Math.max(0, weeks - taper), baseW = court ? 0 : Math.max(injured ? 3 : 0, Math.round(build * 0.35)), specW = court ? Math.ceil(build * 0.5) : Math.round(build * 0.3), devW = Math.max(0, build - baseW - specW);
  // objectif « Progresser » sans date (cahier du coach, lot 4, P2.4) : cycles de 6 semaines (2 de base, 2 de développement,
  // 1 de densité, 1 allégée avec un test qui recale les allures) au lieu d'un plan plat
  const cyc = G.type === 'progres' && !beginner && !stop && !pregnant;
  const cycPos = (w: number) => (w - 1) % 6;
  if (cyc) notes.push({ k: 'cycle', t: 'Plan en cycles de 6 semaines : base, développement, densité, puis une semaine plus légère avec un test. Le test recale tes allures pour le cycle suivant.' });
  const phaseOf = (w: any) => w <= baseW ? 0 : w <= baseW + devW ? 1 : w <= build ? 2 : 3;
  const PH = [['Base', 1, baseW], ['Développement', baseW + 1, baseW + devW], ['Spécifique', baseW + devW + 1, build], ['Affûtage', build + 1, weeks]].map(([nm, a, b]: any) => ({ n: nm, a, b })).filter((p: any) => p.b >= p.a);
  // volumes semaine par semaine : +10 % au plus (au moins +1,5 km pour les petits volumes), une semaine légère sur quatre (−20 %)
  // moins de 6 mois de course : +5 % par semaine au plus (tendons et os s'adaptent plus lentement que le cœur ; règle de terrain)
  // cahier du coach, lot 3 : +5 % aussi avec une blessure déclarée, dès 50 ans, avec 6 h et plus d'autres sports ou 3 h et
  // plus de sports à impact (sports collectifs, combat). Avant le 9 déc. 2026 : +7 % pour les autres.
  const age50 = (Pf.age || 0) >= 50, multi6 = AU.heures >= 6, impact3 = AU.impact && AU.heures >= 3;
  // 9 déc. 2026 (demande de judo, « fini la prudence ») : +10 % par semaine pour les coureurs sans facteur de risque. La règle
  // des 10 % n'a pas d'effet protecteur démontré face à une hausse plus rapide (Buist 2008) ; le risque monte nettement
  // au-delà de +30 % en deux semaines (Nielsen 2014) ; +10 %/sem le reste. Facteurs de risque (audit coach, lot 3) : +5 % gardé.
  // moins de 18 ans (retour du coach, 19 déc. 2026) : croissance, cartilages de croissance ; hausse prudente comme les autres facteurs
  const jeune = (Pf.age || 99) < 18;
  const fragile = Pf.years === 'lt6' || injured || age50 || multi6 || impact3 || jeune;
  if (jeune && course) notes.push({ k: 'sante', t: goalM >= 42000
    ? 'Moins de 18 ans : le marathon est déconseillé, la plupart des fédérations le réservent aux 18 ans et plus. Le plan garde ta course, avec une sortie longue de 25 km au plus et une hausse lente. Parles-en à ton médecin ou à ton club.'
    : 'Moins de 18 ans : hausse lente du volume et sortie longue limitée. Parles-en à ton club ou à ton médecin.' });
  const ramp0 = fragile ? 0.05 : 0.10;
  // « Mon volume » au-delà de ce que la hausse conseillée atteint à temps : la hausse suit (averti dans les notes)
  const pleinesW = Math.max(1, Math.floor(build * (age50 || injured || multi6 ? 2 / 3 : 3 / 4)) - 1);
  // blessure ou moins de 18 ans : la hausse reste prudente même avec « Mon volume » (restes de l'audit, 20 déc. 2026 : +25 %
  // en une semaine après une blessure). Le plan dit que le volume choisi n'est pas atteint (note « volume »).
  const ramp = libre && !injured && !jeune ? Math.max(ramp0, Math.min(0.5, (Math.pow(voulu0 / Math.max(kmNow, 8), 1 / pleinesW) - 1) * 1.4)) : ramp0;
  // semaines légères (lot 3, P1.5) : 2 semaines de charge + 1 dès 50 ans, avec une blessure ou 6 h et plus d'autres sports,
  // 3 + 1 sinon (règle de terrain) ; une course intermédiaire devient la semaine légère de son bloc, pas de semaine légère la semaine d'avant.
  // Contenu selon les 3 semaines d'avant : volume en hausse → −20 % et une seule séance de qualité courte ; volume au
  // plafond → −10 % et pas de qualité (allègement de l'intensité).
  const cycleL = age50 || injured || multi6 ? 3 : 4;
  // course « en charge » (prio 'C', demande de judo, 8 déc. 2026) : courue comme un entraînement, sa semaine n'est pas allégée
  const autresW = new Set<number>((Array.isArray(G.others) && !stop ? G.others : []).filter((o: any) => o && o.m > 0 && o.w >= 1 && o.prio !== 'C').map((o: any) => +o.w));
  // pas de semaine légère juste après une course en charge (demande de judo, 8 déc. 2026) : la semaine légère du cycle attend une semaine
  const chargeW = new Set<number>((Array.isArray(G.others) && !stop ? G.others : []).filter((o: any) => o && o.m > 0 && o.w >= 1 && o.prio === 'C').map((o: any) => +o.w));
  /* —— jours sans course prévus (goal.off, core/absences.ts ; demande de judo, 28 déc. 2026) —— le jour d'une course gagne
     toujours. Une semaine qui perd au moins 30 % de ses sorties, ou qui suit un arrêt de 6 jours et plus, devient la semaine
     légère de son bloc : le cycle repart après elle, et aucune semaine légère ne la précède ni ne la suit d'office. */
  const jCourses = new Set<number>((Array.isArray(G.others) && !stop ? G.others : []).filter((o: any) => o && o.m > 0 && o.w >= 1).map((o: any) => (o.w - 1) * 7 + o.d));
  if (course && !input.noRace) jCourses.add((weeks - 1) * 7 + (Number.isInteger(G.raceDay) ? G.raceDay : dayIdx(longDay)));
  const offG = (peu: boolean) => new Set<number>((Array.isArray(G.off) ? G.off : []).filter((x: any) => x && x.w >= 1 && x.w <= weeks && x.d >= 0 && x.d <= 6 && !!x.peu === peu).map((x: any) => (x.w - 1) * 7 + x.d).filter((g: number) => !jCourses.has(g)));
  // PEU = « je peux courir un peu » (choix de judo, 28 déc. 2026) : footings courts, pas de séance dure, longue raccourcie
  const OFF = offG(false), PEU = offG(true);
  const blocsOff = blocs([...OFF]), REPR = repriseApres(blocsOff), absW = new Set<number>(), absTot = new Set<number>();
  if (OFF.size || PEU.size) for (let w = 1; w <= weeks; w++) {
    const g0 = (w - 1) * 7, libres = days.filter((d: any) => !OFF.has(g0 + dayIdx(d)) && !PEU.has(g0 + dayIdx(d)));
    // sortie longue perdue sans autre jour du week-end pour l'accueillir : c'est aussi un allègement
    const sansLongue = n >= 3 && OFF.has(g0 + dayIdx(longDay)) && !libres.some((d: any) => (d === 'sa' || d === 'di') && durOf(d) >= 5400);
    if (sansLongue || Math.max(0, n - libres.length) / n >= 0.3 || libres.some((d: any) => REPR.has(g0 + dayIdx(d)))) absW.add(w);
    if (!days.some((d: any) => !OFF.has(g0 + dayIdx(d)))) absTot.add(w);
  }
  const VOL = [], LIGHT = new Set(), LTYPE = new Map<number, string>(), fulls: number[] = [];
  let since = 0;
  let v = beginner ? Math.max(6, kmNow) : Math.max(kmNow * (injured ? 0.5 : 1), 8), lastFull = v;
  if (aVoulu && peak < v) { v = Math.max(8, peak); lastFull = v; } // pic choisi sous le volume actuel : on part de ce pic
  for (let w = 1; w <= weeks; w++) {
    const ph = phaseOf(w);
    if (ph === 3) { const k = w - build; const f = taper === 3 ? [0.75, 0.6, 0.45][k - 1] : taper === 2 ? (goalM < 10000 ? [0.85, 0.55] : [0.7, 0.5])[k - 1] : 0.55; VOL.push(Math.max(beginner ? 4 : 6, Math.round(lastFull * f))); continue; }
    const raceW = autresW.has(w) && !(course && !input.noRace && w === weeks);
    const due = cyc ? cycPos(w) === 5 : since >= cycleL - 1 && build - w >= 2 && !autresW.has(w + 1) && !absW.has(w + 1) && !chargeW.has(w - 1);
    // jours sans course : semaine légère d'office, au volume de la dernière semaine pleine ; ce qui baisse, ce sont les séances
    // retirées et la reprise (poserAbsences), pas les autres jours une seconde fois
    if (absW.has(w)) { LIGHT.add(w); LTYPE.set(w, 'absence'); VOL.push(Math.round(lastFull)); since = 0; continue; }
    if (w > 1 && (raceW || due)) {
      const avant = fulls.length >= 3 ? fulls[fulls.length - 3] : fulls[0] || lastFull;
      const hausse = lastFull > avant * 1.03 || beginner || cyc;
      LIGHT.add(w); LTYPE.set(w, raceW ? 'course' : hausse ? 'volume' : 'intensite');
      VOL.push(Math.round(lastFull * (hausse || raceW ? 0.8 : 0.9))); since = 0; continue;
    }
    since++;
    // après un arrêt de 6 jours et plus, on retrouve d'abord le volume d'avant ; la hausse reprend la semaine suivante
    if (w > 1 && LTYPE.get(w - 1) === 'absence' && blocsOff.some((b) => b.n >= 6 && b.b < (w - 1) * 7 && b.b + b.n >= (w - 2) * 7)) v = Math.max(v, lastFull);
    else if (w > 1) v = Math.min(peak, Math.max(v, lastFull) + clamp(lastFull * ramp, 1.5, lastFull * Math.max(0.12, ramp)));
    /* blessure déclarée (retour du coach, 19 déc. 2026) : 3 semaines de reprise à 50, 60 puis 70 % du volume actuel, puis
       hausse normale (+5 %/sem, profil fragile) sans remonter d'office au volume d'avant. Règle de terrain : pas de consensus
       publié sur le pourcentage de reprise ; l'idée (repartir bas, monter par paliers) suit Nielsen 2014 et Gabbett 2016. */
    if (injured && w <= 3) v = Math.min(v, Math.max(8, kmNow * (0.4 + 0.1 * w)));
    // reprise après blessure : les 3 premières semaines restent sous le volume d'avant (avant : remontées aussitôt au volume
    // actuel, ce qui annulait la reprise ; ça ne se voyait pas car le jour de qualité restait vide)
    if (!injured) v = Math.max(v, Math.min(peak, kmNow));
    lastFull = v; VOL.push(Math.round(v)); fulls.push(v);
  }
  // sortie longue : plafond = plus longue des 30 derniers jours (puis des 4 dernières semaines) + 10 % (Frandsen 2025), ≤ 3 h, et une part du volume
  // trail : la sortie longue se compte en durée (core/trail.ts, longueMax : 2 h 30 à 4 h selon le km-effort), en km-effort
  const trailL = TR ? Math.floor(longueMax(TR) * 60 / P.E[1]) : 0;
  // durée au plus de la sortie longue : 3 h comptées à la borne rapide de l'endurance (route), la durée du trail sinon
  // revue des 200 plans (déc. 2026) : sous VDOT 55, les 3 h se comptent à l'allure moyenne des footings (celle qui donne la
  // durée affichée) : avant, des sorties longues de 3 h 05 à 3 h 15 ; dès VDOT 55, borne rapide gardée pour les 35 km (choix de Julien)
  // 3 h au plus (Hudson, Fitzgerald) : la limite physiologique, qui sert aussi à la faisabilité ; la durée déclarée pour le
  // week-end borne en plus la sortie longue prescrite (une contrainte, pas un critère de faisabilité : sinon il baisserait avec elle)
  const timeL3hOf = () => TR ? Math.floor(longueMax(TR) * 60 / P.E[0]) : Math.floor(3 * 3600 / P.E[0]); // déc. 2026 : la longue se court à la borne rapide pour tous (revue coach des 500 plans)
  const timeLOf = () => durWe ? Math.min(timeL3hOf(), Math.floor(durWe / P.E[0])) : timeL3hOf();
  const goalLong0 = TR ? Math.max(12, Math.min(trailL, goalM / 1000 * 0.6)) : goalM >= 42000 ? (vd >= 55 ? 35 : 32) : goalM >= 21000 ? Math.min(24, goalM / 1000 * 1.1) : goalM >= 10000 ? 16 : 12;
  // pour un gros volume, la sortie longue suit la semaine même sur 5 et 10 km (≈ 20 à 25 % du volume)
  // avec peu de sorties, la sortie longue pèse au moins 1,25 fois une sortie moyenne (4 sorties : 31 %) : sinon les footings,
  // bornés par la sortie longue, faisaient tomber la semaine sous le volume actuel (revue des 200 plans, déc. 2026 ; règle de terrain)
  const goalLongOf = (V: any) => goalM >= 42000 || TR ? goalLong0 : Math.max(goalLong0, Math.min(V * Math.max(goalM >= 21000 ? 0.25 : 0.22, n <= 4 ? Math.min(partLongueMax(goalM, n, Pf.age), 1.25 / Math.max(n, 1)) : 0), goalM >= 21000 ? 30 : 26));
  let goalLong = goalLong0;
  // sans sortie mesurée : la plus longue sortie estimée à 1,25 sortie moyenne (au moins 30 % de la semaine) ; avec 3 sorties,
  // 30 % bridait la première semaine sous le volume actuel (revue des 200 plans, déc. 2026 ; règle de terrain)
  const longs = [Pf.long30 || Math.round(kmNow * Math.max(0.3, Math.min(0.42, 1.25 / Math.max(n, 1)))) || 0];
  const piste = G.piste === 'oui';
  const isTrack = (slot: number) => piste && pisteDays.includes(qDays[slot]);
  const weeksOut: any[] = [];
  // course-marche étirée sur la durée du plan (cahier du coach, lot 2) : les 12 paliers se répartissent sur les semaines
  // pleines avant la course (on en saute si le plan est court) ; après la table, footing de 30 min qui grandit de 10 % par semaine
  const rwWeeks: number[] = []; for (let w = 1; w <= weeks; w++) if (phaseOf(w) < 3 && !LIGHT.has(w)) rwWeeks.push(w);
  let rwMin = 30, rwLong = 30;
  const maxL = Math.min(TR ? timeLOf() : Math.min(timeLOf(), 35), jeune ? 25 : 999); // moins de 18 ans : 25 km au plus, même quand la longue s'allonge pour placer le volume // route : jamais plus de 35 km (choix de Julien, 8 déc. 2026 ; avant : 40 km dès VDOT 70)
  let partNote = false; const partTemps = new Set<number>(); // semaines où la sortie longue dépasse sa part faute de temps les autres jours
  let rwStep = 0, prevActual = 0, prevReal = 0, qWeek = 0; // qWeek : semaines avec séances de qualité, pour faire tourner les formes
  for (let w = 1; w <= weeks; w++) {
    const ph = phaseOf(w), light = LIGHT.has(w);
    // la hausse part de ce qui a vraiment été placé la semaine d'avant (pas seulement de la cible)
    // jamais sous le volume actuel du coureur (dans la cible de la semaine) : il le court déjà, ce n'est pas une hausse ; avant,
    // une première semaine placée trop court faisait glisser tout le plan sous ce volume (revue des 200 plans, déc. 2026)
    const V = ph < 3 && !light && prevActual ? Math.min(VOL[w - 1], Math.max(prevActual * (1 + Math.max(0.08, ramp)), prevActual + 1.5, injured && w <= 3 ? 0 : kmNow)) : VOL[w - 1];
    const out = DAYS.map(() => S.repos());
    // —— débutant : course-marche (règle de terrain, progression type « du canapé au 5 km ») ——
    if (beginner && (kmNow < 8 || Pf.status === 'jamais')) {
      const RW = [[8, 60, 90], [8, 90, 90], [6, 120, 90], [6, 180, 90], [5, 240, 90], [4, 300, 90], [3, 480, 90], [2, 600, 60], [2, 900, 60], [1, 1200, 0], [1, 1500, 0], [1, 1800, 0]];
      // au-delà du 5 km, la table se tasse sur 60 % des semaines pour laisser le temps d'allonger après 30 min (revue coach des
      // 1000 plans, 25 déc. 2026 : 30 min jusqu'à la veille d'un 10 km qui en demande 70 ; plans « du canapé au 10 km »)
      const tableW = course && !input.noRace && goalM > 5000 ? Math.min(rwWeeks.length, Math.max(6, Math.round(rwWeeks.length * 0.5))) : rwWeeks.length;
      const serre = course && !input.noRace && tableW < RW.length;
      const idx = (k: number) => serre ? Math.round(k * (RW.length - 1) / Math.max(1, tableW - 1)) : k;
      const st = RW[Math.min(RW.length - 1, light ? idx(Math.max(0, rwStep - 1)) : idx(rwStep))];
      // semaine légère : l'étape d'avant, avec des temps de course 20 % plus courts (arrondis à 30 s) ; avant, l'étape d'avant
      // valait la semaine d'avant, et la semaine légère ne baissait pas (restes de l'audit, 20 déc. 2026 : 10 plans de débutants)
      const runRw = light ? Math.max(30, Math.round(st[1] * 0.8 / 30) * 30) : st[1];
      runDays.forEach((d: any) => { const sec = Math.min(runRw, durOf(d)); out[dayIdx(d)] = st[0] > 1 ? S.runwalk(st[0], runRw, st[2]) : (() => { const f1 = S.footing(2, { title: `Footing ${Math.round(sec / 60)} min sans marcher` }); f1.km = Math.round(sec / KT.paceMid('E') * 10) / 10; f1.spec.seq[0].km = f1.km; f1.sec = sec; return f1; })(); });
      if (!light) rwStep++;
      // après la table : en minutes (avant : en km arrondis, la progression restait bloquée vers 9 km par semaine)
      if (rwStep > (serre ? tableW : RW.length) && ph < 3) {
        if (!light) { rwMin = Math.min(45, rwMin * 1.1); rwLong = Math.min(course && goalM > 5000 ? 80 : 75, course && goalM > 5000 ? rwLong + 7 : Math.min(rwMin * 1.4, rwLong * 1.1)); } // vers 10 km et plus : la longue gagne 7 min par semaine (plans « du canapé au 10 km », règle de terrain)
        const m = light ? rwMin * 0.85 : rwMin, mL = light ? rwLong * 0.85 : rwLong;
        // sortie longue : +10 % par semaine jusqu'à 1,4 × le footing (75 min au plus), et +1 km au plus sur 4 semaines
        const capRw = Math.max(...longs.slice(-4)) + 1;
        runDays.forEach((d: any) => { let mn = Math.min(d === longDay ? mL : m, durOf(d) / 60); if (d === longDay) mn = Math.min(mn, capRw * KT.paceMid('E') / 60); const s1 = d === longDay ? S.longue(2, null, { title: `Sortie longue ${Math.round(mn)} min` }) : S.footing(2, { title: `Footing ${Math.round(mn)} min` });
          // durée exacte, km au dixième (le kilomètre arrondi faisait des sauts de 30 % sur de si petites séances)
          s1.km = Math.round(mn * 60 / KT.paceMid('E') * 10) / 10; s1.spec.seq[0].km = s1.km; s1.sec = Math.round(mn * 60); out[dayIdx(d)] = s1; });
      }
      if (w === weeks && course && !input.noRace) out[dayIdx(longDay)] = S.race(goalM, nomCourse, pred);
      // débutant : pas encore d'intensité, mais la séance du jour de piste se fait sur la piste (plat, distances mesurées)
      if (piste) pisteDays.forEach((d: any) => { const s0 = out[dayIdx(d)]; if (s0.f === 'e' && s0.spec) s0.spec.piste = true; });
      weeksOut.push({ w, ph, light, vol: Math.round(out.reduce((a: any, s: any) => a + s.km, 0)), days: out });
      longs.push(Math.max(0, ...out.filter((s: any) => s.f !== 'race').map((s: any) => s.km)));
      continue;
    }
    // —— sortie longue ——
    goalLong = goalLongOf(V);
    const capL = Math.max(...longs.slice(-4)) * 1.1;
    // 3 h au plus, comptées à la borne rapide de l'endurance : depuis les footings à 65–75 % du seuil (7 déc. 2026), le milieu
    // de la plage coupait la sortie longue marathon sous les 35 km choisis par Julien (règle de terrain)
    const timeL = timeLOf();
    const shareMax = partLongueMax(goalM, n, Pf.age);
    const shareL0 = goalM >= 42000 ? (n <= 3 ? 0.55 : n === 4 ? 0.48 : 0.4) : goalM >= 21000 ? (n <= 3 ? 0.45 : 0.38) : (n <= 3 ? 0.42 : n === 4 ? 0.35 : 0.3);
    const shareL = Math.min(shareL0, shareMax); // Pfitzinger, Higdon : la sortie longue marathon pèse 35 à 50 % de la semaine
    // +10 % (Frandsen) ou +1 km pour les sorties de moins de 10 km ; semi et marathon : +2 km par semaine (Pfitzinger,
    // revue coach des 500 plans : à +10 %, une longue de 12 km n'atteignait que 22 km en 14 semaines)
    const capL1 = Math.max(capL, goalM >= 21000 ? Math.max(...longs.slice(-4)) + 2 : Math.min(Math.max(...longs.slice(-4)) + 1, 10));
    // revue coach des 1000 plans (25 déc. 2026) : quand les autres jours, au bout de leur temps, ne peuvent pas porter leur part
    // de la semaine, la longue prend le reste, jusqu'à 55 % avec 3 sorties ou moins, 50 % à 4 (Higdon ; règle de terrain) ;
    // avant, elle restait à 45 % d'une semaine que les autres jours ne pouvaient pas remplir, et le semi restait hors de portée
    const capAutres = runDays.filter((d: any) => d !== longDay).reduce((a: number, d: any) => a + Math.floor(durOf(d) / KT.paceMid('E')), 0) + doubles * 5;
    const shareT = Math.max(shareMax, n <= 3 ? 0.55 : n === 4 ? 0.5 : shareMax + 0.05);
    const partV = capAutres < V * (1 - shareL) && !light ? Math.max(shareL, Math.min(shareT, (V - capAutres) / Math.max(V, 1))) : shareL;
    let L = ph === 3 ? Math.min(goalLong * 0.6, V * 0.4, capL) : Math.min(capL1, timeL, V * partV, goalLong);
    // jamais en dessous de la plus longue sortie que tu fais déjà (sauf reprise après blessure et affûtage)
    // (seulement une sortie mesurée par la montre ou Strava, et dans les limites de la distance visée et de la part de la semaine)
    if (ph < 3 && !injured && !light) L = Math.max(L, Math.min(Pf.long30Mes || 0, capL1, timeL, maxL, goalLong));
    // la sortie longue progresse d'elle-même vers celle que demande la distance (+10 % ou +1 km par semaine, Frandsen) ;
    // avant, elle suivait seulement le volume de la semaine, qui suivait ce qui avait été placé : avec des petits volumes, tout
    // restait figé (19 km pendant 19 semaines, sortie longue de 9 km pour un semi) et l'objectif était déclassé
    // (revue des 200 plans, déc. 2026). La part de la semaine (plus bas) la borne toujours.
    if (ph < 3 && !injured && !light && course && !beginner && !(reprise && w <= 2)) L = Math.max(L, Math.min(capL1, timeL, maxL, goalLong, VOL[w - 1] * shareMax));
    // préparation courte (4 semaines ou moins) pour un 5 ou un 10 km : la fraîcheur prime, pas la sortie longue (retour du coach,
    // 19 déc. 2026 : 14 km de sortie longue à 3 semaines d'un 5 km). Règle de terrain : 10 km pour le 5 km, 14 km pour le 10 km.
    if (course && weeks <= 4 && goalM <= 10000) L = Math.min(L, goalM <= 5000 ? 10 : 14);
    if (jeune) L = Math.min(L, 25); // moins de 18 ans : 25 km au plus (règle de terrain)
    L = Math.max(1, Math.floor(L));
    // —— séances de qualité ——
    const qual: any[] = [];
    const qKm = (share: any, mn: any, d: any) => Math.max(mn, Math.min(V * share, durOf(d) / KT.paceMid('E') * 1.05));
    const capI = Math.min(V * 0.08, 10), capT = Math.min(V * 0.1, 16), capR = Math.min(V * 0.05, 8), capM = Math.min(V * 0.2, 29); // limites de Daniels
    // variété : chaque type de séance a plusieurs formes (pyramide, échelle, 30/30, tempo continu, fartlek Mona…), qui
    // tournent d'une semaine à l'autre ; la même forme ne revient jamais deux semaines de suite au même jour.
    // Les volumes restent dans les limites de Daniels (capI, capT, capR). Règle de terrain pour la rotation elle-même.
    const r30 = (x: number) => Math.max(30, Math.round(x / 30) * 30);
    // jour de piste : uniquement des répétitions mesurées sur la piste (en mètres), quelle que soit la phase.
    // En base (côtes, fartlek) : vitesse courte ou tours allègres ; semaine légère : lignes droites sur la piste.
    const trackStrides = (km: number) => { const t = S.footing(km, { strides: 6, title: 'Footing et lignes droites sur la piste' }); t.spec.piste = true; return t; };
    // pyramide et échelle : l'allure suit la longueur, comme sur une piste (Daniels : l'allure I se court entre
    // l'allure du 3 km et celle du 5 km) ; 400 m et moins à l'allure 3 km, 1 000 m et plus à l'allure 5 km.
    const pIv = (d: number) => d <= 400 ? 'K3' : d >= 1000 ? 'K5' : 'I';
    const NV: Record<string, number> = { strides: 1, hill: 2, fart: 2, I: 3, R: 3, T: 3, TN: 3, M: 2, SEMI: 2 };
    const mkPiste = (kind: any, km: number, v: number) => {
      const opts = { piste: true }, I = KT.paceMid('I'), T = KT.paceMid('T');
      if (kind === 'strides') return trackStrides(km);
      if (kind === 'hill' || kind === 'fart') {
        const n = clamp(Math.round(V / 4), 4, 10);
        if (v % 2 === 1) { const t = clamp(Math.round(V / 6), 3, 8); return S.blocs(Math.max(km, t * 0.8 + 3), `Tours allègres ${t} × 400 m`, 'e', [{ n: t, d: 400, p: 'fart', rec: { d: 400, how: 'trot' } }], { zone: KT.ZONE.fart, hr: KT.HR.fart, piste: true }); }
        return S.vitesse(Math.max(km, n * 0.4 + 3), n, 200, opts);
      }
      if (kind === 'I') {
        const big = capI >= 3.6, zo = { zone: KT.ZONE.I, hr: KT.HR.I, piste: true };
        if (v === 1) { const st = big ? [400, 800, 1200, 800, 400] : [200, 400, 600, 400, 200]; const core = st.reduce((a, b) => a + b, 0) / 1000;
          return S.blocs(Math.max(km, core * 1.6 + 4), `Pyramide ${st.join('-')} m`, 'v', st.map((d) => ({ n: 1, d, p: pIv(d), apres: r30(d / 1000 * I * 0.8) })), { ...zo, jeu: 'pyramide' }); }
        if (v === 2) { const st = capI >= 4 ? [1200, 1000, 800, 600, 400] : [800, 600, 400, 200]; const core = st.reduce((a, b) => a + b, 0) / 1000;
          return S.blocs(Math.max(km, core * 1.6 + 4), `Échelle descendante ${st.join('-')} m · de plus en plus vite`, 'v', st.map((d) => ({ n: 1, d, p: pIv(d), apres: r30(d / 1000 * I * 0.8) })), { ...zo, jeu: 'echelle' }); }
        const d = V >= 70 ? 1000 : 800; const reps = clamp(Math.floor(capI * 1000 / d), 3, 10); return S.vma(Math.max(km, reps * d / 1000 + 4), reps, d, opts);
      }
      if (kind === 'R') {
        const zo = { zone: KT.ZONE.R, hr: KT.HR.R, piste: true };
        if (v === 1) { const reps = clamp(Math.floor(capR * 1000 / 300), 5, 12); return S.vitesse(Math.max(km, reps * 0.3 * 1.6 + 4), reps, 300, opts); }
        if (v === 2) { const n = clamp(Math.floor(capR * 1000 / 600), 3, 6); return S.blocs(Math.max(km, n * 0.6 * 1.8 + 4), `Vitesse ${n} × (200 + 400 m)`, 'v', [{ n, d: 200, p: 'R', rec: { d: 200, how: 'marche' }, apres: 0 }, { n, d: 400, p: 'R', rec: { d: 400, how: 'trot' } }], zo); }
        const d = 200 + (V >= 50 ? 200 : 0); const reps = clamp(Math.floor(capR * 1000 / d), 6, 16); return S.vitesse(Math.max(km, reps * d / 1000 * 1.6 + 4), reps, d, opts);
      }
      if (kind === 'T') {
        const d = [1000, 1600, 2000][v % 3]; const n = clamp(Math.floor(capT * 0.8 * 1000 / d), 2, 8);
        return S.blocs(Math.max(km, n * (d / 1000 + 0.3) + 4), `Seuil ${n} × ${d} m`, 'q', [{ n, d, p: 'T', rec: { t: d >= 2000 ? 90 : 60, how: 'trot' } }], { zone: KT.ZONE.T, hr: KT.HR.T, piste: true });
      }
      const p = kind === 'M' ? 'M' : 'T', lab = kind === 'M' ? 'marathon' : 'semi'; const tot = kind === 'M' ? clamp(capM * 0.5, 4, 16) : clamp(capT, 4, 12);
      if (v === 1 && tot >= 6) { const n = clamp(Math.round(tot / 2), 2, 6); return S.blocs(Math.max(km, n * 3 + 3), `Allure ${lab} alternée ${n} × (2 km vite + 1 km facile)`, 'q', [{ n, d: 2000, p, rec: { d: 1000, how: 'footing' } }], { zone: KT.ZONE[p], hr: KT.HR[p], piste: true }); }
      const n = clamp(Math.round(tot / 2), 2, 8); return S.blocs(Math.max(km, n * 2.3 + 4), `Allure ${lab} ${n} × 2000 m`, 'q', [{ n, d: 2000, p, rec: { t: p === 'M' ? 120 : 90, how: 'trot' } }], { zone: KT.ZONE[p], hr: KT.HR[p], piste: true });
    };
    // semaine avec un jour de piste : l'autre séance de qualité se fait sur route, au temps ou à l'allure de course
    // (seuil en minutes, tempo, changements d'allure, progressif, allure marathon ou semi), jamais des répétitions
    // en mètres qui doubleraient la piste ; VMA et vitesse restent pour la piste.
    const route = (slot: number) => !isTrack(slot) && qDays.some((_: any, i: number) => isTrack(i));
    const kindOf = (kind: any, slot: number) => route(slot) && (kind === 'I' || kind === 'R') ? 'T' : kind;
    const mkQ = (kind0: any, slot: any, forced?: number) => {
      const kind = kindOf(kind0, slot);
      const s0 = mkQ0(kind, slot, forced);
      if (s0) s0.k = kind;
      return s0;
    };
    const mkQ0 = (kind: any, slot: any, forced?: number): any => {
      // avec 3 sorties ou moins, la séance de qualité porte plus de la semaine (échauffement et retour au calme plus longs) :
      // sinon la sortie longue devait tout prendre (P19 : 76 % de la semaine pour 2 sorties ; cahier du coach, lot 2)
      const km = qKm(n <= 3 ? Math.max(0.17, (1 - shareL) / Math.max(1, n - 1) * 0.85) : 0.17, 3, qDays[slot]);
      const opts = { piste: piste && G.pisteDays && G.pisteDays.includes(qDays[slot]) };
      const pick = (n: number) => forced != null ? forced % n : (ph === 3 ? 0 : (qWeek + slot * 2) % n); // affûtage : la forme classique, la plus simple
      // trail (cahier du coach, lot 2) : côtes longues à l'effort du seuil, descentes techniques ; jamais sur la piste
      if (kind === 'hillL') { const s1 = S.cotes(km, clamp(Math.round(3 + V / 15), 4, 8), 240); s1.t = s1.t.replace('Côtes', 'Côtes longues') + ' · effort seuil'; s1.spec.zone = KT.ZONE.T; s1.spec.hr = KT.HR.T; return s1; }
      if (kind === 'desc') { const nD = clamp(Math.round(4 + V / 20), 4, 8); return S.blocs(km, `Descentes ${nD} × 1 min · pas courts et rapides`, 'q', [{ n: nD, t: 60, p: 'fart', rec: { t: 120, how: 'remontée en marchant' } }], { zone: 'Z2–Z3', hr: 'au ressenti, relâché' }); }
      // tempo continu à l'allure marathon (Hansons : chaque jeudi, de 8 à 16 km au fil du bloc) ; sur la piste, en blocs de 2 km
      if (kind === 'MT' && !isTrack(slot)) { const tk = Math.round(clamp(8 + (w - baseW - 1) * 0.8, 6, Math.min(16, capM))); const s1 = S.allure(Math.max(km, tk + 4), 1, tk, 'M', { label: 'marathon' }); s1.t = `Tempo à l’allure marathon · ${fr(tk)} km`; return s1; }
      // footing progressif : facile, puis allure marathon, puis seuil (base qui travaille, demande de judo, 8 déc. 2026)
      if (kind === 'PROG' && !isTrack(slot)) return S.progressif(Math.max(km, 7));
      // trail : des côtes ne se courent pas sur la piste, elles restent dehors même un jour de piste collé à la sortie longue
      if (isTrack(slot) && !(TR && kind === 'hill' && adj(qDays[slot], longDay))) return mkPiste(kind === 'MT' ? 'M' : kind === 'PROG' || kind === 'TN' ? 'T' : kind, km, pick(NV[kind] || 1));
      const I = KT.paceMid('I'), T = KT.paceMid('T');
      if (kind === 'strides') return S.footing(km, { strides: 6, title: 'Footing et lignes droites' });
      if (kind === 'hill') {
        if (pick(2) === 1 && V >= 25) { const n = clamp(Math.round(4 + V / 20), 4, 8); return S.cotes(km, n, 60); }
        return S.cotes(km, clamp(Math.round(6 + V / 15), 6, 12), V > 60 ? 45 : 30);
      }
      if (kind === 'fart') {
        const v = pick(3);
        if (v === 1) return S.blocs(km, 'Fartlek pyramide 1-2-3-2-1 min', 'e', [60, 120, 180, 120, 60].map((t) => ({ n: 1, t, p: 'fart', apres: t })), { zone: KT.ZONE.fart, hr: KT.HR.fart, jeu: 'pyramide' });
        if (v === 2) { const n = clamp(Math.round(8 + V / 10), 8, 15); return S.blocs(km, `Footing et ${n} × 30 s allègres`, 'e', [{ n, t: 30, p: 'fart', rec: { t: 60, how: 'trot' } }], { zone: KT.ZONE.fart, hr: KT.HR.fart }); }
        return S.fartlek(km, clamp(Math.round(5 + V / 15), 5, 12));
      }
      if (kind === 'I') {
        const big = capI >= 3.6, v = pick(5), zo = { zone: KT.ZONE.I, hr: KT.HR.I, ...opts };
        if (v === 1) { const st = big ? [400, 800, 1200, 800, 400] : [200, 400, 600, 400, 200]; const core = st.reduce((a, b) => a + b, 0) / 1000;
          return S.blocs(Math.max(km, core * 1.6 + 4), `Pyramide ${st.join('-')} m`, 'v', st.map((d) => ({ n: 1, d, p: pIv(d), apres: r30(d / 1000 * I * 0.8) })), { ...zo, jeu: 'pyramide' }); }
        if (v === 2) { const sets = capI >= 3 ? 2 : 1, n = capI >= 5 ? 10 : capI >= 3 ? 8 : 6;
          return S.blocs(Math.max(km, sets * n * 30 / I * 2 + 4), `30/30 · ${sets} × ${n}`, 'v', Array.from({ length: sets }, () => ({ n, t: 30, p: 'I', rec: { t: 30, how: 'trot' }, apres: 180 })), { ...zo, jeu: '30-30' }); }
        if (v === 3) { const st = capI >= 4 ? [1200, 1000, 800, 600, 400] : [800, 600, 400, 200]; const core = st.reduce((a, b) => a + b, 0) / 1000;
          return S.blocs(Math.max(km, core * 1.6 + 4), `Échelle descendante ${st.join('-')} m · de plus en plus vite`, 'v', st.map((d) => ({ n: 1, d, p: pIv(d), apres: r30(d / 1000 * I * 0.8) })), { ...zo, jeu: 'echelle' }); }
        if (v === 4) { const n = clamp(Math.floor(capI * I / 60 / 3), 3, 8);
          return S.blocs(Math.max(km, n * 180 / I * 1.6 + 4), `VMA ${n} × 3 min`, 'v', [{ n, t: 180, p: 'I', rec: { t: 120, how: 'trot' } }], zo); }
        const d = V >= 70 ? 1000 : 800; const reps = clamp(Math.floor(capI * 1000 / d), 3, 10); return S.vma(Math.max(km, reps * d / 1000 + 4), reps, d, opts);
      }
      if (kind === 'R') {
        const v = pick(4), zo = { zone: KT.ZONE.R, hr: KT.HR.R, ...opts };
        if (v === 1) { const reps = clamp(Math.floor(capR * 1000 / 300), 5, 12); return S.vitesse(Math.max(km, reps * 0.3 * 1.6 + 4), reps, 300, opts); }
        if (v === 2 && V >= 35) return S.blocs(Math.max(km, 9), 'Fartlek Mona · 20 min', 'v', [{ n: 2, t: 90, p: 'T', rec: { t: 90, how: 'footing soutenu' }, apres: 90 }, { n: 4, t: 60, p: 'I', rec: { t: 60, how: 'footing soutenu' }, apres: 60 }, { n: 4, t: 30, p: 'I', rec: { t: 30, how: 'footing soutenu' }, apres: 30 }, { n: 4, t: 15, p: 'R', rec: { t: 15, how: 'footing soutenu' } }], { ...zo, zone: 'Z3–Z5', hr: 'au ressenti, de soutenu à très vite', jeu: 'mona' });
        if (v === 3) { const n = clamp(Math.floor(capR * 1000 / 600), 3, 6); return S.blocs(Math.max(km, n * 0.6 * 1.8 + 4), `Vitesse ${n} × (200 + 400 m)`, 'v', [{ n, d: 200, p: 'R', rec: { d: 200, how: 'marche' }, apres: 0 }, { n, d: 400, p: 'R', rec: { d: 400, how: 'trot' } }], zo); }
        const d = 200 + (V >= 50 ? 200 : 0); const reps = clamp(Math.floor(capR * 1000 / d), 6, 16); return S.vitesse(Math.max(km, reps * d / 1000 * 1.6 + 4), reps, d, opts);
      }
      if (kind === 'T') {
        const v = route(slot) ? [0, 2, 3, 4, 6][pick(5)] : pick(7), zo = { zone: KT.ZONE.T, hr: KT.HR.T };
        // formes qui finissent plus vite (règle de terrain, à la manière des « cruise intervals » de Daniels terminés
        // à l'allure 10 km) : le dernier kilomètre, ou les 5 dernières minutes, à l'allure 10 km
        if (v === 5) { const n = clamp(Math.floor(capT * 0.8), 3, 8); return S.blocs(Math.max(km, n * 1.3 + 4), `Seuil ${n} × 1 km · le dernier à l’allure 10 km`, 'q', [{ n: n - 1, d: 1000, p: 'T', rec: { t: 60, how: 'trot' }, apres: 60 }, { n: 1, d: 1000, p: 'K10' }], zo); }
        if (v === 6) { const min = clamp(Math.round(capT * T / 60 * 0.6 / 5) * 5, 15, 30); return S.blocs(Math.max(km, min * 60 / T + 4), `Tempo ${min} min · les 5 dernières à l’allure 10 km`, 'q', [{ n: 1, t: (min - 5) * 60, p: 'T' }, { n: 1, t: 300, p: 'K10' }], zo); }
        if (v === 1) { const n = clamp(Math.floor(capT * 0.8), 3, 8); return S.blocs(Math.max(km, n * 1.3 + 4), `Seuil ${n} × 1 km`, 'q', [{ n, d: 1000, p: 'T', rec: { t: 60, how: 'trot' } }], zo); }
        if (v === 2) { const min = clamp(Math.round(capT * T / 60 * 0.6 / 5) * 5, 15, 30); return S.blocs(Math.max(km, min * 60 / T + 4), `Tempo continu ${min} min`, 'q', [{ n: 1, t: min * 60, p: 'T' }], zo); }
        if (v === 3) { const n = clamp(Math.round(V / 12), 4, 8); return S.blocs(Math.max(km, n * 4 * 60 / T + 4), `Changements d’allure ${n} × (2 min vite, 2 min facile)`, 'q', [{ n, t: 120, p: 'T', rec: { t: 120, how: 'footing' } }], { ...zo, jeu: 'changements' }); }
        if (v === 4 && km >= 7) return S.progressif(km);
        const tot = clamp(capT * T / 60, 12, 60); const blk = tot >= 40 ? 10 : tot >= 24 ? 8 : 6; const reps = clamp(Math.floor(tot / blk), 2, 6); return S.seuil(Math.max(km, reps * blk * 60 / T + 4), reps, blk);
      }
      // seuil fractionné « à la norvégienne » (choix de judo, 26 déc. 2026, audit de pointe des 500 plans) : beaucoup de temps
      // au seuil en répétitions courtes et récupérations brèves, pour rester juste sous le seuil sans s'épuiser ; 2 séances
      // par semaine pour le confirmé du 10 km au marathon (cite('haugen2022') : 2 à 3 séances au seuil par semaine chez les
      // coureurs de classe mondiale ; volumes adaptés aux amateurs : 6 × 1 000 m ou 14 × 400 m). Chaque séance reste dans la
      // limite de Daniels pour le seuil (capT, 10 % de la semaine) ; formes et nombres = règles de terrain.
      if (kind === 'TN') {
        const v = pick(3), zo = { zone: KT.ZONE.T, hr: KT.HR.T };
        if (v === 1) { const n = clamp(Math.floor(capT * 0.9 / 0.4), 10, 25); return S.blocs(Math.max(km, n * 0.4 + n * 30 / KT.paceMid('REC') + 4), `Seuil fractionné ${n} × 400 m · récup. 30 s`, 'q', [{ n, d: 400, p: 'T', rec: { t: 30, how: 'trot' } }], zo); }
        if (v === 2) { const n = clamp(Math.round(capT * T / 60 * 0.9 / 6), 3, 6); return S.blocs(Math.max(km, n * 6 * 60 / T + 4), `Seuil fractionné ${n} × 6 min · récup. 1 min`, 'q', [{ n, t: 360, p: 'T', rec: { t: 60, how: 'trot' } }], zo); }
        const n = clamp(Math.floor(capT * 0.9), 5, 10); return S.blocs(Math.max(km, n * 1.2 + 4), `Seuil fractionné ${n} × 1000 m · récup. 1 min`, 'q', [{ n, d: 1000, p: 'T', rec: { t: 60, how: 'trot' } }], zo);
      }
      if (kind === 'M' || kind === 'SEMI') {
        const p = kind === 'M' ? 'M' : 'T', lab = kind === 'M' ? 'marathon' : 'semi'; const tot = kind === 'M' ? clamp(capM * 0.5, 4, 16) : clamp(capT, 4, 12);
        if (pick(2) === 1 && tot >= 6) { const n = clamp(Math.round(tot / 2), 2, 6); return S.blocs(Math.max(km, n * 3 + 3), `Allure ${lab} alternée ${n} × (2 km vite + 1 km facile)`, 'q', [{ n, d: 2000, p, rec: { d: 1000, how: 'footing' } }], { zone: KT.ZONE[p], hr: KT.HR[p] }); }
        const reps = tot >= 9 ? 3 : 2; const d = Math.round(tot / reps); return S.allure(Math.max(km, reps * d + 4), reps, d, p, { label: lab });
      }
    };
    // une séance de semaine ne dépasse pas la durée disponible : on retire des répétitions, sinon on passe à une forme plus courte
    const trim = (s: any, durMax: number) => { for (let k = 0; k < 6 && s.sec > durMax * 1.1; k++) { const g = s.spec.seq.find((x: any) => x.k === 'rep'); if (!g || g.n <= 2) break; g.n--; const w = s.spec.seq.find((x: any) => x.k === 'wu'); if (w && w.km > 2 && s.sec > durMax * 1.25) w.km--; s.t = s.t.replace(/\d+ ×/, g.n + ' ×'); s.km = KT.specKm(s.spec); s.sec = KT.specSec(s.spec); } return s; };
    const fit = (kind: any, slot: any, forced?: number) => {
      const durMax = Math.min(durOf(qDays[slot]), capL1 * KT.paceMid('E'));
      let s = mkQ(kind, slot, forced);
      if (s.sec <= durMax * 1.1) return s;
      if (isTrack(slot)) {
        const kmP = Math.max(2, Math.floor(durMax / KT.paceMid('E')) - 1);
        if (kind === 'strides') return trackStrides(kmP);
        s = trim(s, durMax); if (s.sec <= durMax * 1.1) return s;
        const v = S.vitesse(kmP, clamp(Math.round(durMax / 60 / 6), 4, 8), 200, { piste: true });
        return v.sec <= durMax * 1.1 ? v : trackStrides(kmP);
      }
      const short = S.fartlek(Math.max(2, Math.floor(durMax / KT.paceMid('E')) - 1), clamp(Math.round(durMax / 60 / 6), 3, 8));
      const kmT = Math.max(2, Math.floor(durMax / KT.paceMid('E')) - 1);
      if (kind === 'strides') return S.footing(kmT, { strides: 6, title: 'Footing et lignes droites' });
      if (kind === 'hill') { const c = S.cotes(kmT, clamp(Math.round(6 + V / 15), 6, 12), V > 60 ? 45 : 30); if (c.sec <= durMax * 1.1) return c; }
      // forme courte (lot 4) : l'intention de la séance est gardée tant que 25 min sont disponibles
      const court = durMax >= 25 * 60 ? S.court(kind, durMax, { km: Math.min(s.km, Math.floor(durMax / KT.paceMid('E'))) }) : null, okC = court && court.sec <= durMax * 1.1;
      if (kind === 'fart' || kind === 'hill' || durMax < 40 * 60) return kind === 'fart' && short.sec <= durMax * 1.1 ? short : okC ? court : short.sec <= durMax * 1.1 ? short : S.footing(kmT, { strides: 4, title: 'Footing et lignes droites' });
      for (let k = 0; k < 6 && s.sec > durMax * 1.1; k++) { const g = s.spec.seq.find((x: any) => x.k === 'rep'); if (!g || g.n <= 2) break; g.n--; const w = s.spec.seq.find((x: any) => x.k === 'wu'); if (w && w.km > 2 && s.sec > durMax * 1.25) w.km--; s.t = s.t.replace(/\d+ ×/, g.n + ' ×'); s.km = KT.specKm(s.spec); s.sec = KT.specSec(s.spec); }
      return s.sec <= durMax * 1.1 ? s : okC ? court : short;
    };
    const plan0 = (() => {
      if (stop || pregnant || (injured && w <= 3) || (reprise && w <= 2)) return [];
      if (injured && w <= 6) return ['fart']; // après une blessure : 3 semaines de fartlek doux avant le fractionné
      if (cyc) {
        const c = cycPos(w), k = Math.floor((w - 1) / 6), spe = goalM <= 5000 ? 'I' : 'T', aut = spe === 'I' ? 'T' : 'I';
        if (c === 5) return []; // semaine du test : le test remplace la sortie longue
        if (c <= 1) return [(c + k) % 2 ? 'hill' : 'fart', 'strides'];
        return [k % 2 ? aut : spe, 'strides'];
      }
      // petit volume (sous 22 km/sem) : base en côtes et fartlek, puis une semaine sur deux une séance courte à l'allure de la
      // course (revue coach des 1000 plans, 25 déc. 2026 : 142 plans sur 149 sous 20 km n'avaient jamais l'allure de course ;
      // Higdon, Daniels plans blanc et rouge : une séance courte par semaine dès le débutant). Volumes de Daniels (capR, capI, capT).
      if (V < 22) {
        const spe = goalM <= 3000 ? 'R' : goalM <= 5000 ? 'I' : goalM <= 10000 ? (Math.floor(w / 2) % 2 ? 'T' : 'I') : 'T';
        return ph === 0 || TR ? [w % 2 ? 'fart' : 'hill', 'strides'] : [w % 2 ? spe : (goalM <= 5000 ? 'hill' : 'fart'), 'strides'];
      }
      // 3e séance du coureur confirmé : modérée (côtes ou fartlek en alternance), la veille ou l'avant-veille de la longue
      const t3 = w % 2 ? 'hill' : 'fart', M42 = goalM >= 42000 && goalM <= 42195 && !TR;
      // base qui travaille dès la semaine 1 (Daniels phase I, Pfitzinger) : côtes ou fartlek, puis footing progressif ou
      // seuil court ; avant, une seule séance légère (lignes droites, 200 m)
      if (ph === 0) return confirme ? [w % 2 ? 'hill' : 'fart', w % 2 ? 'PROG' : 'T', w % 2 ? 'fart' : 'hill'] : nQual >= 2 ? [w % 2 ? 'hill' : 'fart', w % 2 ? 'PROG' : 'T'] : [w % 2 ? 'hill' : 'fart', 'strides'];
      // revue coach des 1000 plans (25 déc. 2026) : VMA une semaine sur deux en développement trail (aucune dans les 70 plans de
      // trail ; Koop 2016) ; 10 km : vitesse courte (allure R) une semaine sur deux en spécifique pour le confirmé (Daniels)
      // confirmé du 10 km au marathon (choix de judo, 26 déc. 2026) : 2 séances de seuil fractionné par semaine (TN) au lieu
      // d'une VMA et d'un seuil ; la VMA revient une semaine sur deux en spécifique 10 km, l'allure semi et le tempo marathon
      // restent la 2e séance en spécifique semi ; en marathon, le tempo à l'allure marathon du jeudi reste chaque semaine (choix
      // de judo du 9 déc.) et compte comme 2e séance proche du seuil
      if (confirme && ph === 1) return M42 ? ['TN', 'MT', t3] : TR ? [w % 2 ? 'hill' : 'I', 'T', 'fart'] : goalM <= 5000 ? ['I', 'R', 'T'] : ['TN', 'TN', t3];
      if (confirme && ph === 2) return M42 ? ['TN', 'MT', t3] : TR ? ['hillL', w % 2 === 0 ? 'desc' : 'T', 'fart'] : goalM >= 21000 ? ['TN', 'SEMI', t3] : goalM >= 10000 ? [w % 2 ? 'I' : 'TN', 'TN', t3] : ['I', 'R', 'T'];
      // trail : côtes à chaque phase, descentes une semaine sur deux en spécifique, pas d'allure marathon
      if (TR) return ph === 1 ? [w % 2 ? 'hill' : 'I', 'T'] : ph === 2 ? ['hillL', w % 2 === 0 ? 'desc' : 'T'] : ['T'];
      // 1 500 m et 3 000 m : la vitesse (R, allure du mile) une semaine sur deux en tête, même avec une seule séance de qualité
      // (revue coach des 500 plans : 17 plans de demi-fond sur 40 sans aucune répétition à l'allure de course)
      const df = goalM <= 3000 && w % 2 === 1;
      if (ph === 1) return goalM <= 5000 ? (df ? ['R', 'I'] : ['I', 'R']) : ['I', 'T'];
      if (ph === 2) return goalM >= 42000 ? ['T', 'M'] : goalM >= 21000 ? ['T', 'SEMI'] : goalM >= 10000 ? ['I', 'T'] : df ? ['R', 'I'] : ['I', 'R'];
      return [goalM >= 21000 ? (goalM >= 42000 ? 'M' : 'SEMI') : 'T'];
    })();
    // semaine légère (lot 3) : en volume, une seule séance de qualité, courte ; en intensité ou autour d'une course, aucune
    const lt = LTYPE.get(w), leger = light && !cyc && lt === 'volume' && plan0[0] && plan0[0] !== 'strides' && !isTrack(0);
    // autres sports (lot 3) : 1 séance dure à pied au plus avec 6 h et plus, ou 3 h de sports à impact ; 2 dès 3 h
    const maxQ = multi6 || impact3 ? 1 : AU.heures >= 3 ? 2 : 9;
    const plan0b = light && !cyc ? (leger ? [plan0[0], 'strides'] : plan0.length ? ['strides'] : []) : plan0.map((k: any, i: number) => i >= maxQ && k !== 'strides' ? 'strides' : k);
    // une séance collée à la sortie longue (seul jour possible, ou 3e séance du confirmé) reste modérée : côtes ou fartlek,
    // jamais de VMA, de seuil ni de côtes longues la veille ou le lendemain de la longue (restes de l'audit, 20 déc. 2026 :
    // 7 plans). Un jour de piste choisi garde la piste, avec une séance modérée (vitesse courte ou tours allègres).
    // Trail : des côtes courtes sur route ou sentier (le trail garde ses côtes).
    // tous les jours de séance collés à la sortie longue (jours de course qui se suivent, ex. samedi et dimanche) : une semaine
    // sur deux, en développement et en spécifique, la séance de la veille devient la séance spécifique de la distance, en forme
    // courte (40 min au plus), et la sortie longue reste facile (revue coach des 1000 plans, 25 déc. 2026 : 21 plans sans
    // aucune séance spécifique ; samedi qualité, dimanche longue facile, comme dans les plans pour coureurs du week-end)
    const toutColle = qDays.length > 0 && qDays.every((q: any) => adj(q, longDay));
    const speVeille = toutColle && course && !input.noRace && !TR && goalM < 42000 && !beginner && !light && !stop && !pregnant && !(injured && w <= 3) && !(reprise && w <= 2) && ph >= 1 && ph <= 2 && w % 2 === 0 && maxQ >= 1 && plan0b.some((k: any) => k && k !== 'strides');
    const speK = goalM <= 3000 ? 'R' : goalM <= 5000 ? 'I' : goalM <= 10000 ? (Math.floor(w / 2) % 2 ? 'T' : 'I') : 'SEMI';
    let speI = -1;
    // la séance modérée (côtes, fartlek) va au jour collé à la sortie longue, la séance dure à un jour libre : l'ordre des jours
    // de séance ne suit pas la semaine (26 déc. 2026 : le seuil fractionné tombait la veille de la longue et devenait des côtes)
    const p0 = plan0b.slice(), modere = (k: any) => ['hill', 'fart', 'strides'].includes(k);
    qDays.forEach((d: any, i: number) => { if (!adj(d, longDay) || !p0[i] || modere(p0[i])) return; const j = qDays.findIndex((e: any, k: number) => k !== i && !adj(e, longDay) && p0[k] && modere(p0[k]) && p0[k] !== 'strides'); if (j >= 0) [p0[i], p0[j]] = [p0[j], p0[i]]; });
    const plan = p0.map((k: any, i: number) => {
      if (speVeille && speI < 0 && k && k !== 'strides' && qDays[i] && adj(qDays[i], longDay)) { speI = i; return speK; }
      if (!k || !qDays[i] || !adj(qDays[i], longDay) || k === 'strides') return k;
      if (TR) return 'hill';
      return ['hill', 'fart'].includes(k) ? k : w % 2 ? 'hill' : 'fart';
    });
    qDays.forEach((d: any, i: any) => { if (plan[i]) qual.push([d, i === speI ? Object.assign(S.court(plan[i], Math.min(durOf(d), 40 * 60), { km: qKm(0.15, 3, d) }), { k: plan[i] }) : leger && i === 0 ? Object.assign(S.court(plan[i], Math.min(durOf(d), 35 * 60), { km: qKm(0.15, 3, d) }), { k: plan[i] }) : fit(plan[i], i)]); });
    // semaine de densité du cycle : une répétition de plus, si la séance tient encore dans le temps disponible
    if (cyc && cycPos(w) === 4 && qual.length) {
      const [d, s] = qual[0], g = s.spec && s.spec.seq.find((x: any) => x.k === 'rep');
      if (g && g.n >= 2 && s.f !== 'e') { g.n++; const sec = KT.specSec(s.spec); if (sec <= durOf(d) * 1.1) { s.t = s.t.replace(/\d+ ×/, g.n + ' ×'); s.km = KT.specKm(s.spec); s.sec = sec; s.t += ' · densité'; } else g.n--; }
    }
    if (!light && plan.some((k: any) => k !== 'strides')) qWeek++;
    // allure de course dans la sortie longue (Daniels, Pfitzinger) :
    // - marathon : en développement, une semaine sur deux, fin de sortie longue à l'allure marathon (4 à 8 km) ;
    //   en spécifique, chaque semaine pleine (en alternance 2 blocs ou un bloc continu) ;
    //   3 semaines avant la course : répétition générale, jusqu'à un semi à l'allure marathon ;
    //   jamais plus que la limite de Daniels pour l'allure marathon (20 % de la semaine, 29 km au plus) ;
    // - semi : en spécifique, une semaine sur deux, des blocs à l'allure semi.
    // Une séance de qualité la veille ou le lendemain de cette sortie longue devient un footing avec lignes droites
    // (coureur confirmé : un fartlek court ; sa longue travaille aussi quand une séance la touche, 9 déc. 2026).
    let longS = S.longue(L), longAm: any = null, longTitre = '';
    const okAm = !light && !stop && !pregnant && !(injured && w <= 3) && course && !input.noRace;
    const voisinsQ = qDays.filter((q: any) => adj(q, longDay));
    if (okAm && goalM >= 42000 && goalM <= 42195 && L >= 14) {
      const capMl = Math.min(V * 0.2, 29);
      if (w === weeks - 3 && ph >= 2) {
        // dès 25 km de sortie longue, un semi complet à l'allure marathon (décision de Julien, 18 déc. 2026 ; avant : borné à
        // 20 % de la semaine, la limite de Daniels pour l'allure marathon, qui demandait 105 km/sem pour un semi complet)
        const blk = L >= 25 ? 21.1 : Math.floor(Math.min(21.1, capMl, L - 5));
        if (blk >= 10) { longAm = { n: 1, km: blk >= 21 ? 21.1 : blk, p: 'M' }; longTitre = blk >= 21 ? 'Répétition générale · semi à l’allure marathon' : `Répétition générale · ${blk} km à l’allure marathon`; }
      } else if (ph === 2 && !(confirme && voisinsQ.length && w % 2 === 1)) {
        // coureur confirmé : une semaine sur deux, la longue reste facile et la 3e séance (veille de la longue) est vraie ;
        // l'allure marathon de la semaine est alors dans le tempo du jeudi (Hansons, Pfitzinger)
        const deux = w % 2 === 0, tot = Math.floor(Math.min(capMl, L * (deux ? 0.4 : 0.45), 16));
        if (tot >= 6) longAm = deux && tot >= 8 ? { n: 2, km: Math.floor(tot / 2), p: 'M' } : { n: 1, km: tot, p: 'M' };
      } else if (ph === 1 && w % 2 === 1 && (confirme || !voisinsQ.length)) {
        const fin = Math.floor(Math.min(capMl, clamp(L * 0.22, 4, 8)));
        if (fin >= 4) { longAm = { n: 1, km: fin, p: 'M' }; longTitre = `Sortie longue · fin à l’allure marathon (${fin} km)`; }
      }
    } else if (okAm && !TR && ph === 2 && goalM >= 21000 && goalM < 42000 && w % 2 === 0 && L >= 14 && (confirme || !voisinsQ.length)) {
      const blk = clamp(Math.round(L * 0.25), 3, 8); longAm = { n: blk >= 8 ? 2 : 1, km: blk >= 8 ? Math.round(blk / 2) : blk, p: 'T' };
    } else if (okAm && ph >= 1 && ph <= 2 && goalM < 42000 && G.dist !== 'trail' && L >= 12 && (confirme || !voisinsQ.length) && (goalM >= 21000 ? (ph === 1 && w % 2 === 1) : w % 2 === 0)) {
      // les autres distances (règle de terrain, à la manière de Pfitzinger et Daniels) : une semaine sur deux, hors base,
      // semaine légère et affûtage, une fin de sortie longue plus soutenue. Semi en développement : fin à l'allure
      // marathon. 10 km et moins : en alternance une fin progressive à l'allure marathon et une fin rapide au seuil.
      if (goalM >= 21000 || (w / 2) % 2 === 1) { const fin = clamp(Math.round(L * 0.2), 3, 5); longAm = { n: 1, km: fin, p: 'M' }; longTitre = `Sortie longue · ${fr(fin)} km de fin à l’allure marathon`; }
      else { const fin = L >= 16 ? 3 : 2; longAm = { n: 1, km: fin, p: 'T' }; longTitre = `Sortie longue · ${fr(fin)} km de fin au seuil`; }
    }
    if (speI >= 0) { longAm = null; longTitre = ''; } // la séance spécifique touche la longue : la longue reste facile
    if (longAm) { longS = S.longue(L, longAm); if (longTitre) longS.t = longTitre; }
    if (w === weeks && course && !input.noRace) longS = S.race(goalM, nomCourse, target || pred);
    if (cyc && cycPos(w) === 5) longS = S.test(goalM < 5000 ? 3000 : 5000);
    out[dayIdx(longDay)] = longS;
    qual.forEach(([d, s]: any) => { out[dayIdx(d)] = s; });
    // coureur confirmé : la séance collée à une longue qui travaille devient un fartlek court (modéré), pas un footing
    if (longAm && (longAm.p === 'M' || confirme)) voisinsQ.forEach((q: any) => { const i = dayIdx(q), s0 = out[i]; if (!['q', 'v'].includes(s0.f) && !(confirme && s0.spec && s0.spec.seq.some((g: any) => g.k === 'rep'))) return; const k = Math.max(3, Math.round(s0.km * 0.8)); out[i] = piste && pisteDays.includes(q) ? trackStrides(k) : confirme ? S.fartlek(k, clamp(Math.round(4 + V / 30), 5, 8)) : S.footing(k, { strides: 6, title: 'Footing et lignes droites' }); });
    if (longS.f === 'race') { const b = (dayIdx(longDay) + 6) % 7; if (['q', 'v'].includes(out[b].f)) out[b] = S.footing(Math.max(3, Math.round(out[b].km * 0.6)), { strides: 4, title: 'Footing court et lignes droites' }); }
    // le reste du volume en footings, plafonnés par la durée disponible ; récupération le lendemain d'une séance dure
    // jours faciles : les jours de course encore libres, dont un jour de qualité sans séance cette semaine (semaine légère,
    // reprise) : avant, il restait vide et la semaine perdait une séance
    const easyDays = runDays.filter((d: any) => d !== longDay && out[dayIdx(d)].f === 'r');
    let rest = V - out.reduce((a: any, s: any) => a + (s.f === 'race' ? 0 : s.km), 0);
    // biquotidien : footing court le matin des jours faciles, d'abord ceux qui ne suivent pas une séance dure ; chaque
    // footing du matin compte dans le total de séances (doubles = séances − jours de course)
    const apresDur = (d: any) => ['q', 'v', 'l'].includes(out[(dayIdx(d) + 6) % 7].f) ? 1 : 0;
    const dbl: any[] = []; if (doubles && !(w === weeks && course && !input.noRace)) easyDays.slice().sort((a: any, b: any) => apresDur(a) - apresDur(b)).slice(0, doubles).forEach((d: any) => { const k = clamp(Math.round(V * 0.05), 5, 10); dbl.push([dayIdx(d), S.footing(k, { rec: true, title: 'Footing du matin' })]); });
    rest -= dbl.reduce((a, [, x]) => a + x.km, 0);
    
    // un footing ne dépasse jamais 80 % de la sortie longue (sa longueur avec 3 sorties ou moins, où la sortie longue garde
    // une part limitée de la semaine) ; s'il reste du volume, la sortie longue grandit (dans ses plafonds)
    // « Mon volume » au-delà des conseils : le temps (déjà allongé) limite les footings, et un footing ne dépasse jamais la
    // sortie longue ni 150 min (Daniels : footing E de 150 min au plus) ; avant, un seul footing de semaine prenait tout le
    // surplus (42 km un mercredi pour une sortie longue de 16 km, revue des 200 plans, déc. 2026)
    const easyCap = (d: any, rec: any) => libre ? Math.max(Math.min(3, Math.floor(durOf(d) / KT.paceMid('E'))), Math.min(Math.floor(durOf(d) / KT.paceMid(rec ? 'REC' : 'E')), Math.floor(Math.max(L, 5)), Math.floor(150 * 60 / KT.paceMid(rec ? 'REC' : 'E')))) : Math.max(Math.min(3, Math.floor(durOf(d) / KT.paceMid('E'))), Math.min(Math.floor(durOf(d) / KT.paceMid('E')), Math.floor(Math.max(Math.max(L, 5) * (n <= 3 ? 1 : 0.8), (light ? 0 : kmNow / Math.max(n, 1) * 1.1))), rec ? Math.floor(70 * 60 / KT.paceMid('REC')) : 999)); // footing ≤ 0,8 × longue, sauf pour garder le volume actuel (revue coach des 500 plans : 84 km/sem ramenés à 67 sur 5 km)
    const room = easyDays.reduce((a: any, d: any) => a + easyCap(d, false), 0);
    if (rest > room && longS.f === 'l') { const L2 = Math.floor(Math.min(capL1, timeL, goalLong * (goalM >= 21000 && goalM < 42000 && !TR ? 1.05 : 1.15), maxL, L + (rest - room))); /* semi : 24 km environ au plus (revue des 1000 plans : 26 km pour un semi) */ if (L2 > L) { rest -= L2 - L; L = L2; longS = S.longue(L, longAm); if (longTitre) longS.t = longTitre; out[dayIdx(longDay)] = longS; } }
    // répartition : les jours les plus plafonnés (veille de sortie longue, récupération) d'abord ; ce qu'ils ne peuvent pas
    // prendre revient aux autres jours (avant : ce reste était perdu, et le volume plafonnait vers 50 km sur 5 sorties)
    // récupération plafonnée à 70 min ; quand ce plafond ferait perdre du volume (beaucoup de séances dures, donc beaucoup de
    // lendemains), il ne garde que le lendemain de la sortie longue (règle de terrain)
    let recSouple = false;
    const capOf = (d: any) => { const pv = out[(dayIdx(d) + 6) % 7].f, prevH = ['q', 'v', 'l'].includes(pv) && (!recSouple || pv === 'l'), eve = (dayIdx(d) + 1) % 7 === dayIdx(longDay); const tk = Math.floor(durOf(d) / KT.paceMid('E')); return { tk, capD: eve ? Math.min(easyCap(d, prevH), Math.max(Math.min(kmMinE(d), tk), Math.round(L * (n <= 3 ? 0.6 : 0.4)))) : easyCap(d, prevH) }; };
    recSouple = rest > easyDays.reduce((a: number, d: any) => a + capOf(d).capD, 0) + 1;
    const kOf: Record<string, number> = {};
    easyDays.slice().sort((a: any, b: any) => capOf(a).capD - capOf(b).capD).forEach((d: any, i: any, arr: any[]) => { const left = arr.length - i; const { tk, capD } = capOf(d); const k = clamp(Math.round(rest / left), Math.min(kmMinE(d), tk, capD), capD); kOf[d] = k; rest -= k; });
    easyDays.forEach((d: any, i: any) => { const k = kOf[d], pv = out[(dayIdx(d) + 6) % 7].f; const prevHard = ['q', 'v', 'l'].includes(pv) && (!recSouple || pv === 'l'); out[dayIdx(d)] = S.footing(k, prevHard ? { rec: true, title: 'Footing de récupération' } : { title: 'Endurance fondamentale', strides: ph >= 1 && i === easyDays.length - 1 && qDays.length < 2 ? 6 : 0 }); });
    rest = V - out.reduce((a: any, s: any) => a + (s.f === 'race' ? 0 : s.km), 0) - dbl.reduce((a, [, x]) => a + x.km, 0);
    // si les minimums ont fait dépasser la cible, on raccourcit les footings (jamais sous kmMinE), puis le footing du matin
    let over = out.reduce((a: any, s: any) => a + (s.f === 'race' ? 0 : s.km), 0) + dbl.reduce((a, [, x]) => a + x.km, 0) - V;
    for (const d of easyDays.slice().reverse()) { if (over <= 1) break; const s0 = out[dayIdx(d)], k = Math.max(Math.min(kmMinE(d), s0.km), Math.round(s0.km - over)); if (k < s0.km) { over -= s0.km - k; out[dayIdx(d)] = S.footing(k, { rec: /récupération/.test(s0.t), title: s0.t }); } }
    // volume au pic choisi par le coureur = contrainte (audit du 18 déc. 2026) : s'il est encore dépassé, les footings descendent jusqu'à 3 km
    if (aVoulu && voulu < 9000) for (const d of easyDays.slice().reverse()) { if (over <= 1) break; const s0 = out[dayIdx(d)], k = Math.max(Math.min(3, s0.km), Math.round(s0.km - over)); if (k < s0.km) { over -= s0.km - k; out[dayIdx(d)] = S.footing(k, { rec: /récupération/.test(s0.t), title: s0.t }); } }
    // footings du matin raccourcis (3 km au moins), jamais retirés : ils font partie du total de séances annoncé
    for (const x of dbl) { if (over <= 1) break; const k = Math.max(3, Math.round(x[1].km - over)); if (k < x[1].km) { over -= x[1].km - k; x[1] = S.footing(k, { rec: true, title: 'Footing du matin' }); } }
    // jamais deux footings de suite (demande de judo, 8 déc. 2026) : avec 5 sorties et plus, hors base débutante, semaine
    // allégée et affûtage, le second devient un fartlek court (modéré : 1 min allègre, 1 min de trot), sauf un footing de
    // récupération. Règle de terrain de Tempo, à la manière des plans où chaque jour a un but (Hansons, Canova).
    if (!beginner && !light && ph < 3 && !stop && !pregnant && !(injured && w <= 3) && !(reprise && w <= 2) && n >= 5) {
      const plain = (x: any) => x && x.f === 'e' && x.spec && !x.spec.seq.some((g: any) => g.k === 'rep' || g.k === 'strides');
      for (let i = 0; i < 6; i++) if (plain(out[i]) && plain(out[i + 1])) {
        const j = /récupération/.test(out[i + 1].t) ? i : i + 1; if (/récupération/.test(out[j].t)) continue;
        const k = out[j].km; out[j] = S.fartlek(k, clamp(Math.round(4 + V / 30), 5, 8)); { const f = out[j], g = f.spec.seq.find((y: any) => y.k === 'wu' || y.k === 'run'); if (g && k > f.km) { g.km = Math.round((g.km + k - f.km) * 10) / 10; f.km = KT.specKm(f.spec); f.sec = KT.specSec(f.spec); } } i++; // km affichés = km du détail (audit du 18 déc.)
      }
    }
    // garde 80/20 : si l'intensité dépasse 20 % du temps, la dernière séance de qualité devient un footing avec lignes droites.
    // L'allure marathon est comptée à part (Hansons, Canova : du « modéré » chaque semaine ; demande de judo, 8 déc. 2026)
    const hardShare = () => { const tot = out.reduce((a: any, s: any) => a + (s.f === 'race' || (s.spec && s.spec.test) ? 0 : s.sec), 0); const h = out.reduce((a: any, s: any) => a + (s.spec && s.f !== 'race' && !s.spec.test ? s.spec.seq.filter((g: any) => g.k === 'rep' && g.p !== 'fart' && g.p !== 'M').reduce((b: any, g: any) => b + g.n * (g.t || g.d / 1000 * KT.paceMid(g.p)), 0) : 0), 0); return h / Math.max(1, tot); };
    if (hardShare() > 0.2 && qual.length > 1) { const [d, s0] = qual[qual.length - 1]; const k = Math.max(3, Math.round(s0.km * 0.8)); out[dayIdx(d)] = pisteDays.includes(d) && piste ? trackStrides(k) : S.footing(k, { strides: 6, title: 'Footing et lignes droites' }); }
    for (let k = 0; k < 4 && hardShare() > 0.2; k++) { const q = out.find((s: any) => ['q', 'v'].includes(s.f) && !s.spec.test); const g = q && q.spec.seq.find((x: any) => x.k === 'rep'); if (!g || g.n <= 2) break; g.n--; q.t = q.t.replace(/\d+ ×/, g.n + ' ×'); q.km = KT.specKm(q.spec); q.sec = KT.specSec(q.spec); }
    if (hardShare() > 0.22) { const i = out.findIndex((s: any) => ['q', 'v'].includes(s.f) && !s.spec.test); if (i > -1) out[i] = piste && pisteDays.includes(DAYS[i]) ? trackStrides(Math.max(2, out[i].km)) : S.fartlek(Math.max(2, out[i].km), 4); }
    // « Changer de séance » : pour chaque séance de qualité, d'autres formes de la même semaine (mêmes limites de Daniels,
    // même durée disponible, sur la piste le jour de piste), gardées seulement si la semaine reste à 80/20 au plus
    if (plan.some((k: any) => k !== 'strides')) {
      const base = hardShare();
      qual.forEach(([d, s0]: any) => {
        const i = dayIdx(d), cur = out[i], slot = qDays.indexOf(d);
        if (cur !== s0 || !['q', 'v'].includes(cur.f) && !(cur.spec && cur.spec.seq.some((g: any) => g.k === 'rep'))) return;
        // une séance plus légère (fartlek, lignes droites) collée à une séance dure : pas d'alternative de qualité, sinon deux
        // séances dures de suite (cas d'une sortie longue à l'allure marathon le lendemain)
        const dur = (x: any) => x && (['q', 'v', 'race'].includes(x.f) || (x.f === 'l' && x.spec && x.spec.seq.some((g: any) => g.k === 'rep')));
        if (!['q', 'v'].includes(cur.f) && ((i > 0 && dur(out[i - 1])) || (i < 6 && dur(out[i + 1])))) return;
        // sur route, une semaine avec piste : en plus du seuil, l'allure de course (marathon, semi) ou un fartlek au temps
        const extra = route(slot) && ph >= 1 ? [...(goalM >= 21000 ? [goalM >= 42000 ? 'M' : 'SEMI'] : []), 'fart'] : [];
        const kinds = [...new Set([plan[slot], ...plan, ...extra].filter((k: any) => k && k !== 'strides').map((k: any) => kindOf(k, slot)))];
        const alt: any[] = [], seen = new Set([cur.t]);
        for (const k of kinds) for (let v = 0; v < (isTrack(slot) ? NV[k] || 1 : ({ hill: 2, fart: 3, I: 5, R: 4, T: 5, M: 2, SEMI: 2 } as any)[k] || 1) && alt.length < 6; v++) {
          const a = fit(k, slot, v); if (seen.has(a.t) || !a.spec.seq.some((g: any) => g.k === 'rep' || ['M', 'T'].includes(g.p))) continue; // repli « lignes droites » : pas une séance de qualité
          // trop d'intensité pour la semaine : une répétition de moins (comme la garde 80/20), sinon pas proposée
          out[i] = a; let sh = hardShare();
          for (let r = 0; r < 4 && sh > Math.max(0.2, base) + 0.005; r++) { const g = a.spec.seq.find((x: any) => x.k === 'rep'); if (!g || g.n <= 2) break; g.n--; a.t = a.t.replace(/\d+ ×/, g.n + ' ×'); a.km = KT.specKm(a.spec); a.sec = KT.specSec(a.spec); sh = hardShare(); }
          out[i] = cur;
          if (sh > Math.max(0.2, base) + 0.005 || seen.has(a.t)) continue;
          /* sous contrainte (blessure, 6 h et plus d'autres sports, semaine allégée), jamais plus dur que la séance prévue (retour du
             coach, 19 déc. 2026 : les variantes ne doivent pas contourner les contraintes) : charge et minutes intenses au plus +5 % */
          // la veille de la sortie longue (3e séance du coureur confirmé) : seulement des séances modérées (côtes, fartlek),
          // jamais de seuil ni de VMA à la place (choix de judo, 19 déc. 2026)
          if (adj(d, longDay) && !['hill', 'fart'].includes(k)) continue;
          if (injured || multi6 || light) { const c0 = chargeSeance(cur, P), c1 = chargeSeance(a, P);
            if (c1.interne > c0.interne * 1.05 + 1 || c1.intenseMin > c0.intenseMin * 1.05 + 0.5) continue; }
          seen.add(a.t); alt.push(a);
        }
        if (alt.length) cur.alt = alt;
      });
    }
    // part de la sortie longue (cahier du coach, lot 2) : L ≤ part × (reste de la semaine + L) ; le volume en trop est perdu
    // cette semaine, mais la semaine suivante part du volume prévu (sinon le plan s'effondrait de semaine en semaine)
    let coupe = 0, Lavant = 0;
    if (longS.f === 'l' && ph < 3) {
      // d'abord, les footings de la semaine s'allongent (dans leur temps disponible, jamais au-delà de la sortie longue) pour que
      // la sortie longue garde sa part sans couper la semaine : avant, la coupe faisait baisser le volume de semaine en semaine,
      // sous le volume actuel du coureur (revue des 200 plans, déc. 2026 ; règle de terrain)
      const autres0 = () => out.reduce((a: any, s: any, i: number) => a + (s.f === 'race' || i === dayIdx(longDay) ? 0 : s.km), 0) + dbl.reduce((a, [, x]) => a + x.km, 0);
      let manqueP = Math.ceil(longS.km * (1 - shareMax) / shareMax - autres0());
      if (manqueP > 0) for (const d of easyDays) {
        if (manqueP <= 0) break; const i = dayIdx(d), s0 = out[i]; if (s0.f !== 'e' || !s0.spec || s0.spec.seq.length !== 1) continue;
        const rec = /récupération/.test(s0.t), cap = Math.min(Math.floor(durOf(d) / KT.paceMid(rec ? 'REC' : 'E')), Math.floor(Math.max(longS.km * (n <= 3 ? 1 : 0.8), (light ? 0 : kmNow / Math.max(n, 1) * 1.1))), rec ? Math.floor(70 * 60 / KT.paceMid('REC')) : 999);
        const k = Math.min(cap, s0.km + manqueP); if (k > s0.km) { manqueP -= k - s0.km; out[i] = S.footing(k, { rec, title: s0.t }); }
      }
      const autresKm = out.reduce((a: any, s: any, i: number) => a + (s.f === 'race' || i === dayIdx(longDay) ? 0 : s.km), 0) + dbl.reduce((a, [, x]) => a + x.km, 0);
      // les autres sorties sont déjà au bout du temps disponible : la sortie longue peut alors monter jusqu'à la moitié de la
      // semaine pour garder le volume actuel du coureur (plans à 3 ou 4 sorties courtes : Higdon, Hansons débutant ; avant, la
      // part de la semaine bridait la sortie longue et le plan restait sous ce volume ; revue des 200 plans, déc. 2026)
      // revue coach des 1000 plans (25 déc. 2026) : la longue montait seulement pour garder le volume actuel, jamais pour
      // préparer la distance, alors que le week-end avait le temps (10 km à 3 h le dimanche : longue de 9 km). Quand les autres
      // jours sont au bout du temps, la longue peut aller jusqu'à 55 % de la semaine avec 3 sorties ou moins, 50 % à 4
      // (Higdon : 16 km de longue pour ≈ 30 km/sem au semi débutant ; règle de terrain au-delà)
      const LmaxT = manqueP > 0 && !light ? Math.min(longS.km, Math.floor(shareT * autresKm / (1 - shareT))) : 0;
      const Lmax = Math.max(Math.min(longS.km, 6), Math.floor(shareMax * autresKm / (1 - shareMax)), LmaxT);
      if (LmaxT > Math.floor(shareMax * autresKm / (1 - shareMax))) partTemps.add(w); // revue des 1000 plans : sans la marge de 1,5 km, lisser() recoupait la longue juste au-dessus de sa part
      // et la semaine ne monte pas de plus de 10 % (ou 2 km) au-dessus de ce qui a vraiment été placé la semaine d'avant
      // (une séance de qualité plus longue une semaine laisse plus de place à la sortie longue : sans ça, la semaine oscillait)
      const totS = autresKm + longS.km, limS = prevReal && !light ? Math.floor(Math.max(prevReal * 1.1, prevReal + 2, Math.min(V, kmNow))) : Infinity;
      const Lmax2 = Math.min(Lmax, Math.max(Math.min(longS.km, 6), longS.km - Math.max(0, totS - limS)));
      if (longS.km > Lmax2 && Lmax2 < Lmax) { Lavant = longS.km; coupe = longS.km - Lmax2; L = Lmax2; longS = S.longue(L, longAm && longAm.n * longAm.km + (longAm.n - 1) + 5 <= L ? longAm : null); if (longTitre && longS.spec.seq.some((g: any) => g.k === 'rep')) longS.t = longTitre; out[dayIdx(longDay)] = longS; }
      else if (longS.km > Lmax) {
        Lavant = longS.km; coupe = longS.km - Lmax; if (coupe >= 2 && !light) partNote = true;
        L = Lmax; if (longAm && longAm.n * longAm.km + (longAm.n - 1) + 5 > L) { longAm = null; longTitre = ''; }
        longS = S.longue(L, longAm); if (longTitre) longS.t = longTitre; out[dayIdx(longDay)] = longS;
      }
    }
    // renfo : 2 séances les jours de qualité (1 en affûtage, 0 la semaine de course ; 1 avec 6 sorties et plus ou 6 h
    // d'autres sports : interférence de la force avec l'endurance, Wilson 2012 ; cahier du coach, lots 3 et 4)
    const hardDays = out.map((s: any, i: any) => ['q', 'v'].includes(s.f) ? i : -1).filter((i: any) => i >= 0);
    (ph === 3 ? hardDays.slice(0, w === weeks ? 0 : 1) : hardDays.slice(0, n >= 6 || multi6 ? 1 : 2)).forEach((i: any) => { out[i].renfo = true; });
    if (!hardDays.length && ph < 3 && !stop) { const e = out.findIndex((s: any) => s.f === 'e'); if (e > -1) out[e].renfo = true; }
    const volW = Math.round(out.reduce((a: any, s: any) => a + (s.f === 'race' ? 0 : s.km), 0) + dbl.reduce((a: number, [, s]: any) => a + s.km, 0));
    if (TR) adapterSemaineV2(out, { t: TR, ph, light, w, prog: ph === 2 ? clamp((w - baseW - devW) / Math.max(1, specW), 0, 1) : 0 });
    weeksOut.push({ w, ph, light, vol: volW, days: out, doubles: dbl, ...(partTemps.has(w) ? { partTemps: true } : {}) });
    if (ph < 3 && !light) { prevActual = volW + coupe; prevReal = volW; }
    longs.push(Math.max(Lavant, ...out.filter((s: any) => s.f !== 'race').map((s: any) => s.km)));
  }
  if (OFF.size || PEU.size) poserAbsences();
  /* —— jours sans course : rien ces jours-là ; la sortie longue puis la qualité passent sur un autre jour choisi par la
     personne (libre, ou à la place d'un footing), sans deux séances dures de suite et dans le temps de ce jour ; sinon elles
     sont perdues, jamais rattrapées. Puis la reprise : des footings, plus courts. —— */
  function poserAbsences() {
    const jour = (g: number) => { const wk = weeksOut[Math.floor(g / 7)]; return g >= 0 && wk ? wk.days[g % 7] : null; };
    const dure = (s: any) => !!s && (['q', 'v', 'race', 'l'].includes(s.f));
    const vide = () => ({ ...S.repos(), t: 'Jour sans course', off: true });
    weeksOut.forEach((wk: any, wi: number) => {
      const g0 = wi * 7, lib = DAYS.map((d, i) => days.includes(d) && !OFF.has(g0 + i) && wk.days[i].f !== 'race'), nOff = DAYS.filter((_, i) => OFF.has(g0 + i)).length;
      if (nOff) {
        wk.off = nOff;
        const perdues = DAYS.map((_, i) => i).filter((i) => OFF.has(g0 + i) && !['r', 'race'].includes(wk.days[i].f)).map((i) => ({ s: wk.days[i], i }));
        DAYS.forEach((_, i) => { if (OFF.has(g0 + i) && wk.days[i].f !== 'race') wk.days[i] = vide(); });
        wk.doubles = (wk.doubles || []).filter(([i]: any) => !OFF.has(g0 + i));
        const rang = (s: any) => s.f === 'l' ? 0 : ['q', 'v'].includes(s.f) ? 1 : 2;
        perdues.sort((a, b) => rang(a.s) - rang(b.s)).forEach(({ s, i }) => {
          if (rang(s) < 2 && wk.ph >= 3) return; // affûtage : rien à replacer
          const ok = DAYS.map((_, j) => j).filter((j) => lib[j] && (wk.days[j].f === 'r' || (rang(s) < 2 && wk.days[j].f === 'e')) && !(wk.doubles || []).some(([k]: any) => k === j)
            && (rang(s) === 2 || (![-1, 1].some((k) => dure(jour(g0 + j + k))) && s.sec <= durOf(DAYS[j]) * 1.02 + 30)) && !(rang(s) === 2 && s.sec > durOf(DAYS[j]) + 30)
            && (!(s.spec && s.spec.piste) || pisteDays.includes(DAYS[j])))
            .sort((x, y) => (wk.days[x].f === 'r' ? 0 : 1) - (wk.days[y].f === 'r' ? 0 : 1) || Math.abs(x - i) - Math.abs(y - i));
          if (ok.length) { wk.days[ok[0]] = s; s.deplacee = DAYS[i]; } // jour d'origine, pour l'expliquer
        });
      }
      // « je peux courir un peu » : 3 sorties au plus ces jours-là, la longue d'abord, puis des footings de 20 à 40 min ;
      // aucune séance dure (rien n'est déplacé ni rattrapé) ; les autres jours de la période deviennent des repos
      const peuI = DAYS.map((_, i) => i).filter((i) => PEU.has(g0 + i) && !['r', 'race'].includes(wk.days[i].f));
      if (peuI.length) {
        wk.peu = peuI.length; const pE = KT.paceMid('E');
        const garde = peuI.slice().sort((x, y) => (wk.days[x].f === 'l' ? 0 : 1) - (wk.days[y].f === 'l' ? 0 : 1) || x - y).slice(0, 3);
        peuI.forEach((i) => {
          const s = wk.days[i];
          if (!garde.includes(i)) { wk.days[i] = { ...S.repos(), t: 'Repos pendant ton séjour', peu: true }; return; }
          const x = s.f === 'l' ? S.longue(Math.max(3, Math.min(Math.round(s.km * 0.6), Math.floor(90 * 60 / P.E[0]))), null, { title: 'Sortie longue raccourcie' })
            : S.footing(Math.max(Math.ceil(20 * 60 / pE), Math.min(Math.round(s.km), Math.floor(40 * 60 / pE))), { title: 'Footing court' });
          x.peu = true; wk.days[i] = x;
        });
        wk.doubles = (wk.doubles || []).filter(([i]: any) => !PEU.has(g0 + i));
      }
    });
    // première séance après 3 jours sans courir ou plus : un footing
    const premieres = new Set<number>(blocsOff.filter((b) => b.n >= 3).map((b) => { for (let g = b.b + 1; g <= b.b + 10; g++) { const s = jour(g); if (s && s.f !== 'r') return g; } return -1; }));
    weeksOut.forEach((wk: any, wi: number) => {
      const g0 = wi * 7, fs = DAYS.map((_, i) => REPR.get(g0 + i));
      DAYS.forEach((d, i) => {
        const s = wk.days[i], f = fs[i];
        if (s.f === 'r' || s.f === 'race' || (s.spec && s.spec.seq.some((g: any) => g.k === 'walk')) || /sans marcher/.test(s.t || '')) return;
        if (f == null && !(premieres.has(g0 + i) && s.f !== 'e')) return;
        const x = s.f === 'l' ? S.longue(Math.max(3, Math.round(s.km * (f ?? 0.7)))) : S.footing(Math.max(3, Math.min(Math.round(s.km * (f ?? 0.7)), Math.floor(durOf(d) / KT.paceMid('E')))), { title: 'Footing de reprise' });
        wk.days[i] = x; wk.reprise = true;
      });
      if (wk.reprise) wk.doubles = (wk.doubles || []).filter(([i]: any) => fs[i] == null);
      if (absW.has(wk.w)) wk.absence = true;
      wk.vol = Math.round(wk.days.reduce((a: number, s: any) => a + (s.f === 'race' ? 0 : s.km), 0) + (wk.doubles || []).reduce((a: number, [, s]: any) => a + s.km, 0));
      if (absTot.has(wk.w)) wk.vide = true;
    });
  }
  /* —— courses à leur vraie date : la course principale (jour de la semaine choisi) et les autres courses (goal.others) ——
     Avant : pas de séance dure les 2 jours précédents (3 pour une course principale), footing court la veille.
     Après : un jour facile par 3 km de course, sans intensité ni sortie longue (Daniels, Daniels' Running Formula).
     Une course posée un jour de repos prend la place du plus petit footing de la semaine (nombre de séances inchangé). */
  const at = (g: number) => { const wk = weeksOut[Math.floor(g / 7)]; return g >= 0 && wk ? { wk, i: g % 7 } : null; };
  // footing de remplacement : jamais plus long que le temps disponible ce jour-là
  /* un jour de piste reste sur la piste (choix du coureur) : le footing qui remplace la séance avant une course y garde des
     lignes droites ; la récupération d'après course reste un footing libre */
  const easyAt = (s: any, f: number, o: any, i: number) => { const t = easyAt0(s, f, piste && !o.rec && pisteDays.includes(DAYS[i]) ? { strides: 4, title: 'Footing et lignes droites sur la piste' } : o, i); if (piste && !o.rec && pisteDays.includes(DAYS[i])) t.spec.piste = true; return t; };
  const easyAt0 = (s: any, f: number, o: any, i: number) => S.footing(Math.max(Math.min(3, Math.floor(durOf(DAYS[i]) / KT.paceMid('E'))), Math.min(Math.round(Math.min(s.km || 6, 10) * f), Math.floor(durOf(DAYS[i]) / KT.paceMid(o.rec ? 'REC' : 'E')))), o);
  const touches = new Set<number>(); // semaines modifiées par une course : comptées comme allégées par les contrôles
  // course principale : le plan s'arrête le jour de la course (plus rien après, cahier du coach, P0.2 ; avant : un footing de
  // récupération le lendemain d'un marathon couru le samedi). Autre course de 21 km et plus, ou prioritaire : repos le
  // lendemain, puis la règle de Daniels. Pas de footing du matin (biquotidien) autour d'une course.
  // une semaine qui perd un footing du matin autour d'une course est marquée (recup) : le contrôle du total de séances l'excepte
  const sansDouble = (c: any) => { if (c.wk.doubles && c.wk.doubles.some(([i]: any) => i === c.i)) { c.wk.doubles = c.wk.doubles.filter(([i]: any) => i !== c.i); c.wk.recup = true; } };
  const placeRace = (g0: number, race: any, A: boolean, principale = false) => {
    const c0 = at(g0); if (!c0) return false;
    for (let k = -3; k <= Math.ceil((race.km || 5) / 3); k++) { const c = at(g0 + k); if (c) touches.add(c.wk.w); }
    const was = c0.wk.days[c0.i]; c0.wk.days[c0.i] = race; sansDouble(c0);
    const km = race.km || 5;
    for (let k = 1; k <= (A ? 3 : 2); k++) { const c = at(g0 - k); if (!c) break; const s = c.wk.days[c.i]; if (k === 1) sansDouble(c); if (s.f === 'race' || s.f === 'r') continue;
      if (['q', 'v', 'l'].includes(s.f) || k === 1) c.wk.days[c.i] = easyAt(s, k === 1 ? 0.5 : 0.7, k === 1 ? { strides: 4, title: 'Footing court et lignes droites' } : { title: 'Footing facile' }, c.i); }
    if (principale) { for (let g = g0 + 1; at(g); g++) { const c = at(g) as any; c.wk.days[c.i] = S.repos(); sansDouble(c); } }
    else for (let k = 1; k <= Math.ceil(km / 3); k++) { const c = at(g0 + k); if (!c) break; const s = c.wk.days[c.i]; if (s.f === 'race') break; if (k === 1) sansDouble(c); if (s.f === 'r') continue;
      if (k === 1 && (km >= 21 || A)) { c.wk.days[c.i] = S.repos(); c.wk.recup = true; continue; }
      if (['q', 'v', 'l'].includes(s.f) || k === 1) c.wk.days[c.i] = easyAt(s, s.f === 'l' ? (km >= 21 ? 0.5 : 0.7) : 0.7, { rec: true, title: 'Footing de récupération' }, c.i); }
    if (was.f === 'r') { const runs = c0.wk.days.map((s: any, i: number) => ({ s, i })).filter(({ s, i }: any) => i !== c0.i && s.f === 'e'); if (c0.wk.days.filter((s: any) => s.f !== 'r').length > n && runs.length) { const m = runs.sort((a: any, b: any) => a.s.km - b.s.km)[0]; c0.wk.days[m.i] = S.repos(); } }
    return true;
  };
  const revol = () => weeksOut.forEach((wk: any) => { wk.vol = Math.round(wk.days.reduce((a: number, s: any) => a + (s.f === 'race' && !s.charge ? 0 : s.km), 0) + (wk.doubles || []).reduce((a: number, [, s]: any) => a + s.km, 0)); });
  if (course && !input.noRace && Number.isInteger(G.raceDay) && G.raceDay >= 0 && G.raceDay <= 6 && G.raceDay !== dayIdx(longDay) && weeksOut.length) {
    const last = weeksOut[weeksOut.length - 1], li = dayIdx(longDay), main = last.days[li];
    if (main && main.f === 'race') { last.days[li] = S.repos(); placeRace((weeksOut.length - 1) * 7 + G.raceDay, main, true, true); }
  } else if (course && !input.noRace && weeksOut.length) {
    // course le jour de la sortie longue (le samedi, par exemple) : le plan s'arrête aussi le jour de la course, plus de footing
    // le dimanche (revue des 200 plans, déc. 2026 ; même règle que ci-dessus, cahier du coach P0.2)
    const last = weeksOut[weeksOut.length - 1], li = last.days.findIndex((s: any) => s.f === 'race');
    if (li >= 0) for (let i = li + 1; i < 7; i++) { last.days[i] = S.repos(); if (last.doubles) last.doubles = last.doubles.filter(([j]: any) => j !== i); }
  }
  const autres = (Array.isArray(G.others) && !stop ? G.others : []).filter((o: any) => o && o.m > 0 && o.w >= 1 && o.d >= 0 && o.d <= 6 && o.w <= weeksOut.length && !(course && !input.noRace && o.w === weeksOut.length))
    .sort((a: any, b: any) => (a.w * 7 + a.d) - (b.w * 7 + b.d));
  const posees: any[] = [], enCharge: any[] = [];
  const volSem = (wk: any) => wk.days.reduce((a: number, s: any) => a + (s.f === 'race' && !s.charge ? 0 : s.km || 0), 0) + (wk.doubles || []).reduce((a: number, [, s]: any) => a + s.km, 0);
  /* course « en charge » (demande de judo, 8 déc. 2026 ; ex. un semi dans une préparation marathon) : courue comme une séance,
     sans affûtage ni semaine légère. Elle compte dans le volume de la semaine, qui ne baisse pas : échauffement et retour au
     calme autour de la course, puis les footings de la semaine, rallongés d'un tiers au plus. Elle prend la place de la séance
     dure de la semaine (la plus proche à 2 jours, et la sortie longue dès 15 km de course) ; la veille, un footing avec lignes
     droites ; le lendemain, un footing de récupération. Pas de repos imposé : règle de terrain des préparations marathon. */
  const placeCharge = (g0: number, race: any) => {
    const c0 = at(g0); if (!c0 || c0.wk.ph >= 3) return false;
    const wk = c0.wk, km = race.km || 5;
    const avant = new Map<any, number>(); for (let k = -2; k <= 2; k++) { const c = at(g0 + k); if (c && !avant.has(c.wk)) avant.set(c.wk, volSem(c.wk)); }
    const vol0 = avant.get(wk) as number;
    race.charge = true; race.t = `${race.t} · en charge`;
    const was = wk.days[c0.i]; wk.days[c0.i] = race; sansDouble(c0);
    for (const k of [-2, -1, 1, 2]) {
      const c = at(g0 + k); if (!c) continue; const s = c.wk.days[c.i]; if (s.f === 'race' || s.f === 'r') continue;
      if (k === -1 && ['q', 'v', 'l'].includes(s.f)) c.wk.days[c.i] = easyAt(s, 0.8, { strides: 4, title: 'Footing et lignes droites' }, c.i);
      else if (k === 1) { c.wk.days[c.i] = easyAt(s, s.f === 'e' ? 1 : 0.7, { rec: true, title: 'Footing de récupération' }, c.i); sansDouble(c); }
      else if (['q', 'v'].includes(s.f) || (s.f === 'l' && km >= 15)) c.wk.days[c.i] = easyAt(s, 0.9, { title: 'Footing facile' }, c.i);
    }
    if (km >= 15) wk.days.forEach((s: any, i: number) => { if (s.f === 'l') wk.days[i] = easyAt(s, 0.7, { title: 'Footing facile' }, i); });
    // posée un jour de repos : le plus petit footing de la semaine devient le repos (nombre de séances inchangé)
    if (was.f === 'r') { const L1 = at(g0 + 1); const e = wk.days.map((s: any, i: number) => ({ s, i })).filter(({ s, i }: any) => s.f === 'e' && !(L1 && L1.wk === wk && L1.i === i)).sort((a: any, b: any) => a.s.km - b.s.km)[0]; if (e) { wk.days[e.i] = S.repos(); sansDouble({ wk, i: e.i }); } }
    const manque = vol0 - volSem(wk);
    if (manque >= 1) {
      const ext = Math.min(Math.round(manque), Math.max(5, Math.round(km * 0.4)), 10), wu = Math.max(1, Math.round(ext * 0.6)), cd = Math.max(1, ext - wu);
      race.spec.seq = [{ k: 'run', km: wu, p: 'E' }, ...race.spec.seq, { k: 'run', km: cd, p: 'E' }]; race.km = Math.round((race.km + wu + cd) * 10) / 10;
      race.dist = km;
    }
    // footings de chaque semaine touchée (la course et les jours autour), sans le footing de récupération du lendemain
    const lendemain = at(g0 + 1);
    avant.forEach((v0, W) => {
      let m = v0 - volSem(W);
      const F = W.days.map((s: any, i: number) => ({ s, i })).filter(({ s, i }: any) => s.f === 'e' && !(lendemain && lendemain.wk === W && lendemain.i === i) && s.spec && s.spec.seq.length === 1);
      for (const { s, i } of F) {
        if (m < 1) break;
        const max = Math.min(Math.round(s.km / 3), Math.floor(durOf(DAYS[i]) * 1.1 / (s.sec / s.km || KT.paceMid('E'))) - s.km), plus = Math.min(Math.round(m), Math.max(0, max));
        if (plus >= 1) { s.km += plus; s.spec.seq[0].km = s.km; s.sec = KT.specSec(s.spec); m -= plus; }
      }
      // reste : la sortie longue de la semaine (+10 % au plus, Frandsen 2025 ; course courte seulement)
      const li = W.days.findIndex((x: any) => x.f === 'l');
      if (m >= 1 && li >= 0 && km < 15) { const s0 = W.days[li], plus = Math.min(Math.round(m), Math.floor(s0.km * 0.1)); const g = s0.spec && s0.spec.seq[0]; if (plus >= 1 && g && g.km) { g.km += plus; s0.km = KT.specKm(s0.spec); s0.sec = KT.specSec(s0.spec); s0.t = s0.t.replace(/^Sortie longue \d+ km/, 'Sortie longue'); } }
      W.vol = Math.round(volSem(W));
    });
    return true;
  };
  autres.forEach((o: any) => {
    if (o.prio === 'C') { const race = S.race(o.m, o.name || lbl(o.m), o.target || predict(vd, o.m, kmNow)); race.inter = true; race.prio = 'C'; if (placeCharge((o.w - 1) * 7 + o.d, race)) enCharge.push(o); return; }
    const race = S.race(o.m, o.name || lbl(o.m), o.target || predict(vd, o.m, kmNow)); race.prio = o.prio === 'A' ? 'A' : 'B'; race.inter = true;
    if (placeRace((o.w - 1) * 7 + o.d, race, race.prio === 'A')) { posees.push(o); const wk = weeksOut[o.w - 1]; wk.race = true; wk.light = true; const nx = weeksOut[o.w]; if (nx && o.m >= 21000) nx.light = true; }
  });
  if (posees.length) weeksOut.forEach((wk: any) => { if (touches.has(wk.w) && wk.ph < 3) wk.light = true; });
  if (enCharge.length) notes.push({ k: 'charge', t: `${enCharge.length > 1 ? enCharge.length + ' courses en charge' : 'Une course en charge'} : courue${enCharge.length > 1 ? 's' : ''} comme une séance, sans affûtage ni semaine légère. ${enCharge.length > 1 ? 'Chacune compte dans le volume de sa semaine' : 'Elle compte dans le volume de la semaine'}, qui ne baisse pas.` });
  if (posees.length) notes.push({ k: 'courses', t: `${posees.length} autre${posees.length > 1 ? 's' : ''} course${posees.length > 1 ? 's' : ''} dans ton plan : séances raccourcies les jours d’avant, récupération facile après (un jour par 3 km de course).` });
  // la sortie longue garde sa part de la semaine (cahier du coach, lot 2 ; avant : 69 à 78 % de la semaine avec 2 ou 3
  // sorties) : L ≤ part × (reste de la semaine + L). Revu une fois le plan posé (courses comprises) : le volume en trop est
  // perdu, et le plan le dit. Pas dans la boucle des semaines : la semaine suivante partirait du volume réduit, et le plan
  // s'effondrait de semaine en semaine.
  const raccourcir = (wk: any, li: number, Lmax: number) => {
    const s0 = wk.days[li], rep = s0.spec.seq.some((g: any) => g.k === 'rep'), first = s0.spec.seq[0], reste = s0.km - first.km;
    if (rep && Lmax - reste >= 3) { first.km = Math.round(Lmax - reste); s0.km = KT.specKm(s0.spec); s0.sec = KT.specSec(s0.spec); }
    else wk.days[li] = S.longue(Lmax);
  };
  weeksOut.forEach((wk: any) => lisser(wk));
  function lisser(wk: any) {
    if (wk.ph >= 3 || wk.partTemps || wk.days.some((x: any) => x.f === 'race')) return;
    const li = wk.days.findIndex((x: any) => x.f === 'l'); if (li < 0) return;
    const sh = partLongueMax(goalM, n, Pf.age), s0 = wk.days[li];
    const autresKm = wk.days.reduce((a: number, x: any, i: number) => a + (i === li ? 0 : x.km), 0) + (wk.doubles || []).reduce((a: number, [, x]: any) => a + x.km, 0);
    // semaine à trous : la sortie longue garde 70 % de sa longueur, même si elle pèse plus dans le peu qui reste
    const Lmax = Math.max(Math.min(s0.km, 6), Math.floor(sh * autresKm / (1 - sh)), wk.off ? Math.round((wk.longueRef = wk.longueRef || s0.km) * 0.7) : 0);
    if (s0.km <= Lmax) return;
    if (s0.km - Lmax >= 2 && wk.ph < 3 && !wk.light) partNote = true;
    raccourcir(wk, li, Lmax);
  }
  // la plus longue sortie ne dépasse pas +10 % de celles des 4 semaines d'avant (Frandsen 2025), et le volume pas plus de
  // +10 % (ou +2 km) au-dessus de la dernière semaine pleine (règle de terrain) : revus une fois le plan posé (courses, part de
  // la sortie longue). Chaque passe ne fait que raccourcir ; trois tours suffisent à ce que l'une ne défasse pas l'autre.
  const capLongues = () => {
    const lg: number[] = [longs[0]];
    weeksOut.forEach((wk: any) => {
      const ref = Math.max(...lg.slice(-4)), cap = Math.max(ref * 1.1, goalM >= 21000 ? ref + 2 : Math.min(ref + 1, 10)); // même règle que dans la semaine (capL1, +2 km semi et marathon : revue des 1000 plans)
      wk.days.forEach((s: any, i: number) => { if (s.f === 'l' && cap && s.km > cap + 0.5) { const t = s.t; wk.days[i] = S.longue(Math.floor(cap)); if (/allure/.test(t)) wk.days[i].t = 'Sortie longue'; else if (!TR) wk.days[i].t = t; if (TR) adapterSemaineV2(wk.days, { t: TR, ph: wk.ph, light: wk.light, prog: wk.ph === 2 ? clamp((wk.w - baseW - devW) / Math.max(1, specW), 0, 1) : 0 }); } });
      if (!wk.vide) lg.push(Math.max(0, ...wk.days.filter((s: any) => s.f !== 'race' && !(OFF.size && s.spec && s.spec.test)).map((s: any) => s.km)));
    });
  };
  const capHausse = () => {
    revol(); let pf = 0;
    weeksOut.forEach((wk: any) => {
      if (wk.ph >= 3 || wk.light || wk.race || wk.days.some((x: any) => x.f === 'race')) return;
      const lim = pf ? Math.floor(Math.max(pf * (1 + Math.max(0.1, ramp)), pf + 2)) : Infinity;
      let over = wk.vol - lim;
      if (over > 0) {
        const li = wk.days.findIndex((x: any) => x.f === 'l');
        if (li >= 0) { const s0 = wk.days[li], dL = Math.min(s0.km - 3, Math.ceil(over * partLongueMax(goalM, n, Pf.age))); if (dL > 0) { raccourcir(wk, li, s0.km - dL); over -= dL; } }
        const es = wk.days.map((x: any, i: number) => ({ x, i })).filter(({ x }: any) => x.f === 'e').sort((a: any, b: any) => b.x.km - a.x.km);
        // footing raccourci sur place (lignes droites, piste et titre gardés)
        for (const { x } of es) { if (over <= 0) break; const g = x.spec && x.spec.seq.find((y: any) => y.k === 'run' || y.k === 'wu'); if (!g) continue; const k = Math.max(Math.min(kmMinE(), x.km), Math.round(x.km - over)); const d = Math.min(x.km - k, g.km - 1); if (d > 0) { g.km -= d; x.km = KT.specKm(x.spec); x.sec = KT.specSec(x.spec); over -= d; } }
        revol();
      }
      pf = wk.off ? (pf ? Math.max(pf, wk.vol) : 0) : wk.vol; // une sortie en moins pour un jour sans course ne rabaisse pas la référence
    });
  };
  /* —— charge (cahier du coach, lot 3) : contrôle de la progression sur plusieurs axes, semaines légères qui allègent —— */
  const CH = (wk: any) => chargeSemaine(wk.days, P, wk.doubles || [], AU);
  const marche = (wk: any) => wk.days.some((s: any) => (s.spec && s.spec.seq.some((g: any) => g.k === 'walk')) || /sans marcher/.test(s.t || ''));
  const pleine = (wk: any) => wk.ph < 3 && !wk.light && !wk.race && !wk.days.some((x: any) => x.f === 'race') && !marche(wk);
  // une répétition de moins, seulement si le titre la nomme sans ambiguïté (un seul groupe de répétitions)
  // 3 répétitions au moins : en dessous, la séance n'a plus de sens (règle de terrain)
  const REP_MIN = 3;
  const retirerRep = (s: any) => {
    const gs = s.spec ? s.spec.seq.filter((x: any) => x.k === 'rep') : []; if (gs.length !== 1 || gs[0].n <= REP_MIN) return false;
    const g = gs[0], m = new RegExp(`(^|\\D)${g.n} ×`); if (!m.test(s.t)) return false;
    const sec0 = KT.specSec(s.spec); g.n--; s.t = s.t.replace(m, `$1${g.n} ×`); s.km = KT.specKm(s.spec);
    // le temps libéré revient en footing à l'échauffement et au retour au calme (même durée, presque le même volume)
    const wu = s.spec.seq.find((x: any) => x.k === 'wu'), cd = s.spec.seq.find((x: any) => x.k === 'cd'), d = (sec0 - KT.specSec(s.spec)) / (KT.paceMid('E') * 1.05);
    if (wu && cd && d > 0) { wu.km = Math.round((wu.km + d / 2) * 10) / 10; cd.km = Math.round((cd.km + d / 2) * 10) / 10; s.km = KT.specKm(s.spec); }
    s.sec = KT.specSec(s.spec); return true;
  };
  // bloc à allure de course dans la sortie longue (semi, seuil) : 1 km de moins, rendu au footing du début (même volume) ;
  // l'allure spécifique s'installe ainsi en quelques semaines au lieu d'arriver d'un coup (cahier du coach, lot 3)
  const retirerKmLongue = (s: any) => {
    const gs = s.spec ? s.spec.seq.filter((x: any) => x.k === 'rep') : [], r0 = s.spec && s.spec.seq[0];
    if (gs.length !== 1 || !gs[0].d || !['T', 'K10'].includes(gs[0].p) || !r0 || r0.k !== 'run') return false;
    // dernier kilomètre à allure de course : la sortie longue redevient une sortie longue simple, au même volume
    if (gs[0].d < 2000) { const km = s.km; s.spec.seq = [{ k: 'run', km, p: 'E' }]; s.spec.zone = 'Z2'; s.spec.hr = KT.HR.E; s.t = 'Sortie longue'; s.km = KT.specKm(s.spec); s.sec = KT.specSec(s.spec); return true; }
    const g = gs[0], a = fr(g.d / 1000), b = fr(g.d / 1000 - 1), m = new RegExp(`(^|\\D)${a.replace(',', '\\,')} km`);
    if (!m.test(s.t)) return false;
    g.d -= 1000; r0.km += g.n; s.t = s.t.replace(m, `$1${b} km`); s.km = KT.specKm(s.spec); s.sec = KT.specSec(s.spec); return true;
  };
  // 1 km de moins sur le plus long footing ou la sortie longue (footing ≥ 3 km, sortie longue ≥ le plus long footing + 1)
  const raccourcirUn = (wk: any, footingsDabord = false) => {
    const cands: any[] = [];
    wk.days.forEach((x: any) => { const g = x.spec && x.spec.seq[0]; if (g && g.k === 'run' && x.f === 'e' && g.km > 3.2 && x.km > 3.2) cands.push({ x, g }); });
    (wk.doubles || []).forEach(([, x]: any) => { const g = x.spec && x.spec.seq[0]; if (g && g.k === 'run' && g.km > 3.2) cands.push({ x, g }); });
    const maxE = Math.max(0, ...cands.map((c: any) => c.x.km));
    // semaine légère : footings d'abord, mais la sortie longue garde sa part de la semaine (lot 2)
    const lo = wk.days.find((x: any) => x.f === 'l'), tot = wk.days.reduce((a: number, x: any) => a + (x.f === 'race' ? 0 : x.km), 0) + (wk.doubles || []).reduce((a: number, [, x]: any) => a + x.km, 0);
    const partOk = !lo || lo.km / Math.max(1, tot - 1) <= partLongueMax(goalM, n, Pf.age);
    if (!(footingsDabord && cands.length && partOk)) wk.days.forEach((x: any) => { const g = x.spec && x.spec.seq[0]; if (x.f === 'l' && g && g.k === 'run' && g.km >= 5 && x.km - 1 >= maxE + 1) cands.push({ x, g }); });
    if (!cands.length) return false;
    const { x, g } = cands.sort((a: any, b: any) => b.x.km - a.x.km)[0]; g.km = Math.round((g.km - Math.min(1, g.km - 3)) * 10) / 10; x.km = KT.specKm(x.spec); x.sec = KT.specSec(x.spec); return true;
  };
  // progression (lot 3, 3.1) : chaque semaine pleine est comparée à la plus chargée des 3 semaines pleines d'avant (ce qui
  // empêche aussi le rebond après une semaine légère). Temps intense : +20 % ou +6 min ; séances dures : +1 ; charge mécanique
  // à pied : +10 % (+1) (règles de terrain ; Bertelsen 2017 pour la séparation cardio / tendons)
  const capProgression = () => {
    const hist: any[] = [];
    weeksOut.forEach((wk: any) => {
      if (!pleine(wk)) return;
      let ch = CH(wk); const ref = hist.slice(-3);
      if (ref.length) {
        const rI = Math.max(...ref.map((c: any) => c.intenseMin)), rD = Math.max(...ref.map((c: any) => c.dures)), rM = Math.max(...ref.map((c: any) => c.course.meca));
        wk.chargeRefs = { intense: rI, dures: rD, meca: Math.round(rM * 10) / 10 }; // les 3 semaines d'avant, telles que prévues
        // +20 % ou +6 min, ou 3 % du temps de course de la semaine pour les gros volumes (sinon 6 min ne bougent rien à 8 h par semaine)
        const minW = wk.days.reduce((a: number, x: any) => a + (x.sec || 0), 0) / 60;
        // sans facteur de risque (9 déc. 2026) : pas de plafond de progression du temps intense propre à Tempo, seules
        // comptent les limites de Daniels par séance (I ≤ 8 %, T ≤ 10 %, R ≤ 5 % de la semaine), déjà appliquées
        const limI = fragile ? Math.max(rI * 1.2, rI + Math.max(rI ? 6 : 10, minW * 0.03)) : Infinity; // 1re séance intense : 10 min (3 × 3 min de seuil), revue des 1000 plans
        // deux séances de qualité qui ne tiennent pas dans la limite même à 3 répétitions chacune : la seconde de la semaine
        // devient un fartlek court (sans minutes intenses) et la première garde une vraie dose. Avant : les deux fondaient
        // ensemble jusqu'à « VMA 2 × 800 m » et « Seuil 2 × 3 min » la même semaine.
        const qv = wk.days.filter((x: any) => ['q', 'v'].includes(x.f) && !(x.spec && x.spec.test));
        if (qv.length >= 2 && ch.intenseMin > limI) {
          const minI = (x: any) => { const c = chargeSeance(x, P).intenseMin, g = x.spec ? x.spec.seq.filter((y: any) => y.k === 'rep') : []; return g.length === 1 && g[0].n > REP_MIN ? c * REP_MIN / g[0].n : c; };
          const autresI = ch.intenseMin - qv.reduce((a: number, x: any) => a + chargeSeance(x, P).intenseMin, 0);
          if (qv.reduce((a: number, x: any) => a + minI(x), 0) + Math.max(0, autresI) > limI) {
            const x = qv[qv.length - 1], i = wk.days.indexOf(x), c = S.court('fart', durOf(DAYS[i]), { km: x.km });
            c.k = 'fart'; c.renfo = x.renfo; if (x.alt) c.alt = x.alt; wk.days[i] = c; ch = CH(wk);
          }
        }
        for (let k = 0; k < 20 && ch.intenseMin > limI; k++) {
          const qs = wk.days.filter((x: any) => ['q', 'v', 'l'].includes(x.f) && !(x.spec && x.spec.test) && chargeSeance(x, P).intenseMin > 0).sort((a: any, b: any) => chargeSeance(b, P).intenseMin - chargeSeance(a, P).intenseMin);
          if (!qs.some((x: any) => x.f === 'l' ? retirerKmLongue(x) : retirerRep(x))) {
            // séance sans répétition à retirer (tempo continu, pyramide…) : sa forme courte, au même volume
            const x = qs.find((y: any) => y.f !== 'l' && !(y.spec && y.spec.court)); if (!x) break;
            const i = wk.days.indexOf(x), c = S.court(x.k || (x.f === 'v' ? 'I' : 'T'), durOf(DAYS[i]), { km: x.km, piste: !!(x.spec && x.spec.piste) }); c.k = x.k; c.renfo = x.renfo; if (x.alt) c.alt = x.alt; wk.days[i] = c;
          }
          ch = CH(wk);
        }
        // « Changer de séance » : chaque autre forme proposée respecte la même limite (une répétition de moins, sinon retirée)
        wk.days.forEach((x: any, i: number) => {
          if (!x.alt && !(x.k && ['q', 'v'].includes(x.f))) return; const keep: any[] = [], lim = Math.max(limI, ch.intenseMin);
          const essai = (a: any) => { wk.days[i] = a; let c = CH(wk); for (let r = 0; r < 8 && c.intenseMin > lim; r++) { if (!retirerRep(a)) break; c = CH(wk); } wk.days[i] = x; if (c.intenseMin <= lim && c.dures <= Math.max(rD + 1, ch.dures) && c.course.meca <= Math.max(rM * 1.15 + 2, ch.course.meca) && a.t !== x.t && !keep.some((y: any) => y.t === a.t)) keep.push(a); };
          (x.alt || []).forEach(essai);
          // une autre famille de séance reste proposée, au besoin dans sa forme courte (sur route une semaine avec piste :
          // seuil ou fartlek, la VMA reste pour la piste)
          const pisteX = !!(x.spec && x.spec.piste), routeP = !pisteX && wk.days.some((y: any) => y.spec && y.spec.piste);
          const autresK = [...new Set([...(x.alt || []).map((a: any) => a.k), ...(pisteX ? ['T', 'I', 'R'] : routeP ? ['T', 'fart'] : ['T', 'I', 'fart'])])].filter((k: any) => k && k !== x.k)
            // séance modérée la veille de la sortie longue : l'autre famille reste modérée (côtes ou fartlek)
            .filter((k: any) => !(['hill', 'fart'].includes(x.k) && i < 6 && wk.days[i + 1] && wk.days[i + 1].f === 'l') || ['hill', 'fart'].includes(k));
          for (const k of autresK) { if (keep.some((y: any) => y.k && y.k !== x.k)) break; const c = S.court(k, durOf(DAYS[i]), { km: x.km, piste: pisteX }); c.k = k; essai(c); }
          if (keep.length) x.alt = keep; else delete x.alt;
        });
        if (ch.dures > rD + 1) { const i = wk.days.map((x: any) => ['q', 'v'].includes(x.f)).lastIndexOf(true); if (i > -1) { wk.days[i] = S.footing(Math.max(3, Math.round(wk.days[i].km * 0.8)), { strides: 6, title: 'Footing et lignes droites' }); ch = CH(wk); } }
        for (let k = 0; k < 15 && ch.course.meca > rM * (1 + Math.max(0.12, ramp + 0.05)) + 1; k++) { if (!raccourcirUn(wk)) break; ch = CH(wk); }
      }
      if (!wk.off) hist.push(ch);
    });
    revol();
  };
  for (let k = 0; k < 3; k++) { capProgression(); weeksOut.forEach((wk: any) => lisser(wk)); capLongues(); capHausse(); }
  // semaines légères (lot 3, P1.5) : la charge interne baisse vraiment, d'au moins 15 % (10 % pour l'allègement de
  // l'intensité) ; la semaine du test d'un cycle ne dépasse pas la semaine d'avant. Avant : les durées minimales des
  // séances absorbaient le −20 % (16 allégées sur 109 baissaient de moins de 8 %).
  const allegerVraiment = () => {
    let refCh: any = null;
    weeksOut.forEach((wk: any) => {
      if (pleine(wk)) { if (!wk.off || !refCh) refCh = CH(wk); return; }
      const t = LTYPE.get(wk.w);
      if (!refCh || !t || t === 'course' || wk.ph >= 3 || wk.race || wk.days.some((x: any) => x.f === 'race') || marche(wk)) return;
      // semaine du test d'un cycle : le test est un effort voulu, le reste de la semaine s'allège comme une semaine en volume
      const f = t === 'intensite' ? 0.89 : 0.84;
      const CHs = (w0: any) => CH({ ...w0, days: w0.days.map((x: any) => x.spec && x.spec.test ? S.repos() : x) });
      // séances déjà au plus court : la séance de qualité courte laisse place à un footing avec lignes droites, puis on reprend
      for (let k = 0; k < 40 && CHs(wk).course.interne > refCh.course.interne * f; k++) {
        if (raccourcirUn(wk, true)) continue;
        const i = cyc ? -1 : wk.days.findIndex((x: any) => ['q', 'v'].includes(x.f)); if (i < 0) break;
        wk.days[i] = S.footing(Math.max(3, Math.round(wk.days[i].km)), { strides: 6, title: 'Footing et lignes droites' });
      }
      // « Changer de séance » dans une semaine légère : seulement des formes qui la gardent allégée
      wk.days.forEach((x: any, i: number) => {
        if (!x.alt) return;
        const keep = x.alt.filter((a: any) => { wk.days[i] = a; const ok = CHs(wk).course.interne <= Math.max(refCh.course.interne * f, CHs({ ...wk, days: wk.days.map((y: any, j: number) => j === i ? x : y) }).course.interne); wk.days[i] = x; return ok; });
        if (keep.length) x.alt = keep; else delete x.alt;
      });
      wk.allegee = t; wk.chargeRef = Math.round(refCh.course.interne); // charge de la semaine pleine d'avant, telle que prévue
    });
  };
  allegerVraiment();
  // un footing ne dépasse jamais la sortie longue de sa semaine (revue des 200 plans, déc. 2026 : les passes ci-dessus
  // raccourcissent la sortie longue sans toucher aux footings ; règle de terrain) ; même règle pour le footing du matin
  const footingSousLongue = () => weeksOut.forEach((wk: any) => {
    if (wk.ph >= 3 || wk.days.some((x: any) => x.f === 'race')) return;
    const li = wk.days.findIndex((x: any) => x.f === 'l'); if (li < 0) return; const Lk = wk.days[li].km; if (Lk < 6) return; // très petits volumes : 1 km d'écart n'a pas de sens
    wk.days.forEach((x: any, i: number) => { if (x.f === 'e' && x.km > Lk && x.spec && x.spec.seq.length && x.spec.seq[0].k === 'run' && x.spec.seq.filter((g: any) => g.k === 'run').length === 1) {
      const g = x.spec.seq[0]; g.km = Math.max(1, Math.round((g.km - (x.km - Lk)) * 10) / 10); wk.days[i] = { ...x, km: KT.specKm(x.spec), sec: KT.specSec(x.spec) }; } });
    (wk.doubles || []).forEach((d: any) => { if (d[1].km > Lk) d[1] = S.footing(Math.max(3, Math.floor(Lk)), { rec: true, title: d[1].t }); });
  });
  footingSousLongue();
  capLongues(); capHausse(); allegerVraiment(); for (let k = 0; k < 2; k++) { footingSousLongue(); capLongues(); } footingSousLongue(); // les deux passes ne font que raccourcir : la semaine pleine d'avant a pu baisser
  // footing minimum (bug du 14 déc. 2026) : après toutes les passes qui raccourcissent, un footing de semaine garde au moins
  // kmMinE, sans dépasser la sortie longue de la semaine ; les 2 jours avant une course gardent leur footing court
  /* durées déclarées = contrainte stricte (audit du 18 déc. 2026) : une séance plus longue que le temps du jour est raccourcie
     sur ses parties faciles (footing, échauffement, retour au calme). Avant, un footing de récupération dimensionné à l'allure
     facile puis couru plus lentement dépassait de 5 à 10 %, et la sortie longue d'un vendredi passait de 60 à 100 min. */
  const tenirDuree = () => weeksOut.forEach((wk: any) => wk.days.forEach((x: any, i: number) => {
    if (!x || !x.spec || x.f === 'r' || x.f === 'race') return;
    const lim = x.f === 'l' ? (durWe ? Math.max(durMax, durWe) : Infinity) : i < 5 ? durMax : durOf(DAYS[i]); // un footing posé le jour de la longue (semaine de course) garde la durée de semaine
    for (let k = 0; k < 4 && x.sec > lim + 30; k++) {
      const segs = x.spec.seq.filter((y: any) => ['run', 'wu', 'cd'].includes(y.k) && y.km > 1).sort((a: any, b: any) => b.km - a.km);
      if (!segs.length) break;
      const g = segs[0], moins = Math.min(g.km - 1, Math.ceil((x.sec - lim) / KT.paceMid(g.p || 'E') * 10) / 10);
      if (moins <= 0) break;
      g.km = Math.round((g.km - moins) * 10) / 10; x.km = KT.specKm(x.spec); x.sec = KT.specSec(x.spec);
    }
  }));
  let fondu = false;
  if (!beginner && !reprise && !stop) weeksOut.forEach((wk: any, wi: number) => {
    const Lk = Math.max(0, ...wk.days.filter((x: any) => x.f === 'l').map((x: any) => x.km));
    wk.days.forEach((x: any, i: number) => {
      if (x.f !== 'e' || !x.spec) return;
      const g = wi * 7 + i, avantCourse = [1, 2].some((k) => { const c = weeksOut[Math.floor((g + k) / 7)]; return c && c.days[(g + k) % 7] && c.days[(g + k) % 7].f === 'race'; });
      const cible = Math.min(kmMinE(DAYS[i]), Lk || 99); if (avantCourse || (x.km >= cible && (vd < 40 || x.sec >= 1500))) return;
      // semaine légère : une sortie de moins plutôt que des footings émiettés (la baisse de charge reste réelle)
      const volS = wk.days.reduce((a: number, y: any) => a + (y.f === 'race' ? 0 : y.km || 0), 0);
      if (wk.light && !(wk.doubles || []).some(([j]: any) => j === i) && wk.days.filter((y: any) => y.f !== 'r').length > 2 && Lk <= (volS - x.km) * partLongueMax(goalM, n, Pf.age)) { wk.days[i] = S.repos(); wk.moinsUne = true; return; }
      if (wk.light) return; // semaine légère sans sortie à retirer : ses footings courts sont la baisse de charge voulue
      const seg = x.spec.seq.find((y: any) => y.k === 'run' || y.k === 'wu'); if (!seg) return;
      // le volume au pic choisi par le coureur reste une contrainte : le footing ne monte que dans la marge qui reste
      // ni la hausse par semaine (+10 % sur la semaine pleine d'avant, garde-fou « hausse »)
      const pf = weeksOut.slice(0, wi).reverse().find((y: any) => y.ph < 3 && !y.light && !y.days.some((z: any) => z.f === 'race'));
      const volT = volS + (wk.doubles || []).reduce((a: number, [, y]: any) => a + y.km, 0);
      const margeH = pf && wk.ph < 3 && !wk.light ? Math.max(0, Math.floor(pf.vol * (1 + Math.max(0.1, ramp))) - volT) : Infinity;
      const marge = Math.min(margeH, aVoulu && voulu < 9000 ? Math.max(0, voulu + 1 - volS) : Infinity), plus = Math.min(cible - x.km, marge);
      // footing de moins de 25 min chez un coureur entraîné (VDOT 40 et plus) : fondu dans un autre footing de la semaine
      // plutôt que couru seul (revue coach des 1000 plans, 25 déc. 2026 : 45 plans avec des footings de 3 km à 18-20 min ;
      // règle de terrain : sous 25 min, l'échauffement prend l'essentiel de la sortie). La sortie part, son volume reste.
      const kmF = x.km + Math.max(0, plus);
      if (vd >= 40 && kmF * KT.paceMid('E') < 1500 && !(wk.doubles || []).some(([j]: any) => j === i) && wk.days.filter((y: any) => y.f !== 'r').length > 2 && Lk <= (volS - x.km) * (wk.partTemps ? Math.max(partLongueMax(goalM, n, Pf.age), n <= 3 ? 0.55 : n === 4 ? 0.5 : 0) : partLongueMax(goalM, n, Pf.age)) + 1) {
        // l'hôte ne dépasse jamais la sortie longue de la semaine (garde-fou « longue » : plus longue sortie récente)
        const hote = wk.days.map((y: any, j: number) => [y, j]).filter(([y, j]: any) => j !== i && y.f === 'e' && y.spec && (y.sec + x.sec) <= durOf(DAYS[j]) && y.km + x.km <= Lk).sort((a: any, b: any) => b[0].km - a[0].km)[0]
          || (wi > 0 && Lk + x.km <= Math.max(0, ...weeksOut.slice(0, wi).flatMap((y: any) => y.days.filter((z: any) => z.f === 'l').map((z: any) => z.km))) + 1 && Lk + x.km <= Math.min(10, volS * (wk.partTemps ? Math.max(partLongueMax(goalM, n, Pf.age), n <= 3 ? 0.55 : n === 4 ? 0.5 : 0) : partLongueMax(goalM, n, Pf.age)) + 1) ? wk.days.map((y: any, j: number) => [y, j]).filter(([y, j]: any) => y.f === 'l' && y.spec && !y.spec.seq.some((g: any) => g.k === 'rep') && y.sec + x.sec <= durOf(DAYS[j])).at(0) : undefined); // très petit volume : la sortie longue le prend
        const hs = hote && hote[0].spec.seq.find((y: any) => y.k === 'run' || y.k === 'wu');
        if (hs) { hs.km = Math.round((hs.km + x.km) * 10) / 10; hote[0].km = KT.specKm(hote[0].spec); hote[0].sec = KT.specSec(hote[0].spec); }
        if (hs || wk.light) { wk.days[i] = S.repos(); wk.moinsUne = true; fondu = true; return; }
      }
      if (plus <= 0) return;
      seg.km += plus; x.km = KT.specKm(x.spec); x.sec = KT.specSec(x.spec);
    });
  });
  if (fondu) notes.push({ k: 'fondu', t: 'Certaines semaines ont une sortie de moins : à ce volume, un footing de moins de 25 minutes apporte peu, son kilométrage passe dans un autre footing.' });
  tenirDuree(); capLongues(); footingSousLongue(); // une séance raccourcie peut abaisser la référence de la sortie longue
  revol();
  /* semaine légère = baisse réelle (audit du 18 déc. 2026, cas 12) : au moins 12 % de volume sous la dernière semaine pleine,
     prise sur les footings (la sortie longue et la séance gardent leur rôle). Avant, des semaines légères « intensité » ne baissaient
     la charge que de 5 à 9 % une fois les footings remis à leur minimum. */
  const volW = (wk: any) => wk.days.reduce((a: number, x: any) => a + (x.f === 'race' ? 0 : x.km || 0), 0) + (wk.doubles || []).reduce((a: number, [, x]: any) => a + x.km, 0);
  const reduire = (x: any, moins: number) => { const g = x.spec && x.spec.seq.find((y: any) => y.k === 'run' || y.k === 'wu'); if (!g || moins <= 0) return 0; const m = Math.min(moins, g.km - 2); if (m <= 0) return 0; g.km = Math.round((g.km - m) * 10) / 10; x.km = KT.specKm(x.spec); x.sec = KT.specSec(x.spec); return m; };
  weeksOut.forEach((wk: any, wi: number) => {
    if (!wk.light || wk.ph >= 3 || wk.days.some((x: any) => x.f === 'race') || beginner) return;
    const prev = weeksOut.slice(0, wi).reverse().find((x: any) => !x.light && !x.off && !x.days.some((y: any) => y.f === 'race'));
    if (!prev) return;
    const cible = Math.floor(prev.vol * 0.88);
    // la baisse ne doit pas faire passer la semaine au-delà de 80/20 (même calcul que check()) : sinon on la laisse comme elle était
    const part = () => { const tot = wk.days.reduce((a: number, x: any) => a + (x.f === 'race' ? 0 : x.sec || 0), 0); const h = wk.days.reduce((a: number, x: any) => a + (x.spec && x.f !== 'race' ? x.spec.seq.filter((g: any) => g.k === 'rep' && g.p !== 'fart' && g.p !== 'M').reduce((b: number, g: any) => b + g.n * (g.t || g.d / 1000 * KT.paceMid(g.p)), 0) : 0), 0); return tot ? h / tot : 0; };
    const avant = JSON.stringify(wk.days), partAvant = part();
    // la sortie longue d'une semaine légère ne dépasse pas celle de la semaine pleine d'avant (avant : 17 plans sur 200 la faisaient monter)
    { const Lp = Math.max(0, ...prev.days.filter((y: any) => y.f === 'l').map((y: any) => y.km)), L1 = wk.days.find((y: any) => y.f === 'l');
      // sans casser la progression des 4 semaines suivantes (garde-fou « longue » : +10 % sur la plus longue des 4 semaines d'avant)
      const lo = (x: any) => Math.max(0, ...x.days.filter((y: any) => y.f !== 'race' && !(y.spec && y.spec.test)).map((y: any) => y.km));
      const ok = (nv: number) => [1, 2, 3, 4].every((k) => { const nx = weeksOut[wi + k]; if (!nx || nx.ph >= 3) return true; const ref = Math.max(...weeksOut.slice(Math.max(0, wi + k - 4), wi + k).map((x: any) => x === wk ? Math.max(nv, ...wk.days.filter((y: any) => y !== L1 && y.f !== 'race').map((y: any) => y.km)) : lo(x))); return lo(nx) <= ref * 1.1 + 1; });
      if (L1 && Lp && L1.km > Lp) { let m = L1.km - Lp; while (m > 0 && !ok(L1.km - m)) m--; reduire(L1, m); } }
    for (let k = 0; k < 4 && volW(wk) > cible; k++) {
      const L0 = wk.days.find((x: any) => x.f === 'l');
      const Lw = L0 ? L0.km : 0;
      // footings d'abord, sans que la sortie longue dépasse sa part ; puis la sortie longue elle-même (-10 % au plus par tour)
      let trop = Math.min(volW(wk) - cible, volW(wk) - Math.ceil(Lw / partLongueMax(goalM, n, Pf.age)));
      for (const x of wk.days.filter((y: any) => y.f === 'e' && y.spec).sort((p: any, q: any) => q.km - p.km)) { if (trop <= 0) break; trop -= reduire(x, Math.min(trop, x.km - 3)); }
      if (volW(wk) > cible && L0) {
        // sans casser la progression des semaines suivantes (garde-fou « longue » : +10 % sur la plus longue des 4 semaines d'avant)
        const longOf = (x: any) => Math.max(0, ...x.days.filter((y: any) => y.f !== 'race' && !(y.spec && y.spec.test)).map((y: any) => y.km));
        const sur = (nv: number) => [1, 2, 3, 4].every((k) => { const nx = weeksOut[wi + k]; if (!nx || nx.ph >= 3) return true; const ref = Math.max(...weeksOut.slice(Math.max(0, wi + k - 4), wi + k).map((x: any, j: number) => x === wk ? Math.max(nv, ...wk.days.filter((y: any) => y !== L0 && y.f !== 'race').map((y: any) => y.km)) : longOf(x))); return longOf(nx) <= ref * 1.1 + 1; });
        let m = Math.min(volW(wk) - cible, Math.ceil(Lw * 0.1)); while (m > 0 && !sur(Lw - m)) m--;
        reduire(L0, m);
      }
    }
    if (part() > Math.max(0.24, partAvant)) wk.days = JSON.parse(avant);
  });
  // jours sans course : avec peu de séances restantes, la qualité pèserait trop (80/20) ; elle devient un footing vif
  if (OFF.size) {
    weeksOut.forEach((wk: any) => {
      if (!(wk.off || wk.reprise) || wk.days.some((x: any) => x.f === 'race')) return;
      const dur = (x: any) => x.spec ? x.spec.seq.filter((g: any) => g.k === 'rep' && g.p !== 'fart' && g.p !== 'M').reduce((b: number, g: any) => b + g.n * (g.t || g.d / 1000 * KT.paceMid(g.p)), 0) : 0;
      for (let k = 0; k < 3; k++) {
        const tot = wk.days.reduce((a: number, x: any) => a + (x.sec || 0), 0), h = wk.days.reduce((a: number, x: any) => a + dur(x), 0); if (!tot || h / tot <= 0.24) break;
        const i = wk.days.map((x: any, j: number) => [dur(x), j]).filter(([d, j]: any) => d > 0 && !(wk.days[j].spec && wk.days[j].spec.test)).sort((a: any, b: any) => b[0] - a[0])[0]; if (!i) break;
        const x = wk.days[i[1]]; wk.days[i[1]] = x.f === 'l' ? S.longue(Math.round(x.km)) : { ...S.footing(Math.max(3, Math.round(x.km)), { strides: 6, title: 'Footing et lignes droites' }), renfo: x.renfo };
      }
    });
    tenirDuree(); for (let k = 0; k < 3; k++) { capHausse(); capLongues(); }
    // un footing non plus ne dépasse pas la plus longue sortie des 4 semaines d'avant (reprise dans l'affûtage)
    const lg: number[] = [longs[0]];
    weeksOut.forEach((wk: any) => {
      const lim = Math.floor(Math.max(...lg.slice(-4)) * 1.1 + 1); wk.days.forEach((x: any) => { if (x.f === 'e' && lim > 3 && x.km > lim) reduire(x, x.km - lim); });
      if (!wk.vide) lg.push(Math.max(0, ...wk.days.filter((x: any) => x.f !== 'race').map((x: any) => x.km)));
    });
  }
  revol();
  /* volume au pic choisi atteint au km près (retour du coach, 19 déc. 2026 : « 37 km acceptés, 35 au pic ») : s'il manque 1 ou
     2 km à la semaine la plus chargée, ils vont au footing qui a de la marge de temps, sans casser la hausse par semaine */
  if (aVoulu && voulu < 9000 && !stop && !pregnant) {
    const pleines = weeksOut.filter((w: any) => w.ph < 3 && !w.light && !w.days.some((x: any) => x.f === 'race'));
    const top = pleines.reduce((a: any, w: any) => (!a || w.vol > a.vol ? w : a), null);
    const manque = top ? Math.round(voulu) - top.vol : 0;
    if (top && manque >= 1 && manque <= 2) {
      const i = weeksOut.indexOf(top), prev = weeksOut.slice(0, i).reverse().find((w: any) => w.ph < 3 && !w.light && !w.days.some((x: any) => x.f === 'race'));
      if (!prev || top.vol + manque <= prev.vol * (1 + Math.max(0.1, ramp)) + 1) {
        let reste = manque;
        top.days.forEach((x: any, d: number) => { if (reste <= 0 || x.f !== 'e' || !x.spec) return; const g = x.spec.seq.find((y: any) => y.k === 'run'); if (!g) return;
          const lim = d < 5 ? durMax : durOf(DAYS[d]), place = Math.floor((lim - x.sec) / KT.paceMid('E')); const plus = Math.min(reste, place); if (plus <= 0) return;
          g.km += plus; x.km = KT.specKm(x.spec); x.sec = KT.specSec(x.spec); reste -= plus; });
        revol();
      }
    }
  }
  // autres sports (lot 3) : les jours sans course accueillent le vélo ou la natation faciles ; conseil de placement
  if (AU.endurance && AU.heures >= 2 && !stop) weeksOut.forEach((wk: any) => wk.days.forEach((x: any) => { if (x.f === 'r' && !x.off) x.autre = true; }));
  if (AU.heures >= 3 && !stop) notes.push({ k: 'multisport', t: `Autres sports : place leurs séances dures le jour de ta séance de qualité à pied ou la veille d’un repos, jamais la veille de ta qualité ou de ta sortie longue.${multi6 ? ' Avec 6 h et plus par semaine, une seule séance dure à pied, et une semaine plus légère toutes les 3 semaines : allège aussi les autres sports cette semaine-là.' : impact3 ? ' Tes sports collectifs ou de combat apportent déjà du travail rapide : une seule séance dure à pied par semaine.' : ''}` });
  // charge de chaque semaine, pour les contrôles et l'affichage (estimations, core/charge.ts)
  weeksOut.forEach((wk: any) => { const c = CH(wk); wk.charge = { interne: c.interne, meca: c.meca, intenseMin: c.intenseMin, dures: c.dures, autres: c.autres.interne }; });
  // faisabilité : la plus longue sortie atteinte avant l'affûtage doit couvrir une part de la distance (règle de terrain)
  // marathon : 28 km (revue coach des 500 plans, déc. 2026 ; avant 26), semi 16 km (avant 14), ou ce qui tient en 3 h à la borne rapide de l’endurance (Hudson, Fitzgerald)
  const need = Math.min({ 5000: 4, 10000: 7, 21097.5: 16, 42195: 28 }[goalM] || Math.min(26, goalM / 1000 * 0.6), timeL3hOf() - 1);
  // plan court (3 semaines, tout en affûtage) : on regarde toutes les semaines (avant : « ta plus longue sortie n'atteindrait que 0 km »)
  const avantAffut = weeksOut.some((w: any) => w.ph < 3) ? weeksOut.filter((w: any) => w.ph < 3) : weeksOut;
  const reached = Math.max(0, ...avantAffut.flatMap((w: any) => w.days.filter((s: any) => s.f !== 'race').map((s: any) => s.km)));
  // volume au pic minimal pour préparer la distance (audit du 18 déc. 2026 : avant, seule la plus longue sortie comptait, et
  // pour un coureur lent la limite des 3 h la faisait baisser avec lui : un marathon à 34 km/sem et 17 km de sortie longue
  // passait pour « réalisable »). Règle de terrain, dite comme telle : les programmes publiés les plus légers montent au moins
  // vers 40 km/sem pour le marathon (Hansons débutant, Pfitzinger : bien au-delà) ; 28 pour le semi, 20 pour le 10 km, 12 pour le 5 km.
  const picMinObjectif = goalM <= 5000 ? 12 : goalM <= 10000 ? 20 : goalM <= 21100 ? 28 : goalM <= 42195 ? 40 : 45;
  const picAtteint = Math.max(0, ...avantAffut.map((w: any) => w.vol));
  // débutant : le 5 km se prépare en minutes, pas en km (cahier du coach, lot 2) : au moins 6 semaines pleines pour
  // dérouler la course-marche jusqu'à 30 min sans marcher (avant : P01 jugée infaisable sur les km)
  // trail (revue coach des 1000 plans, 25 déc. 2026) : la longue se juge aussi en durée. Un 100 km jugé réalisable avec des
  // sorties de 2 h, alors que le moteur prévoit lui-même 5 à 6 h (longueMax) : il faut au moins 75 % de cette durée (Koop 2016)
  const needT = TR ? Math.round(Math.min(longueMax(TR) * 0.75, pred > 0 ? pred / 60 * 0.8 : Infinity)) : 0; // court trail : 80 % du temps de course estimé suffit
  const reachedT = Math.round(Math.max(0, ...avantAffut.flatMap((w: any) => w.days.filter((s: any) => s.f !== 'race').map((s: any) => s.sec || 0))) / 60);
  const longueOk = reached >= need * 0.95 && (!TR || reachedT >= needT * 0.95), volumeOk = beginner || picAtteint >= picMinObjectif * 0.95;
  const feasible = !course || (beginner ? rwWeeks.length >= 6 && (goalM <= 5000 || (longueOk && picAtteint >= picMinObjectif * 0.95)) : longueOk && volumeOk);
  // les passes sur la sortie longue (part de la semaine, +10 %) la recréent : son nom de séjour lui est rendu ici
  if (PEU.size) weeksOut.forEach((wk: any, wi: number) => wk.days.forEach((s: any, i: number) => { if (s.f === 'l' && PEU.has(wi * 7 + i)) s.t = 'Sortie longue raccourcie'; }));
  if (PEU.size && !sansSeance) {
    const wP = [...absW].filter((w) => weeksOut[w - 1] && weeksOut[w - 1].peu && !weeksOut[w - 1].off);
    notes.push({ k: 'absence', t: `${PEU.size} jour${PEU.size > 1 ? 's' : ''} où tu cours un peu : 3 sorties par semaine au plus, des footings de 20 à 40 minutes et une sortie longue raccourcie (1 h 30 au plus), sans séance dure.${wP.length ? ` ${wP.length > 1 ? 'Les semaines ' + wP.slice(0, -1).join(', ') + ' et ' + wP[wP.length - 1] + ' deviennent des semaines légères' : 'La semaine ' + wP[0] + ' devient une semaine légère'} de ton plan.` : ''} Après une journée de ski, garde le footing du lendemain très facile : tes cuisses ont travaillé.` });
  }
  if (OFF.size && !sansSeance) {
    const S_ = (n0: number, m: string) => `${n0} ${m}${n0 > 1 ? 's' : ''}`, wOff = [...absW].filter((w) => weeksOut[w - 1] && weeksOut[w - 1].off), max = Math.max(...blocsOff.map((b) => b.n));
    const aff = blocsOff.some((b) => course && Math.floor(b.b / 7) + 1 > build), J = (weeks - 1) * 7;
    notes.push({ k: 'absence', t: `${S_(OFF.size, 'jour')} sans course : aucune séance ces jours-là, et rien à rattraper.${wOff.length ? ` ${wOff.length > 1 ? 'Les semaines ' + wOff.slice(0, -1).join(', ') + ' et ' + wOff[wOff.length - 1] + ' deviennent des semaines légères' : 'La semaine ' + wOff[0] + ' devient une semaine légère'} de ton plan.` : ' Tes séances importantes passent un autre jour quand c’est possible.'}${max >= 6 ? ` Au retour, tes footings sont plus courts pendant ${max >= 14 ? 'au moins 2 semaines' : 'une semaine environ'}, puis le plan reprend son cours (règle de terrain).` : max >= 3 ? ' La première séance au retour est facile.' : ''}` });
    if (max >= 28) notes.push({ k: 'absence', t: `${max} jours de suite sans courir : ton niveau aura baissé. Refais ton plan à ton retour, il partira de ton niveau du moment.` });
    if (aff && blocsOff.some((b) => b.n >= 6 && b.b >= J - 21)) notes.push({ k: 'absence', t: 'Une semaine sans course juste avant ta course : le repos est garanti, mais tes jambes perdent l’habitude. Si tu peux, cours 20 à 30 minutes deux fois pendant ces jours.' });
  }
  if (partNote && !stop) notes.push({ k: 'longue', t: `Avec ${n} sortie${n > 1 ? 's' : ''} par semaine, ta sortie longue reste sous ${Math.round(partLongueMax(goalM, n, Pf.age) * 100)} % de la semaine : ajoute une sortie pour courir plus et allonger la sortie longue.` });
  if (!beginner && !injured && !pregnant && !stop && weeksOut[0] && weeksOut[0].vol < kmNow * 0.8 && !notes.some((x: any) => x.k === 'temps' && /plafonne/.test(x.t))) {
    // restes de l'audit (20 déc. 2026) : cette note était cachée par celle du week-end supposé (même clé), et 19 plans
    // démarraient sous le volume actuel sans le dire. La sortie longue est bornée par la distance visée et la part de la semaine.
    const L1 = Math.max(0, ...weeksOut[0].days.filter((s: any) => s.f === 'l').map((s: any) => s.km));
    notes.push({ k: 'temps', t: `Avec tes disponibilités (${n} séances, ${Math.round(durMax / 60)} min au plus en semaine), Tempo ne peut placer que ${weeksOut[0].vol} km la première semaine, moins que tes ${Math.round(kmNow)} km actuels. Allonge une séance ou ajoute un jour pour garder ton volume.${L1 ? (L1 * P.E[0] < (durWe ?? 7200) * 0.85 ? ` Ton week-end a plus de temps, mais ta sortie longue (${L1} km) ne dépasse pas ${Math.round(Math.max(partLongueMax(goalM, n, Pf.age), n <= 3 ? 0.55 : n === 4 ? 0.5 : 0) * 100)} % de la semaine : plus longue, elle chargerait trop une seule journée.` : ` Ta sortie longue (${L1} km) suit ton objectif et ne dépasse pas sa part de la semaine.`) : ''}` });
  }
  if (aVoulu && !stop && !pregnant && voulu < 9000) {
    const atteint = Math.max(...weeksOut.map((w: any) => w.vol)), montee = Math.max(...VOL);
    const pourquoi = voulu > limVoulu + 0.5 ? 'c’est ce que permet le temps que tu as donné'
      : montee < voulu - 1.5 ? 'pas assez de semaines pour monter plus haut à +7 % par semaine au plus'
      : atteint < voulu - 3 ? `avec ${n} sorties par semaine, les footings restent courts (récupération après une séance dure, veille de la sortie longue) : ajoute une sortie pour monter plus haut`
      // un seul chiffre partout (retour du coach, 19 déc. 2026 : « 37 km acceptés, 35 au pic ») : tout écart d'un km ou plus est dit
      : atteint < voulu - 0.5 ? 'la hausse par semaine, les semaines légères et ta sortie longue ne laissent pas monter plus haut d’ici la course' : '';
    // « Mon volume » au-delà des conseils : on le fait, et on le dit
    if (libre && (durMax > durChoisie || ramp > ramp0)) notes.push({ k: 'volume', t: `Tu as choisi ${Math.round(voulu)} km par semaine au pic, au-delà de ce que Tempo conseille${durMax > durChoisie ? ` : séances de semaine jusqu’à ${Math.round(durMax / 60)} min au lieu de ${Math.round(durChoisie / 60)}` : ''}${ramp > ramp0 + 0.005 ? `${durMax > durChoisie ? ',' : ' :'} hausse jusqu’à ${Math.round(ramp * 100)} % par semaine au lieu de ${Math.round(ramp0 * 100)} %` : ''}.${atteint < voulu - 3 ? ` Le plan monte jusqu’à ${Math.round(atteint)} km (sortie longue bornée par ta distance, semaines légères).` : ''} Le risque de blessure augmente : écoute la fatigue et baisse le volume si une douleur apparaît.${durMax > durChoisie + 1800 ? ' Des footings du matin (biquotidien) raccourciraient tes séances.' : ''}` });
    else if (atteint > voulu + 0.5) notes.push({ k: 'volume', t: `Tu as choisi ${Math.round(voulu)} km par semaine au pic ; le plan monte à ${Math.round(atteint)} km : il garde ton volume actuel et des footings d’au moins 20 à 35 min.` });
    else notes.push({ k: 'volume', t: pourquoi ? `Tu vises ${Math.round(voulu)} km par semaine au pic ; le plan monte jusqu’à ${Math.round(atteint)} km : ${pourquoi}.` : `Volume au pic : ${Math.round(atteint)} km par semaine, ${G.peakSrc === 'tempo' ? 'la proposition de Tempo que tu as choisie' : 'le volume que tu as choisi'}.` });
  }
  // volume que demanderait l'objectif, comparé à ce que le plan atteint vraiment (hausse de 7 % par semaine au plus, longueurs
  // de séance raisonnables pour le nombre de sorties, créneaux)
  if (!aVoulu && vdGoal > vd && !stop && !pregnant && !beginner) {
    const atteint = Math.max(0, ...weeksOut.filter((w: any) => w.ph < 3).map((w: any) => w.vol));
    if (peakBut > timeCap * 1.02 && timeCap < atteint * 1.05 + 1) notes.push({ k: 'volume', t: `Ton objectif demanderait environ ${Math.round(peakBut)} km par semaine au pic. Tes créneaux le plafonnent vers ${Math.round(timeCap)} km : ajoute du temps ou une séance pour t’en approcher.` });
    else if (atteint < peakBut * 0.93) notes.push({ k: 'volume', t: `Ton objectif demanderait environ ${Math.round(peakBut)} km par semaine au pic. Le plan monte à ${atteint} km : la hausse est limitée à ${Math.round(ramp * 100)} % par semaine, et avec ${n} sortie${n > 1 ? 's' : ''} chaque séance garde une longueur raisonnable. ${n >= 7 ? 'Un footing du matin (biquotidien) t’en rapprocherait' : 'Ajoute une sortie pour t’en approcher'}.` });
  }
  // allures : celles du niveau actuel, toutes les semaines (décision de Julien, audit du 18 déc. 2026, qui remplace le
  // glissement vers le chrono visé du 5 déc.). Daniels : on s'entraîne au niveau qu'on a, et on relève les allures après une
  // course ou un test (Daniels' Running Formula, ch. 5) ; ici, après une course, un test ou les séances (vdotseances.ts).
  const vdotSemaine = (_w: number): number => vd;
  // allures du test : même progression, à partir des allures mesurées (écart au niveau de Daniels gardé)
  const Pd = pacesOf(vd);
  weeksOut.forEach((wk: any) => { const vw = vdotSemaine(wk.w); const Q = pacesOf(vw); wk.vdot = Math.round(vw * 10) / 10; wk.paces = avecDerivees({ ...P, M: Q.M * (P.M / Pd.M), T: Q.T * (P.T / Pd.T), I: Q.I * (P.I / Pd.I), R: Q.R * (P.R / Pd.R) }, vw); });
  // santé niveau 4 (symptôme) : aucune séance tant que l'accord du médecin n'est pas indiqué
  if (sansSeance) weeksOut.forEach((wk: any) => { wk.days = wk.days.map(() => S.repos()); wk.doubles = []; wk.vol = 0; });
  return { age: Pf.age || null, feasible, course, need, reached, needT, reachedT, picMinObjectif, picAtteint, longueOk, volumeOk, volumeLibre: libre && (durMax > durChoisie || ramp > ramp0) ? { dur: Math.round(durMax / 60), hausse: Math.round(ramp * 100) } : undefined, sante: SA, autres: AU.heures ? AU : undefined, cycle: cyc || undefined,
    // hausse : +10 %/sem et pas de plafond Tempo sur le temps intense sans facteur de risque ; +5 % et plafond sinon
    hausse: Math.round(ramp0 * 100), intenseLibre: !fragile || undefined,
    // renfo individualisé (cahier du coach, lot 4) : sauts à partir de quelle semaine (null = jamais dans ce plan), spécialité,
    // niveau 2 (charges lourdes, drop jumps) dès la 1re semaine si « Musculation » est cochée, sinon après 8 semaines de renfo
    renfo: { sautsDes: beginner || injured || pregnant || stop || SA.niveau >= 2 ? null : reprise ? 5 : 1, spec: TR ? 'trail' : goalM >= 21000 ? 'route' : 'piste', niveau2Des: (Pf.sports || []).includes('muscu') ? 1 : 9 }, noRace: courseVoulue && stop ? true : undefined, seances: nS, seancesVoulues: n0, doubles, reprise, trail: TR, nomCourse, vdotVitesse: Math.round(vdS * 10) / 10, profile: Pf, src, warn, notes, vdot: vd, vdotBut: Math.round(vdGoal * 10) / 10, paces: P, hr, pred, target, goalM, weeks: weeksOut, phases: PH, peak: Math.round(peak), timeCap: Math.round(timeCap), kmNow, n, qDays, longDay, beginner, stop, kit: KT };
}

// si l'objectif est hors de portée dans le temps donné, le plan prépare la distance la plus longue atteignable
// et le dit clairement ; la personne peut garder son objectif en sachant le risque, ou décaler la date.
/* Contrôle du plan, gardé dans le plan (audit du 18 déc. 2026) : avant, check() n'était appelé que par les tests, et un
   garde-fou déclenché n'était ni gardé ni affiché. Chaque entrée dit la règle, la semaine et la valeur observée avec sa limite. */
export function buildPlan(input: any): any {
  const plan = buildPlan0(input);
  try { plan.gardeFous = check(plan, input); } catch { plan.gardeFous = []; }
  try { plan.alertes = alertes(plan, input); } catch { plan.alertes = []; }
  return plan;
}

const dureeTxt = (mn: number) => { const h = Math.floor(mn / 60), m = Math.round(mn % 60); return h ? `${h} h${m ? ' ' + String(m).padStart(2, '0') : ''}` : `${m} min`; };
function buildPlan0(input: any): any {
  /* Objectif hors de portée (audit du 18 déc. 2026, décision de Julien) : la course choisie reste le jour J — avant, le plan
     était reconstruit sur une distance plus courte, course comprise (« le 26/12 il me dit un 5 km alors que c'est un 10 km »).
     Le plan prépare au mieux la vraie course et dit son statut : réalisable, réalisable sous conditions (séances plus longues,
     une sortie de plus, un volume au pic plus haut : le remède est vérifié en relançant le moteur), ou non réalisable dans tes
     contraintes. Changer de distance reste le choix du coureur, dans son objectif. */
  const first = core(input); first.statut = first.stop ? 'attente' : first.feasible ? 'realisable' : 'non';
  if (first.feasible || !first.course || first.noRace || first.stop) return first;
  const G = input.goal || {};
  const voulu = Number(G.peak), aVoulu = Number.isFinite(voulu) && voulu > 0 && voulu < 9000 && !first.beginner;
  const F = aVoulu ? evaluerFaisabilite(input) : null;
  const essai = (g: any) => core({ ...input, goal: { ...G, peak: 9999, peakSrc: 'tempo', ...g } }).feasible; // volume au pic : celui que Tempo proposera alors
  const picOk = !!(F && F.faisable && F.picMin);
  const durs = [60, 90].filter((d) => d > (+G.dur || 0));
  const dOk = !picOk ? durs.find((d) => essai({ dur: d })) : undefined;
  const nS = +G.sessions || 0, sOk = !picOk && !dOk && nS && nS < 7 && (!Array.isArray(G.days) || G.days.length > nS) ? essai({ sessions: nS + 1 }) : false;
  // durée du week-end (revue coach des 1000 plans) : la remède la plus simple quand la longue manque de temps
  const we0 = +G.durWe || 120, weOk = !picOk && !dOk && !sOk && !first.longueOk ? [120, 180, 240, 300, 360].filter((d) => d > we0).find((d) => essai({ durWe: d })) : undefined;
  const manque = [
    !first.longueOk ? (first.needT && first.reached >= first.need * 0.95 ? `ta plus longue sortie ne durerait que ${dureeTxt(first.reachedT)} (il en faut au moins ${dureeTxt(first.needT)} : prévois plus de temps le week-end)` : `ta plus longue sortie n’atteindrait que ${Math.round(first.reached)} km (il en faut au moins ${Math.round(first.need)})`) : '',
    !first.volumeOk ? `ton volume au pic n’atteindrait que ${Math.round(first.picAtteint)} km par semaine (il en faut environ ${first.picMinObjectif})` : ''
  ].filter(Boolean).join(', ');
  // revue coach des 1000 plans (25 déc. 2026) : entre « réalisable » et « non réalisable », un 3e verdict. Une longue et un
  // volume au pic à 75 % au moins des repères (21 km au lieu de 28 au marathon, 12 au lieu de 16 au semi) préparent à finir
  // la course, pas à viser un chrono (Hansons : longues limitées, plus de volume en semaine). Règle de terrain.
  const pourFinir = first.reached >= first.need * 0.75 && (!first.needT || first.reachedT >= first.needT * 0.75) && (first.volumeOk || first.picAtteint >= first.picMinObjectif * 0.75);
  first.statut = picOk || dOk || sOk || weOk ? 'conditions' : pourFinir ? 'finir' : 'non';
  first.remede = picOk ? { peak: F!.picMin } : dOk ? { dur: dOk } : sOk ? { sessions: nS + 1 } : weOk ? { durWe: weOk } : null;
  const remede = picOk ? `Pour le rendre réalisable, choisis au moins ${F!.picMin} km au pic.`
    : dOk ? `Pour le rendre réalisable, allonge tes séances de semaine à ${dOk} min.`
    : sOk ? 'Pour le rendre réalisable, ajoute une sortie par semaine.'
    : weOk ? `Pour le rendre réalisable, garde ${dureeTxt(weOk)} le week-end pour ta sortie longue.`
    : first.statut === 'finir' ? 'Pour viser un chrono, choisis une course plus lointaine ou donne plus de temps à tes séances.'
    : 'Pour le préparer vraiment, choisis une course plus lointaine ou une distance plus courte dans ton objectif.';
  // course non réalisable (revue coach des 1000 plans, 25 déc. 2026, choix de judo) : Tempo propose d'office ce qui tiendrait
  // avec les mêmes contraintes, une distance plus courte à la même date ou la même course plus tard, en relançant le moteur ;
  // le coureur peut toujours garder sa course (Plan › « Garder ma course »)
  let alt = '';
  if (first.statut === 'non') {
    const ORD = ['mara', 'semi', '10k', '5k'], NOMD: Record<string, string> = { mara: 'un marathon', semi: 'un semi-marathon', '10k': 'un 10 km', '5k': 'un 5 km' };
    const i0 = ORD.indexOf(G.dist), dist = i0 >= 0 ? ORD.slice(i0 + 1).find((d) => core({ ...input, goal: { ...G, dist: d, target: null, peak: 9999, peakSrc: 'tempo' } }).feasible) : undefined;
    const sem = [4, 8, 12, 16, 20, 26].map((k) => (+G.weeks || 0) + k).find((k) => k <= 52 && essai({ weeks: k }));
    if (dist || sem) {
      first.alternative = { ...(dist ? { dist, nom: NOMD[dist] } : {}), ...(sem ? { weeks: sem } : {}) };
      alt = `Ce qui tiendrait avec tes contraintes : ${[dist ? `${NOMD[dist]} à la même date` : '', sem ? `la même course dans ${sem} semaines` : ''].filter(Boolean).join(', ou ')}. Tu peux aussi garder ta course.`;
    }
  }
  const nom = String(first.nomCourse || ''), Nom = nom.charAt(0).toUpperCase() + nom.slice(1);
  first.notes.unshift({ k: 'faisable', t: `${Nom} dans ${G.weeks} semaines : ${first.statut === 'conditions' ? 'réalisable sous conditions' : first.statut === 'finir' ? 'réalisable pour finir, pas pour un chrono' : 'non réalisable dans tes contraintes actuelles'}. Avec tes contraintes actuelles, ${manque}. Ces seuils sont des règles de terrain. ${first.statut === 'finir' ? 'Le plan te prépare à finir la course à allure prudente : pars plus lentement que ton allure estimée. ' : ''}Le plan garde ta course et la prépare au mieux, sans garantie. ${alt || remede}` });
  return first;
}

/**
 * Faisabilité de l'objectif selon le volume au pic (cahier du coach, P0.5) : une seule règle pour la proposition de volume,
 * l'écran « Ton volume au pic » et le plan. Le plus petit pic qui garde l'objectif faisable avec les séances, les jours et les
 * durées données (`picMin`), cherché entre le volume actuel et le pic sûr (`picMax` : +7 %/sem, temps disponible). Le pic
 * n'est jamais poussé au-delà de cette limite sûre : sans pic sûr suffisant, `faisable` est faux.
 */
export function evaluerFaisabilite(input: any): { faisable: boolean; picMin: number | null; picMax: number; objectif: string; need: number; reached: number } {
  const G = input.goal || {};
  const avec = (pk: any) => core({ ...input, goal: { ...G, peak: pk } });
  const max = avec(9999), picMax = Math.max(0, ...max.weeks.map((w: any) => w.vol));
  const res = { faisable: !!max.feasible, picMin: null as number | null, picMax, objectif: lbl(max.goalM), need: Math.round(max.need), reached: max.reached };
  if (!max.feasible || max.beginner || G.type !== 'course' || max.stop) return res;
  let lo = Math.max(8, Math.floor(Math.min(max.kmNow, picMax) * 0.6)), hi = Math.max(lo, Math.ceil(picMax));
  if (avec(lo).feasible) return res; // l'objectif tient quel que soit le pic choisi
  // le pic visé n'est pas le volume réellement placé (temps, sortie longue) : au-delà du plus gros volume placé, on cherche
  // encore un peu plus haut avant de dire l'objectif hors de portée (avant : picMin = ce volume, même s'il ne suffisait pas,
  // et la proposition de Tempo déclassait l'objectif ; revue des 200 plans, déc. 2026)
  if (!avec(hi).feasible) {
    let k = hi; while (k < Math.max(hi * 1.5, hi + 10) && !avec(k).feasible) k += Math.max(1, Math.round(k * 0.05));
    if (avec(k).feasible) { res.picMin = k; return res; }
    res.picMin = hi; return res;
  }
  while (hi - lo > 1) { const m = Math.floor((lo + hi) / 2); if (avec(m).feasible) hi = m; else lo = m; }
  res.picMin = hi;
  return res;
}

/* ═════════ Contrôles (utilisés par les tests et affichés comme « garde-fous ») ═════════ */
/**
 * Volume au pic proposé par Tempo, à côté de celui que le coureur souhaite (c'est lui qui choisit, goal.peak) :
 * 12 derniers mois de séances (montre et Strava réunies), niveau du chrono visé (VDOT, sinon le niveau actuel) et distance
 * visée, et ce que le plan peut atteindre sans risque (pic illimité : temps disponible, +10 %/sem ou +5 % avec un facteur de risque, semaine légère sur quatre).
 */
export function proposeVolume(input: any): any {
  const sans = { ...input, goal: { ...(input.goal || {}), peak: undefined } };
  const base = buildPlan(sans);
  if (!base || base.beginner || !base.weeks || !base.weeks.length) return null;
  const max = buildPlan({ ...input, goal: { ...(input.goal || {}), peak: 9999 } });
  const secu = Math.max(...max.weeks.map((w: any) => w.vol));
  const v6 = [input.watch && input.watch.volAn, input.strava && input.strava.volAn].filter(Boolean).sort((a: any, b: any) => b.sem - a.sem || b.haut - a.haut)[0] || null;
  const p = volumePropose({ kmNow: base.kmNow, moyAn: v6 && v6.moy, hautAn: v6 && v6.haut, vdot: base.vdotBut || base.vdot, dist: base.goalM, secu });
  // jamais une proposition qui ferait échouer l'objectif (cahier du coach, P0.5 ; avant : 1,25 × l'historique, et le
  // marathon de P39 devenait un semi avec le volume proposé par Tempo)
  // objectif hors de portée : le plan prépare une distance plus courte (buildPlan) ; le volume proposé la garde faisable
  const KEY: Record<string, string> = { 5000: '5k', 10000: '10k', 21097.5: 'semi', 42195: 'mara' };
  const F0 = evaluerFaisabilite(sans);
  const F = !F0.faisable && base.goalAsked && KEY[base.goalM] ? evaluerFaisabilite({ ...sans, goal: { ...sans.goal, dist: KEY[base.goalM], target: null } }) : F0;
  // un pic au-dessus du plus gros volume placé peut garder l'objectif sans placer plus de km (le volume visé tire la sortie
  // longue) : accepté si le plan ainsi construit garde l'objectif et reste dans le plafond sûr (+10 %)
  const picOk = (pk: number) => { if (pk <= p.secu) return true; const b = buildPlan({ ...input, goal: { ...(input.goal || {}), peak: pk, peakSrc: 'tempo' } }); return b.feasible && !b.noRace && Math.max(...b.weeks.map((w: any) => w.vol)) <= p.secu * 1.1 + 1; };
  if (F.faisable && F.picMin && picOk(F.picMin)) { p.conseil = Math.max(p.conseil, F.picMin); p.bas = Math.min(Math.max(p.bas, F.picMin), p.conseil); p.haut = Math.max(p.haut, p.conseil); }
  // 6 h et plus d'autres sports (cahier du coach, lot 3) : proposition à pied 15 % plus basse, jamais sous le minimum qui
  // garde l'objectif ; le coureur reste libre de choisir plus
  if (base.autres && base.autres.heures >= 6) { const lo = F.faisable && F.picMin ? F.picMin : 0; p.conseil = Math.max(lo, Math.round(p.conseil * 0.85)); p.bas = Math.min(p.bas, p.conseil); p.haut = Math.max(p.conseil, Math.round(p.haut * 0.85)); }
  // la proposition = ce que le plan atteint vraiment avec elle (retour du coach, 19 déc. 2026 : 37 km proposés, 35 au pic)
  const atteintAvec = (pk: number) => { const b = buildPlan({ ...input, goal: { ...(input.goal || {}), peak: pk, peakSrc: 'tempo' } }); return b && b.weeks && b.weeks.length ? Math.max(...b.weeks.map((w: any) => w.vol)) : pk; };
  // jamais sous le minimum qui garde l'objectif faisable (P0.5) : là, l'écart restant est dit dans le plan
  const reelC = atteintAvec(p.conseil), plancher = F.faisable && F.picMin ? F.picMin : 0;
  if (reelC < p.conseil) { p.conseil = Math.max(plancher, reelC); p.bas = Math.max(Math.min(p.bas, p.conseil), Math.min(plancher, p.conseil)); }
  if (p.haut > p.conseil) { const reelH = atteintAvec(p.haut); p.haut = Math.max(p.conseil, Math.min(p.haut, reelH)); }
  return { ...p, vdotEstime: vdotEstime(base.src && base.src.vdot), picMin: F.picMin, faisable: F.faisable, objectif: F.objectif, moyAn: v6 ? v6.moy : null, hautAn: v6 ? v6.haut : null, semAn: v6 ? v6.sem : 0, kmNow: Math.round(base.kmNow), vdot: Math.round(base.vdot * 10) / 10, vdotBut: Math.round((base.vdotBut || base.vdot) * 10) / 10, cible: !!(input.goal && input.goal.target), tempo: Math.max(...base.weeks.map((w: any) => w.vol)) };
}

/**
 * Écarts entre ce que la personne a choisi à l'onboarding et ce que le plan fait (cahier du coach, lot 4, P3.2) : séances
 * par semaine, sortie longue, volume de départ, volume au pic, distance et date. Chaque écart doit être expliqué par une
 * note du plan (`note` = les sortes de note qui l'expliquent) ; `explique` dit si c'est le cas. Aucun écart silencieux.
 */
export function ecartsPlan(plan: any, input: any): { champ: string; voulu: unknown; plan: unknown; explique: boolean }[] {
  const G = input.goal || {}, W = plan.weeks || [], out: any[] = [], ks = new Set((plan.notes || []).map((x: any) => x.k));
  const add = (champ: string, voulu: unknown, pl: unknown, notes: string[]) => out.push({ champ, voulu, plan: pl, explique: notes.some((k) => ks.has(k)) });
  if (!W.length) return out;
  const sansSeance = plan.sante && plan.sante.niveau === 4;
  const voulu = +G.sessions || 0;
  if (voulu && plan.seances != null && plan.seances !== voulu && !sansSeance) add('séances', voulu, plan.seances, ['jours', 'sante', 'seances']);
  const DAYS = ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'];
  const pleine = W.find((wk: any) => wk.ph < 3 && !wk.light && !wk.race) || W[0], li = pleine.days.findIndex((x: any) => x.f === 'l');
  if (DAYS.includes(G.long) && li > -1 && DAYS[li] !== G.long && !plan.beginner) add('sortie longue', G.long, DAYS[li], ['jours', 'long']);
  const v0 = W[0].vol, kmNow = plan.kmNow || 0;
  if (kmNow >= 8 && v0 < kmNow * 0.8 && !sansSeance) add('volume de départ', Math.round(kmNow), v0, ['temps', 'sante', 'reprise', 'volume', 'longue', 'jours']);
  const pic = Math.max(...W.map((wk: any) => wk.vol)), pv = Number(G.peak);
  if (Number.isFinite(pv) && pv > 0 && !plan.beginner && Math.abs(pic - pv) > Math.max(3, pv * 0.06) && !sansSeance) add('volume au pic', pv, pic, ['volume', 'temps', 'sante', 'faisable', 'longue']);
  const KEY: Record<string, number> = { '5k': 5000, '10k': 10000, semi: 21097.5, mara: 42195 };
  if (G.type === 'course' && KEY[G.dist] && plan.goalM && Math.abs(plan.goalM - KEY[G.dist]) > 1) add('distance', G.dist, plan.goalM, ['faisable', 'sante']);
  if (G.type === 'course' && G.weeks && W.length !== G.weeks) add('semaines', G.weeks, W.length, ['long', 'court', 'sante', 'faisable']);
  if (G.type === 'course' && !plan.noRace && !W[W.length - 1].days.some((x: any) => x.f === 'race') && !sansSeance) add('course', 'oui', 'non', ['sante', 'faisable']);
  return out;
}

export function check(plan: any, input: any): { rule: string; w: number; msg: string }[] {
  const out: { rule: string; w: number; msg: string }[] = [], G = input.goal || {}, W = plan.weeks;
  const add = (rule: any, w: any, msg: any) => out.push({ rule, w, msg });
  const hard = (s: any) => ['q', 'v', 'race'].includes(s.f) || (s.f === 'l' && s.spec && s.spec.seq.some((g: any) => g.k === 'rep'));
  let prevFull: number | null = null, longs = [plan.profile.long30 || Math.round(plan.kmNow * 0.3) || 0];
  W.forEach((wk: any) => {
    const runs = wk.days.filter((s: any) => s.f !== 'r' && !s.inter); // une course choisie par la personne est imposée
    if (runs.length > plan.n) add('séances', wk.w, `${runs.length} séances pour ${plan.n} disponibles`);
    const dayN = ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'];
    wk.days.forEach((s: any, i: any) => { if (s.f !== 'r' && s.f !== 'race' && G.days && G.days.length && !G.days.includes(dayN[i])) add('jours', wk.w, `séance un jour non disponible (${dayN[i]})`); });
    // course-marche et premiers footings sans marcher (en minutes, km arrondis) : la progression se juge en durée
    const walk = wk.days.some((s: any) => (s.spec && s.spec.seq.some((g: any) => g.k === 'walk')) || /sans marcher/.test(s.t || ''));
    // débutant : séances en minutes, km arrondis au kilomètre : la hausse se juge sur la durée (en minutes, même règle)
    const mesure = plan.beginner ? Math.round(wk.days.reduce((a: number, s: any) => a + (s.f === 'race' ? 0 : s.sec || 0), 0) / 60) : wk.vol, u = plan.beginner ? 'min' : 'km';
    if (!walk && wk.ph < 3 && !wk.light && prevFull && !plan.volumeLibre && mesure > Math.max(prevFull * 1.12 + 1, prevFull + (plan.beginner ? 25 : 3))) add('hausse', wk.w, `volume ${mesure} ${u} après ${prevFull} (+${Math.round((mesure / prevFull - 1) * 100)} %)`);
    if (wk.ph < 3 && !wk.light) prevFull = wk.off ? (prevFull ? Math.max(prevFull, mesure) : null) : mesure;
    const L = Math.max(0, ...wk.days.filter((s: any) => s.f !== 'race' && !(s.spec && s.spec.test)).map((s: any) => s.km));
    const ref = Math.max(...longs.slice(-4));
    const pas = plan.goalM >= 21000 || plan.trail ? 2 : 1; // semi, marathon, trail : +2 km par semaine (Pfitzinger, revue des 500 plans)
    if (ref && L > Math.max(ref * 1.1, ref + pas) + 1) add('longue', wk.w, `plus longue sortie ${L} km > ${Math.round(Math.max(ref * 1.1, ref + pas))} km`);
    if (!wk.vide) longs.push(L); // semaine entière sans course prévue : la référence reste celle d'avant
    // cahier du coach, lot 2 : la sortie longue garde sa part de la semaine (hors semaines de course et d'affûtage)
    const Ll = Math.max(0, ...wk.days.filter((s: any) => s.f === 'l').map((s: any) => s.km));
    if (wk.ph < 3 && !wk.race && !wk.partTemps && !wk.off && !wk.days.some((s: any) => s.f === 'race') && Ll > 6 && Ll > wk.vol * partLongueMax(plan.goalM, plan.n, plan.age) + 1.5) add('part-longue', wk.w, `sortie longue ${Ll} km pour ${wk.vol} km dans la semaine (${Math.round(Ll / Math.max(1, wk.vol) * 100)} %)`);
    if (!plan.trail && L > 35.5) add('longue-35', wk.w, `sortie longue de ${L} km (35 km au plus)`);
    wk.days.forEach((s: any) => { if (s.f !== 'race' && s.sec > (plan.trail ? 6.25 : 3.25) * 3600) add('durée', wk.w, `séance de ${Math.round(s.sec / 60)} min`); });
    wk.days.forEach((s: any, i: any) => { if (i < 5 && s.f !== 'l' && s.f !== 'race' && s.f !== 'r' && G.dur && !plan.volumeLibre && s.sec > (+G.dur * 60) * 1.15 + 300) add('durée-semaine', wk.w, `${s.t} : ${Math.round(s.sec / 60)} min pour ${G.dur} min disponibles`); });
    for (let i = 0; i < 7; i++) { const a = wk.days[i], b = wk.days[(i + 1) % 7]; if (i < 6 && hard(a) && hard(b)) add('dur-dur', wk.w, `${a.t} puis ${b.t}`); }
    const tot = wk.days.reduce((a: any, s: any) => a + (s.f === 'race' ? 0 : s.sec), 0) + (wk.doubles || []).reduce((a: number, [, s]: any) => a + s.sec, 0);
    const hardSec = wk.days.reduce((a: any, s: any) => a + (s.spec && s.f !== 'race' ? s.spec.seq.filter((g: any) => g.k === 'rep' && g.p !== 'fart' && g.p !== 'M').reduce((b: any, g: any) => b + g.n * (g.t || g.d / 1000 * plan.kit.paceMid(g.p)), 0) : 0), 0);
    if (tot && !wk.days.some((s: any) => s.f === 'race' || (s.spec && s.spec.test)) && hardSec / tot > 0.25) add('80/20', wk.w, `${Math.round(hardSec / tot * 100)} % du temps en intensité`);
    if ((plan.stop || G.healthStop) && hardSec > 0) add('santé', wk.w, 'intensité malgré une réponse santé à vérifier');
    // cahier du coach : séances annoncées = séances placées (footings du matin compris), hors semaines de course
    const nDbl = (wk.doubles || []).length;
    if (plan.seances && !wk.days.some((s: any) => s.f === 'race') && !wk.recup && !wk.moinsUne && !wk.off && !wk.peu && !wk.reprise && !(plan.sante && plan.sante.niveau === 4) && runs.length + nDbl !== plan.seances) add('séances-total', wk.w, `${runs.length + nDbl} séances placées pour ${plan.seances} annoncées`);
    if (Array.isArray(G.off)) G.off.forEach((o: any) => { if (o.peu) { const s = wk.days[o.d]; if (o.w === wk.w && s && (['q', 'v'].includes(s.f) || (s.sec || 0) > 91 * 60)) add('absence', wk.w, `${s.t} un jour où tu cours peu (${dayN[o.d]})`); return; } if (o.w === wk.w && wk.days[o.d] && !['r', 'race'].includes(wk.days[o.d].f)) add('absence', wk.w, `${wk.days[o.d].t} un jour sans course (${dayN[o.d]})`); });
    wk.doubles && wk.doubles.forEach(([i]: any) => { if (wk.days[i].f === 'r') add('matin', wk.w, `footing du matin un jour de repos (${dayN[i]})`); });
    if (plan.sante && plan.sante.bloque && wk.days.some((s: any) => s.f === 'race')) add('santé', wk.w, 'course au programme malgré un avis médical attendu');
    if (plan.sante && plan.sante.niveau === 4 && (runs.length || nDbl)) add('santé', wk.w, 'séance malgré un symptôme signalé');
    if (plan.beginner && wk.w <= 4 && wk.days.some((s: any) => ['q', 'v'].includes(s.f))) add('débutant', wk.w, 'intensité dès les premières semaines');
  });
  const first = W[0]; if (first && !plan.beginner && !plan.stop && !(input.declared && input.declared.sante && (input.declared.sante.blessure === 'oui' || input.declared.sante.grossesse === 'oui')) && first.vol < plan.kmNow * 0.75 && !plan.notes.some((x: any) => x.k === 'temps')) add('baisse', 1, `1re semaine ${first.vol} km pour ${Math.round(plan.kmNow)} km courus actuellement`);
  // lendemain de course : rien après un marathon ni après la course principale, jamais de séance dure (cahier du coach, P0.2)
  const tous = W.flatMap((wk: any) => wk.days.map((s: any, i: number) => ({ s, w: wk.w, dbl: (wk.doubles || []).some(([j]: any) => j === i) })));
  tous.forEach((x: any, g: number) => {
    if (x.s.f !== 'race') return; const nx = tous[g + 1];
    if (!x.s.inter && tous.slice(g + 1).some((y: any) => y.s.f !== 'r' || y.dbl)) add('après-course', x.w, 'séance après la course principale');
    if (!nx) return;
    if ((x.s.km || 0) >= 42 && (nx.s.f !== 'r' || nx.dbl)) add('après-course', nx.w, `${nx.s.t} le lendemain d’un marathon`);
    else if (hard(nx.s)) add('après-course', nx.w, `${nx.s.t} le lendemain d’une course`);
  });
  const P = plan.paces; if (!(P.E[1] > P.E[0] && P.E[0] > P.M && P.M > P.T && P.T > P.I && P.I > P.R)) add('allures', 0, 'allures dans le désordre');
  // footings à 70–80 % de la vitesse au seuil (choix de judo, 25 déc.) : jamais plus vite que 80 % (marge d'une seconde)
  if (!(plan.src && plan.src.allures) && P.E[0] < P.T / ENDURANCE[0] - 1) add('allures', 0, `footing à ${Math.round(P.T / P.E[0] * 100)} % de la vitesse au seuil (${Math.round(ENDURANCE[0] * 100)} % au plus)`);
  // trail (cahier du coach, lot 2) : des côtes et du D+ dans la sortie longue dès le développement
  if (plan.trail && G.type === 'course' && !plan.noRace && W.some((wk: any) => wk.ph >= 1 && wk.ph <= 2)) {
    const travail = W.filter((wk: any) => wk.ph >= 1 && wk.ph <= 2);
    if (!travail.some((wk: any) => wk.days.some((s: any) => s.spec && s.spec.seq.some((g: any) => g.p === 'hill')))) add('trail-côtes', 0, 'aucune séance de côtes');
    if (!travail.some((wk: any) => wk.days.some((s: any) => s.f === 'l' && s.dplus > 0))) add('trail-D+', 0, 'aucune sortie longue avec du dénivelé');
  }
  if (plan.weeks.length > 1 && G.type === 'course' && !plan.noRace) { const last = W[W.length - 1]; if (!last.days.some((s: any) => s.f === 'race')) add('course', W.length, 'pas de jour de course'); }
  // charge (cahier du coach, lot 3) : progression sur plusieurs axes par rapport à la plus chargée des 3 semaines pleines
  // d'avant, semaines légères qui allègent, une seule séance dure à pied avec 6 h et plus d'autres sports
  if (plan.paces) {
    const CHk = (wk: any) => chargeSemaine(wk.days, plan.paces, wk.doubles || [], plan.autres);
    const walkW = (wk: any) => wk.days.some((s: any) => (s.spec && s.spec.seq.some((g: any) => g.k === 'walk')) || /sans marcher/.test(s.t || ''));
    const pleineW = (wk: any) => wk.ph < 3 && !wk.light && !wk.race && !wk.days.some((x: any) => x.f === 'race') && !walkW(wk);
    const hist: any[] = []; let ref: any = null;
    W.forEach((wk: any) => {
      const c = CHk(wk);
      if (pleineW(wk)) {
        const r = hist.slice(-3);
        if (r.length) {
          // référence : celle du plan tel que prévu (« Changer de séance » plus tôt peut baisser une semaine d'avant)
          const R0 = wk.chargeRefs || {}, rI = Math.max(R0.intense ?? 0, ...r.map((x: any) => x.intenseMin)), rD = Math.max(R0.dures ?? 0, ...r.map((x: any) => x.dures)), rM = Math.max(R0.meca ?? 0, ...r.map((x: any) => x.course.meca));
          // marge sur la règle du moteur (+20 % ou +6 min) : « Changer de séance » propose des formes de durée voisine
          const minW = wk.days.reduce((a: number, x: any) => a + (x.f === 'race' ? 0 : x.sec || 0), 0) / 60;
          if (!plan.intenseLibre && c.intenseMin > Math.max(rI * 1.3, rI + Math.max(rI ? 8 : 12, minW * 0.04))) add('charge-intense', wk.w, `${c.intenseMin} min intenses après ${rI} au plus`);
          if (c.dures > rD + 1) add('charge-dures', wk.w, `${c.dures} séances dures après ${rD} au plus`);
          if (c.course.meca > rM * 1.15 + 2 && !plan.volumeLibre) add('charge-meca', wk.w, `charge mécanique ${c.course.meca} après ${rM} au plus`);
        }
        if (!wk.off) hist.push(c); ref = c;
      } else if (wk.allegee && ref && wk.ph < 3 && !wk.race) {
        // le test d'un cycle est un effort voulu : compté à part ; séances déjà au plus court (3 km, sans qualité) : rien à alléger
        const f = wk.allegee === 'intensite' ? 0.9 : 0.85, cs = CHk({ ...wk, days: wk.days.map((x: any) => x.spec && x.spec.test ? { f: 'r', km: 0 } : x) });
        const auMin = wk.days.every((x: any) => x.f === 'r' || x.f === 'l' || (x.f === 'e' && x.km <= 3.2) || (x.spec && x.spec.test));
        // référence : la semaine pleine d'avant telle que le plan l'a prévue (« Changer de séance » peut la modifier ensuite)
        const rf = wk.chargeRef || Math.max(...hist.slice(-3).map((x: any) => x.course.interne));
        if (cs.course.interne > rf * f + 2 && !auMin) add('allégée', wk.w, `charge ${cs.course.interne} pour ${rf} au plus les 3 semaines pleines d'avant`);
      }
      if (plan.autres && plan.autres.heures >= 6 && wk.ph < 3 && c.dures > 1) add('multisport', wk.w, `${c.dures} séances dures à pied avec ${plan.autres.heures} h d'autres sports`);
    });
  }
  /* garde-fous de santé (retour du coach, 19 déc. 2026 : « garde-fous quasi silencieux sur les cas rouges ») : ce que les notes
     annoncent doit se vérifier dans les séances */
  const H = (input.declared && input.declared.sante) || {}, intense = (s: any) => ['q', 'v'].includes(s.f) || (s.spec && s.spec.seq.some((g: any) => g.k === 'rep' && g.p !== 'M' && g.p !== 'fart'));
  if (H.blessure === 'oui') W.slice(0, 3).forEach((wk: any) => wk.days.forEach((s: any) => { if (intense(s)) add('blessure', wk.w, `${s.t} pendant la reprise après blessure`); }));
  if (H.grossesse === 'oui') W.forEach((wk: any) => wk.days.forEach((s: any) => { if (intense(s)) add('grossesse', wk.w, `${s.t} malgré la grossesse`); }));
  if (plan.age && plan.age < 18) W.forEach((wk: any) => wk.days.forEach((s: any) => { if (s.f === 'l' && s.km > 25.5) add('jeune', wk.w, `sortie longue de ${s.km} km avant 18 ans`); }));
  return out;
}

/**
 * Alertes du plan (retour du coach, 19 déc. 2026) : les situations à risque, même quand le plan respecte toutes ses règles.
 * check() dit si une règle est enfreinte ; alertes() dit ce qu'il faut surveiller. rouge = avis médical ou objectif hors de
 * portée ; orange = à surveiller.
 */
export function alertes(plan: any, input: any): { niveau: 'rouge' | 'orange'; k: string; t: string }[] {
  const out: any[] = [], H = (input.declared && input.declared.sante) || {}, G = input.goal || {};
  const add = (niveau: 'rouge' | 'orange', k: string, t: string) => out.push({ niveau, k, t });
  if (plan.statut === 'attente') add('rouge', 'sante', 'Avis médical attendu avant l’intensité et la course.');
  if (H.grossesse === 'oui') add('rouge', 'grossesse', 'Grossesse : pas d’intensité, volume réduit, avis médical.');
  if (H.blessure === 'oui') add('orange', 'blessure', 'Blessure déclarée : reprise progressive, arrêt si la douleur revient.');
  if (H.chronique === 'oui' || H.traitement === 'oui') add('orange', 'chronique', 'Maladie chronique ou traitement : avis médical avant l’intensité.');
  if (plan.age && plan.age < 18) add(plan.goalM >= 42000 ? 'rouge' : 'orange', 'jeune', plan.goalM >= 42000 ? 'Moins de 18 ans et marathon : déconseillé.' : 'Moins de 18 ans : hausse lente, sortie longue limitée.');
  if (plan.statut === 'non') add('rouge', 'faisable', 'Objectif non réalisable dans les contraintes actuelles.');
  else if (plan.statut === 'conditions') add('orange', 'faisable', 'Objectif réalisable sous conditions.');
  else if (plan.statut === 'finir') add('orange', 'faisable', 'Objectif réalisable pour finir, pas pour un chrono.');
  if (plan.course && G.weeks && G.weeks < 4) add('orange', 'court', `Préparation de ${G.weeks} semaine${G.weeks > 1 ? 's' : ''} : entretien et fraîcheur, pas de progrès attendu.`);
  if (plan.vdotBut && plan.vdot && plan.vdotBut > plan.vdot * 1.15) add('orange', 'cible', `Chrono visé très au-delà du niveau actuel (+${Math.round((plan.vdotBut / plan.vdot - 1) * 100)} % de VDOT).`);
  return out;
}