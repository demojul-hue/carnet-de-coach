<script lang="ts">
  // Profil d'altitude d'un parcours (distance en km, altitude en m) ; `ici` : position actuelle sur le parcours (m).
  import { nf0, nf1 } from '../../core/util';
  let { d, h, ici = null }: { d: number[]; h: number[]; ici?: number | null } = $props();
  const W = 320, H = 96, G = 30;
  const g = $derived.by(() => {
    if (d.length < 2) return null; const lo = Math.min(...h), hi = Math.max(...h), e = Math.max(20, hi - lo), L = d[d.length - 1] || 1;
    const x = (v: number) => G + (v / L) * (W - G - 4), y = (v: number) => 6 + (1 - (v - lo) / e) * (H - 22);
    const pas = Math.max(1, Math.floor(d.length / 300)); const pts = d.map((v, i) => (i % pas === 0 || i === d.length - 1 ? `${x(v).toFixed(1)},${y(h[i]).toFixed(1)}` : '')).filter(Boolean);
    return { ligne: pts.join(' '), aire: `${x(0)},${H - 16} ${pts.join(' ')} ${x(L)},${H - 16}`, lo, hi, L, x };
  });
</script>
{#if g}
  <svg class="pf" viewBox="0 0 {W} {H}" role="img" aria-label={`Profil : de ${nf0.format(g.lo)} à ${nf0.format(g.hi)} m`}>
    <polygon points={g.aire} class="pf-a" /><polyline points={g.ligne} class="pf-l" />
    <text x="2" y="12" class="pf-t">{`${nf0.format(g.hi)} m`}</text><text x="2" y={H - 18} class="pf-t">{`${nf0.format(g.lo)} m`}</text>
    <text x={G} y={H - 3} class="pf-t">0</text><text x={W - 4} y={H - 3} class="pf-t" text-anchor="end">{`${nf1.format(g.L / 1000)} km`}</text>
    {#if ici != null}<line x1={g.x(ici)} x2={g.x(ici)} y1="4" y2={H - 16} class="pf-i" />{/if}
  </svg>
{/if}
<style>
  .pf { width: 100%; height: auto; display: block; }
  .pf-a { fill: color-mix(in srgb, var(--tartan) 18%, transparent); } .pf-l { fill: none; stroke: var(--tartan); stroke-width: 2; stroke-linejoin: round; }
  .pf-t { font: 10.5px var(--f-mono, monospace); fill: var(--ink-2); } .pf-i { stroke: #3A86FF; stroke-width: 2; }
</style>
