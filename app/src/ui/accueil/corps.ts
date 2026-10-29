// Silhouette du coureur, remplie de bas en haut selon la disponibilité du jour, avec un point coloré par case.
import type { Etat } from '../../core/accueil';

export interface Point { x: number; y: number; etat: Etat; id: string }
const COUL: Record<Etat, string> = { ok: 'var(--grass)', warn: 'var(--amber)', bad: 'var(--bad)', none: 'var(--line-2)' };

const FORMES = '<ellipse cx="150" cy="54" rx="30" ry="37"/><rect x="138" y="84" width="24" height="26" rx="8"/>'
  + '<path d="M104,112 Q150,96 196,112 Q214,118 214,140 Q204,212 192,282 Q197,306 198,334 L102,334 Q103,306 108,282 Q96,212 86,140 Q86,118 104,112 Z"/>'
  + ([['M96,128 Q84,172 80,214', 26], ['M80,214 Q74,256 70,300', 21], ['M204,128 Q216,172 220,214', 26], ['M220,214 Q226,256 230,300', 21],
      ['M128,334 Q124,400 122,462', 40], ['M122,462 Q120,520 120,576', 28], ['M172,334 Q176,400 178,462', 40], ['M178,462 Q180,520 180,576', 28]] as Array<[string, number]>)
    .map(([d, w]) => `<path d="${d}" stroke="#fff" stroke-width="${w}" stroke-linecap="round" fill="none"/>`).join('');

/** `niveau` de 0 à 1 (hors bornes ramené dans l'intervalle) ; `null` ou non fini : silhouette vide. `id` rend le masque unique. */
export function corpsSvg(id: string, niveau: number | null, points: Point[], opts: { bpm?: number | null } = {}): string {
  const ok = typeof niveau === 'number' && Number.isFinite(niveau);
  const n = ok ? Math.max(0, Math.min(1, niveau)) : 0;
  const y = Math.round(610 * (1 - n));
  const fill = ok ? `<rect class="corps-fill" x="0" y="${y}" width="300" height="${610 - y}" fill="var(--tartan)" opacity=".85"/><path class="corps-wave" d="M-150,${y} q37.5,-8 75,0 t75,0 t75,0 t75,0 t75,0 t75,0 V620 H-150 Z" fill="var(--tartan)" opacity=".85"/>` : '';
  // un disque transparent agrandit la zone qui réagit au toucher
  const pts = points.map((p) => `<circle class="corps-hit" data-case="${p.id}" cx="${p.x}" cy="${p.y}" r="34" fill="transparent"/><circle class="corps-pt" data-case="${p.id}" cx="${p.x}" cy="${p.y}" r="15" fill="${COUL[p.etat]}" stroke="var(--panel)" stroke-width="4"/>`).join('');
  const bpm = typeof opts.bpm === 'number' && opts.bpm >= 30 && opts.bpm <= 120 ? opts.bpm : 60;
  return `<svg class="corps" style="--beat:${(60 / bpm).toFixed(2)}s" viewBox="0 0 300 610" role="img" aria-label="Silhouette d’un coureur, remplie selon ta disponibilité du jour">`
    + `<defs><mask id="m${id}"><g fill="#fff">${FORMES}</g></mask></defs>`
    + `<g mask="url(#m${id})"><rect x="0" y="0" width="300" height="610" fill="var(--line)"/>${fill}</g>${pts}</svg>`;
}
