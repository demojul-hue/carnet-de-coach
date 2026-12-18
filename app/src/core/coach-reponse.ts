// Moteur adaptatif, module F : « Physiological Response Engine ».
// Relation fréquence cardiaque – allure sur des sorties comparables : footings plats, d'au moins 5 km et 25 min, à l'allure
// facile du plan, avec une FC plausible. Indice : vitesse (m/min) par battement (« efficiency factor », Allen & Coggan ;
// utilisé pour l'endurance par Buchheit 2014). On compare la médiane des 21 derniers jours (≥ 3 sorties) à celle des jours
// 22 à 70 (≥ 4 sorties). Changement retenu s'il dépasse 3 % ET si au moins 2 sorties récentes sur 3 vont dans le même
// sens : la FC varie de 2 à 3 % d'un jour à l'autre à vitesse égale (règle de terrain, à calibrer).
// Facteurs de confusion connus et non mesurés ici : chaleur, vent, terrain, capteur au poignet. Le résultat n'est jamais
// une conclusion à lui seul : une amélioration ne relève ni les allures ni le volume (c'est le rôle des courses et des
// séances, core/vdotseances.ts) ; une dégradation compte seulement avec d'autres signaux (module G).
import { DAY, type Donnees, type Sortie } from './coach-donnees.ts';

export interface Reponse { etat: 'amelioration' | 'degradation' | 'stable' | 'inconnu'; ecart: number | null; n: number; base: number; texte: string; limites: string[] }

const median = (a: number[]) => { const b = [...a].sort((x, y) => x - y), n = b.length; return n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2; };
export const ef = (s: Sortie) => (s.hr && s.min ? (s.km * 1000) / s.min / s.hr : null);

/** Sorties comparables : facile, plate, assez longue, FC présente. allureE = [rapide, lente] en s/km. */
export function comparables(D: Donnees, allureE: [number, number] | null): Sortie[] {
  return D.sorties.filter((s) => {
    if (s.qualite !== 'ok' || s.hr == null || !s.min || s.km < 5 || s.min < 25) return false;
    if (s.dplus != null && s.dplus / s.km > 10) return false;
    const p = (s.min * 60) / s.km;
    return allureE ? p >= allureE[0] * 0.97 && p <= allureE[1] * 1.08 : true;
  });
}

export function reponse(D: Donnees, now: number, allureE: [number, number] | null): Reponse {
  const limites = ['chaleur, vent et terrain ne sont pas mesurés', 'FC au poignet parfois imprécise'];
  const C = comparables(D, allureE);
  const rec = C.filter((s) => s.date >= now - 21 * DAY && s.date < now), base = C.filter((s) => s.date < now - 21 * DAY && s.date >= now - 70 * DAY);
  if (rec.length < 3 || base.length < 4) return { etat: 'inconnu', ecart: null, n: rec.length, base: base.length, texte: 'Pas assez de footings plats avec la FC pour comparer ton cœur à allure égale.', limites };
  const mb = median(base.map((s) => ef(s)!)), mr = median(rec.map((s) => ef(s)!));
  const ecart = mr / mb - 1;
  const memeSens = (sgn: number) => rec.filter((s) => Math.sign(ef(s)! - mb) === sgn).length >= Math.ceil((2 / 3) * rec.length);
  const pct = Math.round(Math.abs(ecart) * 100);
  if (ecart >= 0.03 && memeSens(1)) return { etat: 'amelioration', ecart, n: rec.length, base: base.length, texte: `À allure facile comparable, ton cœur bat moins vite qu’il y a un mois (efficacité +${pct} % sur ${rec.length} footings) : bon signe d’adaptation aérobie.`, limites };
  if (ecart <= -0.03 && memeSens(-1)) return { etat: 'degradation', ecart, n: rec.length, base: base.length, texte: `À allure facile comparable, ton cœur bat plus vite qu’il y a un mois (efficacité −${pct} % sur ${rec.length} footings). La chaleur ou le terrain peuvent l’expliquer.`, limites };
  return { etat: 'stable', ecart, n: rec.length, base: base.length, texte: 'À allure facile comparable, ton cœur réagit comme d’habitude.', limites };
}
