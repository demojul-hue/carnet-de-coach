// Niveau combiné pour les écrans et le moteur (core/niveaucombine.ts) : rassemble ce que Tempo a reçu (sorties de la montre
// et de Strava, fichiers lus, chronos saisis, test d'effort, mesures de la montre) et dit ce qui manque.
import { combiner, type Niveau } from '../core/niveaucombine';
import { sourcesNiveau, type Absente, type DiagCardio } from '../core/niveausources';
import { dateRef } from '../core/references';
import { parseHMS } from '../core/temps';
import * as TestEffort from '../core/testeffort';

const DAY = 864e5;
const DIST: Record<string, number> = { '800': 800, '1500': 1500, '3000': 3000, '5k': 5000, '10k': 10000, semi: 21097.5, mara: 42195 };
const SPORTS_CROISES = ['bike', 'swim', 'hike', 'ski'];

export interface Recu { label: string; valeur: string; ok: boolean }
export interface NiveauComplet extends Niveau { absentes: Absente[]; cardio: DiagCardio; recu: Recu[]; fond: { vdot: number; bas: number; haut: number } | null }
/** VDOT de fond : niveau établi, tiré des seules mesures à fond (courses, chronos saisis, tests, vitesse critique calée),
 *  sans baisse de pause. Il bouge lentement et sert de repère ; le plan part du VDOT actuel (version 3, choix de judo, 20 déc. 2026). */
const FOND = ['course', 'saisi', 'test', 'cs'];

/** Ce que la montre a enregistré en dehors des sorties : preuve qu'elle était portée pendant une période sans sortie (une nuit
 *  mesurée : sommeil, VFC, FC de repos ; ou un autre sport), et sport croisé d'au moins 1 h par semaine (FVDOT-2 de Daniels). */
export function preuves(D: any): { preuve: (a: number, b: number) => boolean; croise: (a: number, b: number) => boolean } {
  const autres = (D && D.other) || [];
  const nuits = ((D && D.wellness) || []).filter((w: any) => w && w.date && ((w.sleepScore || 0) > 0 || (w.sleepH || 0) > 0 || w.hrv > 0 || w.restingHr > 0))
    .map((w: any) => Date.parse(w.date + 'T12:00:00Z'));
  return {
    croise: (a: number, b: number) => autres.filter((x: any) => x.date > a && x.date < b && SPORTS_CROISES.includes(x.sport)).reduce((s: number, x: any) => s + (+x.mov || 0), 0) / 3600 >= Math.max(1, (b - a) / (7 * DAY)),
    preuve: (a: number, b: number) => nuits.some((t: number) => t > a && t < b) || autres.some((x: any) => x.date > a && x.date < b) };
}

export function niveauDepuis(D: any, o: { hrMax?: number | null; hrRest?: number | null; refsO?: any; now?: number; debutant?: boolean } = {}): NiveauComplet {
  const now = o.now || Date.now(), runs = (D && D.runs) || [];
  const refs = Object.entries(o.refsO || {}).map(([k, r]: any) => {
    const s = r && parseHMS(r.time), y = r && +r.year, m = r && +r.month;
    return s && DIST[k] && y > 1990 ? { m: DIST[k], s, t: dateRef({ y, m: m >= 1 && m <= 12 ? m : undefined }) } : null;
  }).filter(Boolean) as any[];
  let test: any = null; try { const T = TestEffort.lire((k) => localStorage.getItem(k)); if (T && T.date) test = { date: T.date, vma: T.vma, paceVt2: T.paceVt2 }; } catch { test = null; }
  const MN = (D && D.montreNiveau) || {}, co = MN.coros || {}, ga = MN.garmin || {}, po = MN.polar || {};
  const vo2 = ga.vo2max > 0 ? { v: +ga.vo2max, date: ga.vo2maxDate ? Date.parse(ga.vo2maxDate + 'T12:00:00Z') : MN.lu || now, marque: 'Garmin' }
    : co.vo2max > 0 ? { v: +co.vo2max, date: co.at || MN.lu || now, marque: 'COROS' } : null;
  const seuil = co.seuilAllure > 0 ? { allure: +co.seuilAllure, fc: co.seuilFc || null, date: co.at || MN.lu || now, marque: 'COROS' } : null;
  const S = sourcesNiveau({ now, runs, hrMax: o.hrMax || null, hrRest: o.hrRest || null, refs, test, montre: { vo2max: vo2, seuil } });
  const ctx = { now, debutant: !!o.debutant, jours: runs.map((r: any) => r.date), km: runs.map((r: any) => ({ t: r.date, km: +r.km || 0 })), ...preuves(D) };
  const N = combiner(S.sources, ctx);
  const F = combiner(S.sources.filter((x) => FOND.includes(x.type)), ctx);
  const fond = F.reference != null && F.vdot != null && F.bas != null ? { vdot: F.reference, bas: Math.round((F.reference - (F.vdot - F.bas)) * 10) / 10, haut: Math.round((F.reference + (F.vdot - F.bas)) * 10) / 10 } : null;
  // ce qui a été reçu, pour l'écran : chaque ligne dit oui ou non
  const r60 = runs.filter((r: any) => r.date > now - 60 * DAY);
  const montre = runs.filter((r: any) => r.src !== 'strava').length, strava = runs.filter((r: any) => r.src === 'strava').length;
  const fichiers = r60.filter((r: any) => r.hasStream).length, lus = r60.filter((r: any) => r.fitV === 2).length;
  const err = (x: any) => (x && x.error ? String(x.error) : '');
  const recu: Recu[] = [
    { label: 'Sorties de la montre', valeur: montre ? String(montre) : 'aucune', ok: montre > 0 },
    { label: 'Sorties de l’archive Strava', valeur: strava ? String(strava) : 'aucune', ok: strava > 0 },
    { label: 'Fichiers détaillés (60 derniers jours)', valeur: `${fichiers} sur ${r60.length}`, ok: fichiers > 0 },
    { label: 'Cardio contrôlé (60 derniers jours)', valeur: `${lus} sur ${r60.length}`, ok: lus > 0 },
    { label: 'Ceinture cardio repérée', valeur: S.cardio.ceinture ? `${S.cardio.ceinture} sortie${S.cardio.ceinture > 1 ? 's' : ''}` : 'non', ok: S.cardio.ceinture > 0 },
    { label: 'FC max / FC de repos', valeur: `${o.hrMax ? Math.round(o.hrMax) : '—'} / ${o.hrRest ? Math.round(o.hrRest) : '—'}`, ok: !!(o.hrMax && o.hrRest) },
    { label: 'VO2max de la montre', valeur: vo2 ? `${String(vo2.v).replace('.', ',')} (${vo2.marque})` : err(ga) || err(co) || (po.vo2maxNonDatee > 0 ? `${String(po.vo2maxNonDatee).replace('.', ',')} (Polar) · sans date, pas comptée` : '') || err(po) || (MN.lu ? 'non fournie' : 'pas encore demandée'), ok: !!vo2 },
    { label: 'Seuil de la montre', valeur: seuil ? `${Math.floor(seuil.allure / 60)}:${String(Math.round(seuil.allure % 60)).padStart(2, '0')}/km${seuil.fc ? ` · ${Math.round(seuil.fc)} bpm` : ''}` : err(co) || (MN.coros ? 'non fourni' : 'COROS seulement'), ok: !!seuil },
  ];
  return { ...N, absentes: S.absentes, cardio: S.cardio, recu, fond };
}
