// Récupération complète : quand la fraîcheur (TSB de Banister) remontera assez pour que la disponibilité du jour
// repasse à « Prêt à courir » (score 70, soit TSB ≥ −4,1 avec le barème de dispo.ts), sans nouvel entraînement.
// Projection du modèle : charge chronique (CTL, 42 j) et aiguë (ATL, 7 j) décroissent chacune vers 0.
// C'est une estimation de Tempo (le seuil vient du barème de dispo.ts, lui-même une règle de terrain), pas une mesure.

export const TSB_PRET = -30 + (70 - 15) * 40 / 85; // ≈ −4,1 : TSB où la disponibilité atteint 70

export interface Recup { deja: boolean; t: number | null; heures: number | null }

/** `ctl`, `atl` : valeurs à `depuis` (ms). Cherche, heure par heure sur 7 jours, le moment où TSB ≥ seuil. */
export function recupComplete(x: { ctl: number; atl: number; depuis: number; seuil?: number }): Recup {
  const s = x.seuil ?? TSB_PRET;
  if (!Number.isFinite(x.ctl) || !Number.isFinite(x.atl)) return { deja: false, t: null, heures: null };
  const tsb = (h: number) => x.ctl * Math.exp(-h / 24 / 42) - x.atl * Math.exp(-h / 24 / 7);
  if (tsb(0) >= s) return { deja: true, t: x.depuis, heures: 0 };
  for (let h = 1; h <= 7 * 24; h++) if (tsb(h) >= s) return { deja: false, t: x.depuis + h * 3600e3, heures: h };
  return { deja: false, t: null, heures: null }; // plus de 7 jours : le modèle ne sert plus, on ne promet rien
}

const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
/** « aujourd'hui vers 18 h », « demain vers 7 h », « jeudi vers 14 h » (heure locale, arrondie à l'heure). */
export function quand(t: number, now: number): string {
  const d = new Date(t + 30 * 60e3), n = new Date(now);
  const jour = (a: Date) => new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime();
  const ec = Math.round((jour(d) - jour(n)) / 864e5);
  return `${ec === 0 ? 'aujourd’hui' : ec === 1 ? 'demain' : JOURS[d.getDay()]} vers ${d.getHours()} h`;
}
