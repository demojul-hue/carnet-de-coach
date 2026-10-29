// Petite courbe d'une case : une ligne et un point final, colorés selon l'état.
import type { Etat } from '../../core/accueil';

const COUL: Record<Etat, string> = { ok: 'var(--grass)', warn: 'var(--amber)', bad: 'var(--bad)', none: 'var(--ink-2)' };

const r1 = (x: number) => Math.round(x * 10) / 10;

export function spark(v: number[] | null, etat: Etat, w = 84, h = 22): string {
  if (!v || v.length < 2 || !v.every((x) => Number.isFinite(x))) return '';
  const lo = Math.min(...v), hi = Math.max(...v), r = hi - lo || 1, p = 3;
  const pts = v.map((x, i) => [(i / (v.length - 1)) * w, p + (1 - (x - lo) / r) * (h - 2 * p)] as const);
  const [lx, ly] = pts[pts.length - 1];
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" aria-hidden="true" style="color:${COUL[etat]}"><polyline points="${pts.map(([x, y]) => `${r1(x)},${r1(y)}`).join(' ')}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${r1(lx)}" cy="${r1(ly)}" r="3" fill="currentColor"/></svg>`;
}
