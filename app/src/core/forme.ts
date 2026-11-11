// Résumé de la forme sur 12 semaines (Progrès › Forme, refonte Nuit) : courbe de la forme (charge chronique, CTL) et
// de la charge récente (ATL) issues du modèle de Banister (core/analyse.ts), variation, vitesse de montée et une phrase.
// Module pur, testé dans app/test/forme.test.ts. Seuil de montée : règle de terrain des logiciels d'entraînement
// (Coggan : au-delà d'environ 7 points de CTL par semaine, le risque grimpe) — présentée comme telle dans l'appli.
export interface PointPmc { t: number; ctl: number; atl: number }
export type Tendance = 'monte' | 'stable' | 'baisse' | 'vite';
export interface Resume { courbe: PointPmc[]; ctl: number; delta: number; rampe: number; tendance: Tendance; phrase: string; max: number }

const DAY = 864e5;
export function resumeForme(pmc: PointPmc[] | undefined, today: number, jours = 84): Resume | null {
  if (!pmc || pmc.length < 14) return null;
  const courbe = pmc.filter((p) => p.t > today - jours * DAY && p.t <= today + DAY);
  if (courbe.length < 14) return null;
  const fin = courbe[courbe.length - 1], deb = courbe[0];
  const avant7 = courbe[Math.max(0, courbe.length - 8)];
  const delta = fin.ctl - deb.ctl, rampe = fin.ctl - avant7.ctl;
  const tendance: Tendance = rampe > 7 ? 'vite' : delta > 3 ? 'monte' : delta < -3 ? 'baisse' : 'stable';
  const phrase = {
    vite: 'Ta forme monte vite : plus de 7 points en une semaine. Garde une semaine plus calme bientôt.',
    monte: 'Ta forme monte sans à-coups : tu peux garder ce rythme.',
    stable: 'Ta forme se maintient : la charge est régulière.',
    baisse: 'Ta forme redescend : normal après une coupure ou un affûtage, sinon remets un peu de volume.',
  }[tendance];
  const max = Math.max(...courbe.map((p) => Math.max(p.ctl, p.atl)), 1);
  return { courbe, ctl: fin.ctl, delta, rampe, tendance, phrase, max };
}
/** Chemin SVG d'une série (0 en bas, `max` en haut) dans une boîte w × h. */
export function chemin(xs: number[], w: number, h: number, max: number): string {
  if (!xs.length) return '';
  const dx = xs.length > 1 ? w / (xs.length - 1) : 0;
  return xs.map((v, i) => `${i ? 'L' : 'M'}${(i * dx).toFixed(1)} ${(h - (Math.max(0, v) / max) * h).toFixed(1)}`).join(' ');
}
