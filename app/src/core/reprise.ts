// Reprise après une pause ou une douleur. Module pur, testé dans app/test/reprise.test.ts.
//
//  - Pause : 14 jours ou plus sans aucune activité (course, vélo, natation, randonnée). La forme baisse nettement dès
//    2 à 4 semaines d'arrêt (Mujika 2000). Reprise sur 2 à 4 semaines selon la durée de la pause, de 50 à 90 % du
//    volume prévu, sans séance dure : règle de terrain, annoncée comme telle.
//  - Douleur signalée : de 1 à 4 sur 10, footings seulement, 70 % du volume au plus, et on arrête si la douleur dépasse
//    3 sur 10 ou boite le lendemain (inspiré du modèle de surveillance de la douleur, Silbernagel 2007, plus prudent).
//    À partir de 5 sur 10 : plus de course, vélo ou natation faciles si ça ne fait pas mal, et un avis médical.
//    Une douleur signalée depuis plus de 28 jours n'est plus appliquée : l'appli demande où on en est.
import type { Adjust, Kind, Part } from './adapt.ts';

const DAY = 86400e3;
export interface Douleur { /** AAAA-MM-JJ */ date: string; zone: string; niveau: number }
export interface Etat { mode: 'normal' | 'reprise' | 'douleur' | 'arret'; pause: number; retour: number | null; semaines: number; semaine: number; facteur: number; douleur?: Douleur; perimee?: boolean }
export interface Part0 { sport: string; title: string; det: string; min: number; km: number; z: string; hard: boolean }
export interface Jour { k: Kind; title: string; det: string; km: number; z: string; min?: number; sport?: string; parts?: Part0[]; adj?: Adjust[]; strength?: boolean; [x: string]: unknown }
export interface PlanLike { W: { t: number; days: Jour[]; total?: number; [x: string]: unknown }[]; [x: string]: unknown }
export interface LogR { date: string; rule: 'reprise' | 'douleur'; reason: string; parts: Part[]; src: string[] }

const jour = (t: number) => Math.floor(t / DAY) * DAY;
const key = (t: number) => new Date(t).toISOString().slice(0, 10);
const r1 = (x: number) => Math.round(x * 10) / 10;
const kmTxt = (x: number) => String(r1(x)).replace('.', ',');

/** Semaines de reprise selon la durée de la pause (jours). */
export const semainesReprise = (pause: number) => (pause < 14 ? 0 : pause < 28 ? 2 : pause < 56 ? 3 : 4);
/** Part du volume prévu pendant la semaine i (0…n−1) de reprise : de 50 % à 90 %. */
export const facteurReprise = (i: number, n: number) => (n <= 1 ? 0.6 : Math.round((0.5 + (0.4 * i) / (n - 1)) * 100) / 100);

export function etatReprise(dates: number[], today: number, douleur?: Douleur | null): Etat {
  const t0 = jour(today);
  if (douleur && douleur.niveau > 0) {
    const age = (t0 - Date.parse(douleur.date + 'T00:00:00Z')) / DAY;
    if (age <= 28) return { mode: douleur.niveau >= 5 ? 'arret' : 'douleur', pause: 0, retour: null, semaines: 0, semaine: 0, facteur: douleur.niveau >= 5 ? 0 : 0.7, douleur };
    return { mode: 'normal', pause: 0, retour: null, semaines: 0, semaine: 0, facteur: 1, douleur, perimee: true };
  }
  const d = [...new Set(dates.filter((x) => Number.isFinite(x) && x <= today + DAY).map(jour))].sort((a, b) => a - b);
  if (!d.length) return { mode: 'normal', pause: 0, retour: null, semaines: 0, semaine: 0, facteur: 1 };
  // pause en cours (dernière activité il y a 14 jours ou plus), sinon la dernière pause terminée
  let pause = 0, retour: number | null = null;
  const enCours = (t0 - d[d.length - 1]) / DAY;
  if (enCours >= 14) { pause = enCours; retour = t0; }
  else for (let i = d.length - 1; i > 0; i--) { const g = (d[i] - d[i - 1]) / DAY; if (g >= 14) { pause = g; retour = d[i]; break; } }
  const n = semainesReprise(pause);
  if (!n || retour == null) return { mode: 'normal', pause, retour: null, semaines: 0, semaine: 0, facteur: 1 };
  const semaine = Math.floor((t0 - retour) / (7 * DAY));
  if (semaine >= n) return { mode: 'normal', pause, retour, semaines: n, semaine, facteur: 1 };
  return { mode: 'reprise', pause, retour, semaines: n, semaine, facteur: facteurReprise(semaine, n) };
}

/** Applique la reprise ou la douleur aux jours à venir (14 jours au plus, fin de reprise au plus tard). */
export function appliquerReprise<P extends PlanLike>(plan0: P, e: Etat, today: number): { plan: P; log: LogR[] } {
  if (e.mode === 'normal') return { plan: plan0, log: [] };
  const plan: P = structuredClone(plan0); const log: LogR[] = []; const t0 = jour(today);
  const fin = e.mode === 'reprise' && e.retour != null ? Math.min(t0 + 14 * DAY, e.retour + e.semaines * 7 * DAY) : t0 + 14 * DAY;
  const src = e.mode === 'reprise' ? ['mujika2000', 'nielsen2014'] : ['silbernagel2007'];
  const rule = e.mode === 'reprise' ? 'reprise' as const : 'douleur' as const;
  for (const w of plan.W) w.days.forEach((d0, i) => {
    const t = w.t + i * DAY; if (t < t0 || t >= fin) return;
    if (d0.k === 'X' || (!d0.km && !d0.min)) return;
    const from = { title: d0.title, km: d0.km, det: d0.det };
    const f = e.mode === 'reprise' ? facteurReprise(Math.max(0, Math.floor((t - (e.retour ?? t0)) / (7 * DAY))), e.semaines) : e.facteur;
    let d: Jour; let parts: Part[];
    const course = !d0.parts || d0.sport === 'run' || d0.parts.some((p) => p.sport === 'run');
    if (e.mode === 'arret' && course) {
      const autres = (d0.parts || []).filter((p) => p.sport !== 'run');
      d = autres.length ? { ...d0, km: 0, min: autres.reduce((s, p) => s + p.min, 0), parts: autres.map((p) => ({ ...p, hard: false })), title: autres.map((p) => p.title).join(' + '), det: autres.map((p) => p.det).join(' · '), k: 'E' }
        : { ...d0, k: 'X', km: 0, min: 0, title: 'Pas de course', det: 'Vélo ou natation faciles si ça ne fait pas mal, sinon repos.', z: '', parts: d0.parts ? [] : undefined };
      parts = [`Douleur à ${e.douleur!.niveau} sur 10 :`, { b: e.douleur!.zone }, 'plus de course pour l’instant.', 'Fais-toi examiner si elle ne baisse pas en quelques jours.'];
    } else if (e.mode === 'arret') return;
    else if (d0.parts) {
      const ps = d0.parts.map((p) => ({ ...p, min: Math.max(10, Math.round((p.min * f) / 5) * 5), km: r1(p.km * f), hard: false, det: p.hard ? `Version facile : ${Math.max(10, Math.round((p.min * f) / 5) * 5)} min en endurance, sans intensité.` : p.det }));
      d = { ...d0, k: d0.k === 'Q' || d0.k === 'R' ? 'E' : d0.k, min: ps.reduce((s, p) => s + p.min, 0), km: r1(d0.km * f), parts: ps, det: ps.map((p) => p.det).join(' · ') };
      parts = e.mode === 'reprise' ? [`Reprise après ${Math.round(e.pause)} jours de pause : ${Math.round(f * 100)} % de la durée prévue, sans intensité.`] : [`Douleur à ${e.douleur!.niveau} sur 10 :`, { b: e.douleur!.zone }, 'séances faciles et raccourcies.', 'Arrête si elle dépasse 3 sur 10.'];
    } else {
      const km = r1(Math.max(2, d0.km * f)); const dur = d0.k === 'Q' || d0.k === 'R' || d0.k === 'L';
      d = { ...d0, k: d0.k === 'L' && e.mode === 'reprise' ? 'L' : 'E', km, title: dur ? (d0.k === 'L' && e.mode === 'reprise' ? 'Sortie longue raccourcie' : 'Footing') : d0.title, det: `${kmTxt(km)} km facile, en aisance respiratoire`, z: 'Z1–Z2' };
      parts = e.mode === 'reprise' ? [`Reprise après ${Math.round(e.pause)} jours de pause, semaine ${Math.floor((t - (e.retour ?? t0)) / (7 * DAY)) + 1} sur ${e.semaines} : ${Math.round(f * 100)} % du volume prévu, sans séance dure.`]
        : [`Douleur à ${e.douleur!.niveau} sur 10 :`, { b: e.douleur!.zone }, `footings seulement, ${Math.round(f * 100)} % du volume.`, 'Arrête si elle dépasse 3 sur 10 ou si tu boites le lendemain.'];
    }
    const reason = parts.map((p) => (typeof p === 'string' ? p : p.b)).join(' ');
    d.adj = [...(d0.adj || []), { rule, reason, parts, src, from }];
    w.days[i] = d; log.push({ date: key(t), rule, reason, parts, src });
  });
  for (const w of plan.W) if (w.total != null) w.total = w.days.reduce((s, d) => s + (d.km || 0) + ((d as { dbl?: number }).dbl || 0), 0);
  return { plan, log };
}
