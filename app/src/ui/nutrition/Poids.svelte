<script lang="ts">
  // Poids de forme : l'athlète choisit son poids cible ; les portions des jours faciles diminuent un peu, la
  // projection montre la date estimée, chaque pesée la recale, « Objectif atteint » remet le plan normal.
  import { attendu, projection, verifier, zoneOMS, RYTHME, type Rythme } from '../../core/poids.ts';
  import { cite } from '../../core/sources';
  import { LANG, LOCS, nf1 } from '../../core/util';
  import { getAnswers } from '../bilan';
  import { getPoids, onNutri, poidsActuel, setPoids } from '../nutrition';

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let { A }: { A: any } = $props();
  let data = $state(getPoids());
  $effect(() => onNutri(() => { data = getPoids(); }));
  const lc = (LOCS as Record<string, string>)[LANG] || 'fr-BE';
  const fd = (t: number) => new Date(t).toLocaleDateString(lc, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const today = () => new Date().toISOString().slice(0, 10);
  const kgNow = $derived(poidsActuel(A));
  const taille = $derived(+(A?.p?.height) || 0);
  const oms = $derived(zoneOMS(taille));

  let cible = $state(''); let rythme: Rythme = $state('doux'); let pesee = $state(''); let fini = $state(false);
  const num = (s: string) => +String(s).replace(',', '.');
  const check = $derived(cible ? verifier(num(cible), kgNow, taille, getAnswers() as Record<string, unknown>) : null);
  function commencer() {
    if (!check || check.refus.length) return;
    setPoids({ ...data, obj: { cible: num(cible), depart: kgNow, debut: today(), rythme }, atteint: null });
  }
  function peser() {
    const kg = num(pesee); if (!(kg > 30 && kg < 250)) return;
    const pes = [...data.pesees.filter((p) => p.date !== today()), { date: today(), kg }].sort((a, b) => a.date.localeCompare(b.date)).slice(-120);
    setPoids({ ...data, pesees: pes }); pesee = '';
  }
  function atteint() { setPoids({ ...data, obj: null, atteint: today() }); fini = true; }

  const proj = $derived(data.obj ? projection(data.obj, data.pesees) : null);
  const arrive = $derived(!!data.obj && kgNow <= data.obj.cible);
  // graphique : pesées et projection, du début de l'objectif à la date estimée
  const W = 320, H = 170, M = { l: 34, r: 10, t: 12, b: 24 };
  const chart = $derived.by(() => {
    const o = data.obj; if (!o || !proj) return null;
    const t0 = Date.parse(o.debut + 'T00:00:00Z');
    const pes = data.pesees.filter((p) => Date.parse(p.date + 'T00:00:00Z') >= t0 - 7 * 864e5).map((p) => ({ t: Date.parse(p.date + 'T00:00:00Z'), kg: p.kg }));
    const tEnd = Math.max(proj.pts[proj.pts.length - 1].t, ...pes.map((p) => p.t), t0 + 28 * 864e5);
    const kgs = [o.cible, o.depart, ...pes.map((p) => p.kg), ...proj.pts.map((p) => p.kg)];
    const lo = Math.floor(Math.min(...kgs) - 1), hi = Math.ceil(Math.max(...kgs) + 1);
    const x = (t: number) => M.l + ((t - t0) / Math.max(1, tEnd - t0)) * (W - M.l - M.r);
    const y = (kg: number) => M.t + ((hi - kg) / Math.max(1, hi - lo)) * (H - M.t - M.b);
    const plan = Array.from({ length: 30 }, (_, i) => t0 + (i / 29) * (tEnd - t0)).map((t) => `${x(t).toFixed(1)},${y(attendu(o, t)).toFixed(1)}`).join(' ');
    const recale = proj.pts.map((p) => `${x(p.t).toFixed(1)},${y(p.kg).toFixed(1)}`).join(' ');
    return { x, y, lo, hi, plan, recale, pes, t0, tEnd, yC: y(o.cible) };
  });
  const parSem = $derived(data.obj ? kgNow * RYTHME[data.obj.rythme] : 0);
</script>

<div class="card nu-poids">
  {#if fini}
    <h3>Bravo, objectif atteint</h3>
    <p><span>Ton plan alimentaire est revenu à la normale : les portions suivent de nouveau seulement tes séances.</span> <span>Continue à te peser de temps en temps, sans obsession.</span></p>
  {/if}
  {#if !data.obj}
    <h3>Viser mon poids de forme</h3>
    <p class="small"><span>Tu choisis ton poids cible. Les portions des jours de repos et des jours faciles diminuent un peu, les protéines montent pour garder le muscle.</span> <span>Rien ne change les jours de séance dure, de sortie longue, d’affûtage ou de course.</span></p>
    <div class="nu-form">
      <label><span class="small muted">Poids actuel</span><b class="mono">{nf1.format(kgNow)} kg</b></label>
      <label><span class="small muted">Poids cible (kg)</span><input type="text" inputmode="decimal" bind:value={cible} placeholder={nf1.format(Math.round(kgNow * 0.96 * 2) / 2)} /></label>
    </div>
    {#if oms}<p class="small nu-oms"><span>{`Repère santé de l’OMS pour ta taille : ${nf1.format(oms[0])} à ${nf1.format(oms[1])} kg (IMC 18,5 à 25).`}</span> <span>C’est un repère de santé, pas un poids de performance : l’IMC ne distingue pas le muscle de la graisse.</span>{@html cite('who2000')}</p>{/if}
    <div class="nu-rythme" role="group" aria-label="Rythme">
      <button type="button" aria-pressed={rythme === 'doux'} onclick={() => (rythme = 'doux')}><b>Doux</b><span class="small muted">{`≈ ${nf1.format(kgNow * RYTHME.doux)} kg par semaine`}</span></button>
      <button type="button" aria-pressed={rythme === 'normal'} onclick={() => (rythme = 'normal')}><b>Normal</b><span class="small muted">{`≈ ${nf1.format(kgNow * RYTHME.normal)} kg par semaine`}</span></button>
    </div>
    {#if check}
      {#each check.refus as t (t)}<p class="err"><span>{t}</span></p>{/each}
      {#each check.avert as t (t)}<p class="small nu-note"><span>{t}</span></p>{/each}
    {/if}
    <button type="button" class="btn" id="poidsGo" disabled={!check || check.refus.length > 0} onclick={commencer}>Viser ce poids</button>
    <p class="small muted"><span>Au plus 0,5 % de ton poids par semaine : plus vite, les sportifs perdent du muscle et de la force.</span>{@html cite('garthe2011')} <span>Si tu te sens fatigué, souvent malade ou que tes séances se dégradent, arrête : c’est un signe de manque d’énergie.</span>{@html cite('mountjoy2023')}</p>
  {:else}
    <h3>Poids de forme</h3>
    <div class="nu-kpis">
      <div><span class="small muted">Aujourd’hui</span><b>{nf1.format(kgNow)} kg</b></div>
      <div><span class="small muted">Objectif</span><b>{nf1.format(data.obj.cible)} kg</b></div>
      <div><span class="small muted">Date estimée</span><b class="nu-date">{arrive ? '✓' : proj && proj.fin ? fd(proj.fin) : '—'}</b></div>
    </div>
    {#if chart}
      <svg class="nu-chart" viewBox="0 0 {W} {H}" role="img" aria-label="Évolution estimée du poids jusqu’à l’objectif">
        {#each [chart.lo, (chart.lo + chart.hi) / 2, chart.hi] as v (v)}<text x={M.l - 4} y={chart.y(v) + 4} text-anchor="end" class="ax">{nf1.format(v)}</text><line x1={M.l} x2={W - M.r} y1={chart.y(v)} y2={chart.y(v)} class="grid" />{/each}
        <line x1={M.l} x2={W - M.r} y1={chart.yC} y2={chart.yC} class="cible" />
        <polyline points={chart.plan} class="plan" />
        <polyline points={chart.recale} class="recale" />
        {#each chart.pes as p (p.t)}<circle cx={chart.x(p.t)} cy={chart.y(p.kg)} r="3.5" class="pt" />{/each}
        <text x={M.l} y={H - 6} class="ax">{fd(chart.t0)}</text><text x={W - M.r} y={H - 6} text-anchor="end" class="ax">{fd(chart.tEnd)}</text>
      </svg>
      <p class="small muted nu-leg"><span><i class="l1"></i> Prévu au départ</span> <span><i class="l2"></i> Recalé sur ta dernière pesée</span> <span><i class="l3"></i> Tes pesées</span></p>
    {/if}
    <p class="small"><span>{`Rythme ${data.obj.rythme === 'doux' ? 'doux' : 'normal'} : environ ${nf1.format(parSem)} kg par semaine.`}</span> <span>Estimation : la perte ralentit avec le temps et varie d’une personne à l’autre ; chaque pesée recale la courbe.</span>{@html cite('hall2011')}</p>
    <div class="nu-form">
      <label><span class="small muted">Ma pesée du jour (kg)</span><input type="text" inputmode="decimal" bind:value={pesee} placeholder={nf1.format(kgNow)} /></label>
      <button type="button" class="btn ghost" id="poidsPese" onclick={peser}>Enregistrer</button>
    </div>
    <p class="small muted"><span>Pèse-toi une fois par semaine, le matin à jeun : le poids varie d’un jour à l’autre avec l’eau et les glucides.</span></p>
    <button type="button" class="btn" id="poidsAtteint" class:nu-hl={arrive} onclick={atteint}>Objectif atteint</button>
    {#if arrive}<p class="small nu-note"><span>Tu as atteint ton poids cible : touche « Objectif atteint » pour revenir au plan alimentaire normal.</span></p>{/if}
  {/if}
</div>

<style>
  .nu-poids { display: flex; flex-direction: column; gap: 10px; }
  .nu-poids h3, .nu-poids p { margin: 0; }
  .nu-rythme { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .nu-rythme button { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; min-height: 56px; padding: 8px 12px; border-radius: 12px; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); font: inherit; text-align: left; cursor: pointer; }
  .nu-rythme button[aria-pressed='true'] { border-color: var(--tartan); box-shadow: inset 0 0 0 1px var(--tartan); }
  .nu-chart { width: 100%; height: auto; display: block; }
  .nu-chart .ax { font: 10px var(--f-data); fill: var(--ink-2); }
  .nu-chart .grid { stroke: var(--line); }
  .nu-chart .cible { stroke: var(--grass); stroke-dasharray: 4 3; }
  .nu-chart .plan { fill: none; stroke: var(--ink-2); stroke-dasharray: 3 3; stroke-width: 1.5; }
  .nu-chart .recale { fill: none; stroke: var(--tartan); stroke-width: 2.5; }
  .nu-chart .pt { fill: var(--cobalt); stroke: var(--panel); stroke-width: 1.5; }
  .nu-leg { display: flex; flex-wrap: wrap; gap: 4px 12px; }
  .nu-leg i { display: inline-block; width: 14px; height: 3px; vertical-align: middle; margin-right: 4px; }
  .nu-leg .l1 { background: var(--ink-2); } .nu-leg .l2 { background: var(--tartan); } .nu-leg .l3 { background: var(--cobalt); height: 8px; width: 8px; border-radius: 50%; }
  .nu-oms { padding: 8px 12px; border-radius: 10px; background: color-mix(in srgb, var(--grass) 8%, var(--panel)); }
  .nu-date { font-size: 15px !important; }
  .nu-hl { box-shadow: 0 0 0 3px color-mix(in srgb, var(--grass) 50%, transparent); }
  .nu-note { padding: 8px 12px; border-radius: 10px; background: color-mix(in srgb, var(--tartan) 8%, var(--panel)); }
  .nu-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; align-items: end; }
  .nu-form label { display: flex; flex-direction: column; gap: 4px; }
  .nu-form input { font: inherit; font-size: 16px; min-height: 44px; padding: 8px 12px; border: 1px solid var(--line-2); border-radius: 12px; background: var(--panel); color: var(--ink); width: 100%; box-sizing: border-box; }
  .nu-kpis { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
  .nu-kpis > div { display: flex; flex-direction: column; padding: 10px 12px; border-radius: 12px; background: var(--panel-2); min-width: 0; }
  .nu-kpis b { font-family: var(--f-data); font-size: 19px; }
</style>
