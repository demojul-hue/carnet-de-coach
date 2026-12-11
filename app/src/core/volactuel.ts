// Volume actuel proposé par Tempo (km de course par semaine), point de départ du plan.
// Une simple moyenne des 8 dernières semaines se trompe après une pause : 100 km/sem puis un mois de vacances donne
// 50 km, ni le volume habituel ni un départ raisonnable. On sépare donc :
//  - le volume HABITUEL : les 8 semaines de course avant la pause (sans pause : les 8 dernières semaines, en mettant de
//    côté jusqu'à 2 semaines sans aucune course, une semaine de vacances ou de maladie) ;
//  - le volume de DÉPART : le volume habituel réduit selon la durée de l'arrêt. La forme baisse nettement dès 2 à 4
//    semaines sans entraînement (Mujika & Padilla 2000 ; Houmard 1992 : ≈ 4 % de VO2max en 2 à 4 semaines). Les parts
//    gardées (75 % après 2 à 4 semaines, 60 % jusqu'à 8, 50 % jusqu'à 12, 40 % au-delà) sont une règle de terrain de Tempo,
//    dans la ligne des reprises à 50–90 % de core/reprise.ts.
//  Pause terminée : la proposition remonte vers le volume habituel sur 2 à 4 semaines (semainesReprise), sans jamais
//  descendre sous ce que la personne court vraiment depuis son retour ; la reprise finie, seul compte ce volume-là.
// C'est une proposition : la personne choisit « Mon volume » si elle veut autre chose.
import { semainesReprise } from './reprise.ts';

const DAY = 86400e3, WK = 7 * DAY;

export interface VolActuel {
  /** volume proposé comme point de départ (km/sem) */
  depart: number;
  /** volume habituel : avant la pause, ou des 8 dernières semaines sans les semaines vides */
  habituel: number;
  /** moyenne brute des 8 dernières semaines (repère affiché) */
  moy8: number;
  /** semaines sans course mises de côté (sans pause de 14 jours) */
  vides: number;
  /** jours de la dernière pause de 14 jours ou plus (0 = aucune) */
  pause: number;
  /** pause encore en cours (dernière sortie il y a 14 jours ou plus) */
  enCours: boolean;
  /** semaines depuis la reprise (pause terminée), sinon null */
  depuis: number | null;
  /** part du volume habituel gardée au départ */
  facteur: number;
}

/** Part du volume habituel gardée après une pause de `j` jours (règle de terrain, d'après Mujika 2000). */
export const facteurPause = (j: number): number => (j < 14 ? 1 : j < 28 ? 0.75 : j < 56 ? 0.6 : j < 84 ? 0.5 : 0.4);

export function volumeActuel(runs: { date: number; km: number }[], now = Date.now()): VolActuel | null {
  const r = runs.filter((x) => x && x.km > 0 && x.date <= now && x.date > now - 365 * DAY).sort((a, b) => a.date - b.date);
  if (!r.length) return null;
  const somme = (a: number, b: number) => r.filter((x) => x.date > a && x.date <= b).reduce((t, x) => t + x.km, 0);
  const moy8 = somme(now - 8 * WK, now) / 8;
  // volume de 8 semaines qui finissent à `fin` (historique plus court : depuis la première sortie)
  const moyAvant = (fin: number) => { const sem = Math.max(1, Math.min(8, Math.ceil((fin - r[0].date + DAY) / WK))); return somme(fin - sem * WK, fin) / sem; };
  const R = (x: number) => Math.round(x);

  // pause en cours, sinon la dernière pause terminée dans les 8 dernières semaines
  let pause = 0, debut = 0, retour: number | null = null;
  const enCours = (now - r[r.length - 1].date) / DAY;
  if (enCours >= 14) { pause = enCours; debut = r[r.length - 1].date; }
  else for (let i = r.length - 1; i > 0; i--) {
    if (r[i].date <= now - 8 * WK) break;
    const g = (r[i].date - r[i - 1].date) / DAY;
    if (g >= 14) { pause = g; debut = r[i - 1].date; retour = r[i].date; break; }
  }

  if (!pause) {
    // sans pause : les semaines vides (au plus 2 sur 8) sont mises de côté
    const wk = Array.from({ length: 8 }, (_, i) => somme(now - (i + 1) * WK, now - i * WK));
    const pleines = wk.filter((k) => k > 0), vides = 8 - pleines.length;
    const habituel = vides > 0 && vides <= 2 ? pleines.reduce((a, b) => a + b, 0) / pleines.length : moy8;
    return { depart: R(habituel), habituel: R(habituel), moy8: R(moy8), vides: vides <= 2 ? vides : 0, pause: 0, enCours: false, depuis: null, facteur: 1 };
  }

  const habituel = moyAvant(debut), facteur = facteurPause(pause);
  if (retour == null) return { depart: R(habituel * facteur), habituel: R(habituel), moy8: R(moy8), vides: 0, pause: Math.round(pause), enCours: true, depuis: null, facteur };
  // pause terminée : remontée vers le volume habituel en 2 à 4 semaines, jamais sous ce qui est couru depuis le retour
  const sem = (now - retour) / WK, n = semainesReprise(pause) || 2;
  const repris = somme(retour - DAY, now) / Math.max(1, sem);
  const f = Math.min(1, facteur + (1 - facteur) * (sem / n));
  const depart = sem >= n ? repris : Math.max(repris, habituel * f);
  return { depart: R(depart), habituel: R(habituel), moy8: R(moy8), vides: 0, pause: Math.round(pause), enCours: false, depuis: Math.floor(sem), facteur: Math.round(f * 100) / 100 };
}
