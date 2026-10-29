// Un petit feu d'artifice de confettis en 3D quand une séance est enregistrée. Coupé si le téléphone demande moins de mouvement.
const COULEURS = ['--tartan', '--grass', '--amber', '--cobalt'];
export interface Particule { dx: number; dy: number; rz: number; d: number; c: string }

export function particules(n: number, rnd: () => number): Particule[] {
  if (!Number.isFinite(n) || n <= 0) return [];
  return Array.from({ length: Math.min(80, Math.floor(n)) }, () => ({
    dx: Math.round((rnd() - 0.5) * 320), dy: Math.round(-260 + rnd() * 300), rz: Math.round(rnd() * 720),
    d: Math.round(rnd() * 25) / 100, c: COULEURS[Math.floor(rnd() * COULEURS.length)],
  }));
}

export function fete() {
  try { navigator.vibrate?.(30); } catch { /* pas de vibreur */ }
  if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const root = document.createElement('div'); root.className = 'fete'; root.setAttribute('aria-hidden', 'true');
  root.innerHTML = particules(36, Math.random).map((p) => `<i style="--dx:${p.dx}px;--dy:${p.dy}px;--rz:${p.rz}deg;--d:${p.d}s;--c:var(${p.c})"></i>`).join('');
  document.body.appendChild(root); setTimeout(() => root.remove(), 2400);
}
