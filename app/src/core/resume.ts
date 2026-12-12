// Résumé des vraies séances (montre ou archive Strava) pour l'onboarding V2.
// Remplace les données d'exemple du prototype (WATCH_DEMO, STRAVA_DEMO, prefillFromWatch, prefillFromStrava).
// Rien n'est inventé : une réponse qu'on ne peut pas déduire des séances reste vide (null).

import { fcMaxVue } from './fcmax.ts';
import { vdotOf } from './engine.ts';
import { volumeActuel, type VolActuel } from './volactuel.ts';

const DAY = 86400e3;

export interface Run { date: number; km: number; mov: number; hrMax?: number | null; elev?: number | null; best?: Record<string, number> | null }
export interface Autre { date: number; sport: string; mov: number }
export interface Perf { m: number; s: number; year: number; month: number }
export interface VolAn { moy: number; haut: number; sem: number }
/** Volume des 52 dernières semaines : moyenne par semaine, et meilleure moyenne sur 8 semaines glissantes (ce que le
 *  coureur a déjà tenu). Un bloc de 8 semaines terminé il y a plus de 6 mois compte à 90 % : la forme se perd en partie
 *  (règle de terrain de Tempo, pas une valeur publiée). Historique plus court : compté depuis la première sortie. */
export function volumeAnnee(runs: { date: number; km: number }[], now = Date.now()): VolAn | null {
  const r = runs.filter((x) => x && x.km > 0 && x.date <= now && x.date > now - 364 * DAY);
  if (!r.length) return null;
  const premier = Math.min(...r.map((x) => x.date));
  const sem = Math.max(1, Math.min(52, Math.ceil((now - premier) / (7 * DAY))));
  const wk = new Array(sem).fill(0);
  for (const x of r) { const i = Math.floor((now - x.date) / (7 * DAY)); if (i >= 0 && i < sem) wk[i] += x.km; }
  const moy = wk.reduce((a, b) => a + b, 0) / sem;
  let haut = moy;
  if (sem >= 8) for (let i = 0; i + 8 <= sem; i++) haut = Math.max(haut, wk.slice(i, i + 8).reduce((a, b) => a + b, 0) / 8 * (i >= 26 ? 0.9 : 1));
  return { moy: Math.round(moy), haut: Math.round(haut), sem };
}
export interface Resume {
  n: number;
  km4w: number | null; long30: number | null;
  /** volume actuel proposé (km/sem) : habituel, réduit après une pause (core/volactuel.ts) */
  kmv: number | null;
  /** détail du volume actuel : habituel, pause, semaines vides mises de côté */
  vol: VolActuel | null;
  perfs: Perf[]; refs: Record<string, { time: string; year: string; month?: string }>;
  hrMaxMeasured: number | null;
  /** séances des 120 derniers jours avec cardio (date, km, durée, FC moyenne) : niveau et allures faciles d'après le cardio */
  runs: { t: number; km: number; sec: number; hr: number }[];
  /** volume des 12 derniers mois (52 semaines, ou depuis la première sortie si l'historique est plus court) :
   *  moyenne par semaine, meilleure moyenne sur 8 semaines de suite, nombre de semaines comptées */
  volAn: VolAn | null;
  /** dates de toutes les sorties de course des 400 derniers jours : pauses depuis un chrono (engine.ts merge) */
  jours?: number[];
  /** autres sports des 400 derniers jours (vélo, natation, marche) : sport croisé pendant une pause (tableau de Daniels) */
  croise?: { t: number; sport: string; sec: number }[];
  cur: 'reg' | 'occ' | 'rep' | null; dur: 'lt6' | '6-24' | '2-5' | '5p' | null;
  h: '0' | '1' | '3' | '6' | '10' | null; sports: string[]; terrain: string[];
}

// distances de l'onboarding (clé → mètres)
export const REF_M: Record<string, number> = { '800': 800, '1500': 1500, '3000': 3000, '5k': 5000, '10k': 10000, semi: 21097.5, mara: 42195 };
const SPORT_V2: Record<string, string> = { bike: 'velo', swim: 'natation', hike: 'rando' };

export function hms(s: number): string {
  const t = Math.round(s), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), x = t % 60, p = (v: number) => String(v).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(x)}` : `${m}:${p(x)}`;
}

/** Séances dont les meilleurs efforts sont invraisemblables à côté de toutes les autres : vélo enregistré en course, GPS qui
 *  saute, trajet en voiture. Niveau d'une séance = meilleur VDOT de ses efforts (1 500 m et plus) et de la séance entière ;
 *  écartée quand il dépasse de plus de 25 points le 2e meilleur des autres séances de l'année (au moins 5). Large marge :
 *  sans meilleurs efforts (archive Strava), les autres séances ne donnent que l'allure moyenne des footings, jusqu’à 20 points
 *  sous le niveau de course d'un coureur entraîné. Même idée que core/analyse (r.outlier) ; règle de terrain de Tempo.
 *  Le moteur ajoute un 2e garde-fou : 8 points au-dessus du niveau du plan en cours (engine.ts, D.niveauConnu).
 *  Exemple réel (8 déc. 2026) : un coureur à 55 min au 10 km s'est vu un plan à 26:14 après l'envoi d'une seule activité. */
export function activitesAberrantes<R extends Run>(runs: R[]): Set<R> {
  const rv: [R, number][] = [];
  for (const r of runs) {
    let v = 0;
    if (r.best) for (const [k, s] of Object.entries(r.best)) { const m = +k, t = +s; if (m >= 1500 && t > 0) v = Math.max(v, vdotOf(m, t)); }
    if (r.km >= 1.5 && r.mov > 0) v = Math.max(v, vdotOf(r.km * 1000, r.mov));
    if (v > 0 && Number.isFinite(v)) rv.push([r, v]);
  }
  const out = new Set<R>();
  for (const [r, v] of rv) {
    const win = rv.filter(([x]) => x !== r && Math.abs(x.date - r.date) < 365 * DAY).map(([, w]) => w).sort((a, b) => b - a);
    if (win.length >= 5 && v > (win[1] ?? win[0]) + 25) out.add(r);
  }
  return out;
}

/** Meilleur temps par distance : segment le plus rapide d'un fichier détaillé, sinon sortie entière à 3 % de la distance. */
export function meilleursTemps(runs: Run[]): Perf[] {
  const out: Perf[] = [];
  const aberr = activitesAberrantes(runs);
  for (const m of Object.values(REF_M)) {
    let best: { s: number; date: number } | null = null;
    for (const r of runs) {
      // séance de 3 km ou plus courue en moyenne sous 2:40/km (plus vite que le record du monde du 10 km) : vélo ou erreur
      if (r.km >= 3 && r.mov > 0 && r.mov / r.km < 160) continue;
      if (aberr.has(r)) continue;
      let s = r.best && r.best[String(m)] != null ? +r.best[String(m)] : NaN;
      if (!Number.isFinite(s) && Math.abs(r.km * 1000 - m) <= 0.03 * m && r.mov > 0) s = r.mov * (m / (r.km * 1000));
      if (!Number.isFinite(s) || s <= 0) continue;
      if (m / s > 7.2) continue; // plus rapide que le record du monde : erreur de GPS
      if (!best || s < best.s) best = { s, date: r.date };
    }
    if (best) { const d = new Date(best.date); out.push({ m, s: Math.round(best.s), year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 }); }
  }
  return out;
}

export function resumer(runs: Run[], autres: Autre[] = [], now = Date.now()): Resume {
  const rs = runs.filter((r) => r && r.date <= now && r.km > 0).sort((a, b) => a.date - b.date);
  const since = (j: number) => rs.filter((r) => r.date > now - j * DAY);
  const km = (l: Run[]) => l.reduce((t, r) => t + r.km, 0);
  const r4 = since(28), r8 = since(56), r30 = since(30), r90 = since(90);
  const perfs = meilleursTemps(rs);
  const refs: Resume['refs'] = {};
  for (const [k, m] of Object.entries(REF_M)) { const p = perfs.find((x) => x.m === m); if (p) refs[k] = { time: hms(p.s), year: String(p.year), month: String(p.month || '') }; }
  // fréquence cardiaque max vue : 2e valeur la plus haute des 24 derniers mois (core/fcmax.ts ; le contrôle de vraisemblance
  // est fait par le moteur, qui connaît l'âge)
  const hrMaxMeasured = fcMaxVue(rs, now);
  const first = rs.length ? rs[0].date : null, years = first ? (now - first) / (365.25 * DAY) : 0;
  const perWeek8 = r8.length / 8;
  const cur = !rs.length ? null : !r90.length ? 'rep' : r30.length === 0 ? 'rep' : perWeek8 >= 2 ? 'reg' : 'occ';
  const dur = !first ? null : years < 0.5 ? 'lt6' : years < 2 ? '6-24' : years < 5 ? '2-5' : '5p';
  // heures d'entraînement par semaine (course + autres sports), 8 dernières semaines
  const a8 = autres.filter((a) => a.date > now - 56 * DAY && a.date <= now);
  const hw = (r8.reduce((t, r) => t + r.mov, 0) + a8.reduce((t, a) => t + a.mov, 0)) / 3600 / 8;
  const h = !rs.length && !a8.length ? null : hw < 1 ? '0' : hw < 3 ? '1' : hw < 6 ? '3' : hw < 10 ? '6' : '10';
  const a365 = autres.filter((a) => a.date > now - 365 * DAY);
  const sports = [...new Set(a365.map((a) => SPORT_V2[a.sport]).filter(Boolean))].filter((s) => a365.filter((a) => SPORT_V2[a.sport] === s).length >= 3);
  // terrain : sorties avec beaucoup de dénivelé (≥ 25 m/km) = trail ; la route sinon
  const r365 = rs.filter((r) => r.date > now - 365 * DAY);
  const trail = r365.filter((r) => (r.elev || 0) / Math.max(r.km, 1) >= 25).length;
  const terrain = !r365.length ? [] : trail >= Math.max(3, 0.15 * r365.length) ? (trail > 0.7 * r365.length ? ['trail'] : ['route', 'trail']) : ['route'];
  const vol = volumeActuel(rs, now);
  return {
    n: rs.length,
    km4w: rs.length ? Math.round(km(r4) / 4) : null,
    long30: r30.length ? Math.round(Math.max(...r30.map((r) => r.km))) : null,
    // plus une simple moyenne de 8 semaines : un mois de vacances après 100 km/sem donnait 50 km (core/volactuel.ts)
    kmv: vol ? vol.depart : null, vol,
    perfs, refs, hrMaxMeasured, cur, dur, h, sports, terrain,
    volAn: volumeAnnee(rs, now),
    jours: rs.filter((r) => r.date > now - 400 * DAY).map((r) => r.date),
    croise: autres.filter((a) => a.date > now - 400 * DAY && a.date <= now && SPORT_V2[a.sport] && a.mov > 0).map((a) => ({ t: a.date, sport: SPORT_V2[a.sport], sec: a.mov })),
    runs: rs.filter((r) => r.date > now - 120 * DAY && +(r as any).hrAvg > 0 && r.mov > 0).map((r) => ({ t: r.date, km: r.km, sec: r.mov, hr: +(r as any).hrAvg })),
  };
}
