<script lang="ts">
  // En tête de Progrès › Forme (refonte Nuit, maquette « Progrès ») : une seule courbe, la forme sur 12 semaines (CTL)
  // et la charge récente (ATL), une phrase, puis les temps estimés aujourd'hui face aux records. Calcul : core/forme.ts.
  import { resumeForme, chemin } from '../../core/forme';
  import { cite } from '../../core/sources';
  import { fT, timeFor, nf1 } from '../../core/util';

  type A = { today: number; vdot?: number | null; vdotSrc?: string | null; pmc?: { t: number; ctl: number; atl: number }[]; pb?: Record<string, { t: number } | null> };
  let { A, coureur }: { A: A; coureur: boolean } = $props();
  const r = $derived(resumeForme(A.pmc, A.today));
  const W = 340, H = 120;
  const ctl = $derived(r ? chemin(r.courbe.map((p) => p.ctl), W, H, r.max * 1.08) : '');
  const atl = $derived(r ? chemin(r.courbe.map((p) => p.atl), W, H, r.max * 1.08) : '');
  const EV: [number, string][] = [[5000, '5 km'], [10000, '10 km'], [21097.5, 'Semi'], [42195, 'Marathon']];
  const temps = $derived(coureur && A.vdot && A.vdotSrc !== 'defaut' ? EV.map(([d, l]) => ({ l, t: timeFor(A.vdot!, d), pb: A.pb?.[String(d)]?.t ?? null })) : []);
</script>

{#if r}
  <div class="card s12 fo">
    <div class="fo-tete">
      <div class="fo-v"><span class="small muted">Forme sur 12 semaines</span>
        <span class="fo-n"><b>{Math.round(r.ctl)}</b> <span class="fo-d" data-t={r.tendance}>{r.delta >= 0 ? '+' : '−'}{Math.abs(Math.round(r.delta))}</span></span></div>
      {#if coureur && A.vdot}<span class="small muted"><span>VDOT</span> <b translate="no">{nf1.format(A.vdot)}</b></span>{/if}
    </div>
    <div class="fo-gw"><svg class="fo-g" viewBox="0 0 {W} {H}" preserveAspectRatio="none" role="img" aria-label="Courbe de la forme et de la charge sur 12 semaines">
      <path d="M0 {H * 0.25} H{W} M0 {H * 0.5} H{W} M0 {H * 0.75} H{W}" class="fo-grille"></path>
      <path d="{ctl} L{W} {H} L0 {H} Z" class="fo-aire"></path>
      <path d={atl} class="fo-atl"></path>
      <path d={ctl} class="fo-ctl"></path>
    </svg></div>
    <div class="fo-leg small muted"><span><i class="fo-l1"></i><span>Forme</span></span><span><i class="fo-l2"></i><span>Charge récente</span></span></div>
    <p class="fo-phrase"><span>{r.phrase}</span> {@html cite('banister1991', 'coggan')}</p>
    {#if r.tendance === 'vite'}<p class="small muted"><span>Repère de terrain des logiciels d’entraînement, pas une limite stricte.</span></p>{/if}
    {#if temps.length}
      <ul class="fo-t">
        {#each temps as x (x.l)}<li><span>{x.l}</span><b>{fT(x.t)}</b><span class="small muted">{#if x.pb}<span>record</span> {fT(x.pb)}{:else}<span>estimé</span>{/if}</span></li>{/each}
      </ul>
      <p class="small muted"><span>Temps estimés aujourd’hui à partir de ton niveau (Daniels).</span> {@html cite('daniels')}</p>
    {/if}
  </div>
{/if}

<style>
  .fo { min-width: 0; display: flex; flex-direction: column; gap: 10px; }
  .fo-tete { display: flex; justify-content: space-between; align-items: flex-end; gap: 12px; }
  .fo-v { display: flex; flex-direction: column; gap: 2px; }
  .fo-n { display: flex; align-items: baseline; gap: 8px; }
  .fo-n b { font-family: var(--f-data); font-size: 44px; font-weight: 700; line-height: 1; letter-spacing: -0.02em; }
  .fo-d { font-family: var(--f-data); font-weight: 700; font-size: 16px; color: var(--ink-2); }
  .fo-d[data-t='monte'] { color: var(--grass); } .fo-d[data-t='vite'] { color: var(--amber); } .fo-d[data-t='baisse'] { color: var(--bad); }
  /* le SVG est posé en absolu : à hauteur fixe, son viewBox imposerait sinon une largeur minimale (débord à 360 px) */
  .fo-gw { position: relative; height: 130px; min-width: 0; }
  .fo-g { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
  .fo-grille { stroke: var(--line); stroke-width: 1; fill: none; vector-effect: non-scaling-stroke; }
  .fo-aire { fill: color-mix(in srgb, var(--tartan) 16%, transparent); stroke: none; }
  .fo-ctl { fill: none; stroke: var(--tartan); stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
  .fo-atl { fill: none; stroke: var(--action); stroke-width: 2; stroke-dasharray: 4 4; vector-effect: non-scaling-stroke; }
  .fo-leg { display: flex; gap: 16px; }
  .fo-leg > span { display: flex; align-items: center; gap: 6px; }
  .fo-leg i { width: 14px; height: 3px; border-radius: 2px; }
  .fo-l1 { background: var(--tartan); } .fo-l2 { background: var(--action); }
  .fo-phrase { margin: 0; font-size: 15.5px; }
  .fo-t { list-style: none; margin: 4px 0 0; padding: 0; border-radius: 16px; background: var(--panel-2); }
  /* 3e colonne compressible : « record 3:10:00 » passe sur deux lignes plutôt que d'élargir la page à 360 px */
  .fo-t li { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, max-content); align-items: center; gap: 12px; min-height: 52px; padding: 0 14px; border-bottom: 1px solid var(--line); }
  .fo-t li > span:last-child { text-align: right; line-height: 1.25; }
  .fo-t li:last-child { border-bottom: 0; }
  .fo-t b { font-family: var(--f-data); font-size: 18px; font-variant-numeric: tabular-nums; }
</style>
