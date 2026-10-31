// Poids de forme : perte de poids lente, choisie par l'athlète, sans toucher aux jours où l'entraînement demande
// de l'énergie. Module pur, testé dans app/test/poids.test.ts.
//
// Repères :
//  - rythme : au plus ≈ 0,5 % du poids par semaine. Chez des sportifs de haut niveau, perdre ≈ 0,7 %/semaine a gardé
//    la masse maigre et la force, ≈ 1,4 %/semaine les a fait baisser (Garthe 2011) ; on reste en dessous ;
//  - énergie : ≈ 7 700 kcal par kg perdu. C'est une approximation : la perte ralentit avec le temps (Hall 2011), d'où
//    une projection où la perte hebdomadaire est un pourcentage du poids du moment, recalée à chaque pesée ;
//  - le déficit porte sur les jours de repos et faciles, jamais sur les jours durs, l'affûtage ni la course, et les
//    protéines montent pour garder le muscle (Jäger 2017) ; signes de déficit énergétique = arrêt (REDs, Mountjoy 2023).
import type { Load } from './nutrition.ts';

export type Rythme = 'doux' | 'normal';
/** Part du poids perdue par semaine. */
export const RYTHME: Record<Rythme, number> = { doux: 0.0025, normal: 0.005 };
export const KCAL_KG = 7700;
export interface Objectif { cible: number; depart: number; debut: string; rythme: Rythme }
export interface Pesee { date: string; kg: number }

/** Réponses du bilan qui bloquent (signes de déficit énergétique) ou appellent la prudence. */
export const BLOQUE: [string, string][] = [
  ['en.weightLoss', 'Tu as signalé une perte de poids non voulue.'],
  ['cy.amen', 'Tu as signalé plus de 3 mois sans règles.'],
  ['en.fatigue', 'Tu as signalé une fatigue persistante.'],
];
export const PRUDENCE: [string, string][] = [
  ['en.boneInj', 'Tu as déjà eu une fracture de fatigue : garde le rythme doux.'],
  ['en.ill', 'Tu es souvent malade ces derniers mois : garde le rythme doux.'],
  ['en.iron', 'Carence en fer connue : fais-toi suivre par un médecin ou un diététicien.'],
];

/** Vérifie qu'un poids cible est raisonnable ; renvoie les raisons de refus (vide = accepté) et les avertissements. */
export function verifier(cible: number, poids: number, tailleCm: number, reponses: Record<string, unknown> = {}): { refus: string[]; avert: string[] } {
  const refus: string[] = []; const avert: string[] = [];
  const oui = (id: string) => reponses[id] === true || reponses[id] === 'oui' || reponses[id] === 'yes';
  for (const [id, t] of BLOQUE) if (oui(id)) refus.push(t);
  if (!(cible > 30 && cible < 250)) refus.push('Poids cible invalide.');
  else if (!(cible < poids)) refus.push('Ton poids cible doit être inférieur à ton poids actuel.');
  else {
    const imc = cible / (tailleCm / 100) ** 2;
    if (tailleCm > 120 && imc < 18.5) refus.push('Ce poids te ferait passer sous un IMC de 18,5 : trop bas pour courir en bonne santé.');
    else if (tailleCm > 120 && imc < 20) avert.push('Poids cible bas pour ta taille : parles-en à un médecin du sport ou à un diététicien.');
    if ((poids - cible) / poids > 0.15) refus.push('Plus de 15 % de ton poids : fais-toi accompagner par un professionnel plutôt que par l’appli.');
  }
  for (const [id, t] of PRUDENCE) if (oui(id)) avert.push(t);
  return { refus, avert };
}

/** Repère de santé de l'OMS pour une taille donnée : IMC de 18,5 à 25, en kilos (pas un objectif de performance). */
export function zoneOMS(tailleCm: number): [number, number] | null {
  if (!(tailleCm > 120 && tailleCm < 230)) return null; const h2 = (tailleCm / 100) ** 2;
  return [Math.round(18.5 * h2 * 2) / 2, Math.round(25 * h2 * 2) / 2];
}

/** Projection : poids semaine par semaine depuis la dernière pesée (ou le départ), jusqu'au poids cible. */
export function projection(o: Objectif, pesees: Pesee[] = []): { pts: { t: number; kg: number }[]; fin: number | null; semaines: number | null } {
  const DAY = 864e5; const r = RYTHME[o.rythme];
  const der = [...pesees].filter((p) => p.kg > 0).sort((a, b) => a.date.localeCompare(b.date)).pop();
  const t0 = der ? Date.parse(der.date + 'T00:00:00Z') : Date.parse(o.debut + 'T00:00:00Z'); const kg0 = der ? der.kg : o.depart;
  if (kg0 <= o.cible) return { pts: [{ t: t0, kg: kg0 }], fin: t0, semaines: 0 };
  const n = Math.ceil(Math.log(o.cible / kg0) / Math.log(1 - r));
  const pts: { t: number; kg: number }[] = [];
  for (let i = 0; i <= Math.min(n, 104); i++) pts.push({ t: t0 + i * 7 * DAY, kg: Math.max(o.cible, kg0 * (1 - r) ** i) });
  return { pts, fin: n <= 104 ? t0 + n * 7 * DAY : null, semaines: n };
}

/** Poids attendu d'après la projection à une date (pour comparer aux pesées). */
export function attendu(o: Objectif, t: number): number {
  const w = Math.max(0, (t - Date.parse(o.debut + 'T00:00:00Z')) / (7 * 864e5));
  return Math.max(o.cible, o.depart * (1 - RYTHME[o.rythme]) ** w);
}

/** Part du déficit de la semaine que porte une journée : repos et jours faciles surtout, rien les jours durs. */
export const POIDS_JOUR: Record<Load, number> = { repos: 1, léger: 1, modéré: 0.5, élevé: 0, recharge: 0, course: 0 };
/** Phases sans déficit : on arrive à la course avec de l'énergie. */
export const SANS_DEFICIT = new Set(['affûtage', 'course']);

/** Déficit (kcal) de chaque jour d'une semaine : le total vise le rythme choisi, réparti selon la charge du jour. */
export function deficits(kg: number, rythme: Rythme, jours: { load: Load; phase?: string | null }[]): number[] {
  const total = kg * RYTHME[rythme] * KCAL_KG;
  const w = jours.map((j) => (j.phase && SANS_DEFICIT.has(j.phase) ? 0 : POIDS_JOUR[j.load]));
  const s = w.reduce((a, b) => a + b, 0);
  // une semaine où tous les jours sont exigeants : pas de déficit (au plus 30 % d'une journée, voir réduction)
  return w.map((x) => (s > 0 ? Math.round((total * x) / s) : 0));
}
/** Part maximale d'un repas qu'on retire, pour ne jamais rendre une journée trop maigre. */
export const REDUC_MAX = 0.3;
