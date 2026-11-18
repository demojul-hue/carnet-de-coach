<script lang="ts">
  import { untrack } from 'svelte';
  // Progrès › Allures (style « Piste ») : les cinq allures d'entraînement de Daniels et les cinq zones cardiaques,
  // rien d'autre. Le détail (seuils, VMA, vitesse critique…) reste derrière « Toutes les statistiques ».
  import { cite } from '../../core/sources';
  import { fP } from '../../core/util';

  type A = { paces?: { E: [number, number]; M: number; T: number; I: number; R: number } | null; zoneBpm?: number[]; hrMax?: number | null };
  let { A, detail = false, basculer = () => false }: { A: A; detail?: boolean; basculer?: () => boolean } = $props();
  const P = $derived(A.paces || null);
  const allures = $derived(P ? [
    { k: 'E', nom: 'Facile', v: `${fP(P.E[0])}–${fP(P.E[1])}`, dit: 'Footings et sortie longue', c: 'var(--s-facile)' },
    { k: 'M', nom: 'Marathon', v: fP(P.M), dit: 'Blocs longs à allure course', c: 'var(--s-longue)' },
    { k: 'T', nom: 'Seuil', v: fP(P.T), dit: 'Tempo, fractions de 5 à 10 min', c: 'var(--s-seuil)' },
    { k: 'I', nom: 'VMA', v: fP(P.I), dit: 'Fractions de 3 à 5 min', c: 'var(--s-vo2)' },
    { k: 'R', nom: 'Vitesse', v: fP(P.R), dit: '200 à 400 m, récup complète', c: 'var(--action)' },
  ] : []);
  const zones = $derived.by(() => {
    const b = A.zoneBpm, m = A.hrMax; if (!b || b.length < 4 || !m) return [];
    const bornes = [null, ...b, m];
    return ['Z1', 'Z2', 'Z3', 'Z4', 'Z5'].map((z, i) => ({ z, de: bornes[i], a: i < 4 ? b[i] - 1 : m, c: `var(--z${i + 1})` }));
  });
  let ouvert = $state(untrack(() => detail));
  const toutes = () => { ouvert = basculer(); };
</script>

{#if allures.length}
  <div class="card al">
    <div class="al-tete"><span class="small muted">Tes allures</span><span class="small muted">/km</span></div>
    <ul class="al-l">
      {#each allures as x (x.k)}
        <li><i style="background:{x.c}" aria-hidden="true"></i><span class="al-n"><b>{x.nom}</b><span class="small muted">{x.dit}</span></span><b class="al-v">{x.v}</b></li>
      {/each}
    </ul>
    <p class="small muted"><span>Calculées à partir de ton niveau (VDOT).</span> {@html cite('daniels')}</p>
  </div>
{/if}
{#if zones.length}
  <div class="card al">
    <div class="al-tete"><span class="small muted">Tes zones cardiaques</span><span class="small muted">bpm</span></div>
    <ul class="al-l">
      {#each zones as x (x.z)}
        <li><i style="background:{x.c}" aria-hidden="true"></i><span class="al-n"><b>{x.z}</b></span><b class="al-v">{x.de == null ? `< ${x.a + 1}` : `${x.de}–${x.a}`}</b></li>
      {/each}
    </ul>
    <p class="small muted"><span>En pourcentage de ta FC max.</span> {@html cite('seiler2010')}</p>
  </div>
{/if}
<button type="button" class="al-toutes" aria-expanded={ouvert} onclick={toutes}>{ouvert ? 'Masquer le détail' : 'Afficher le détail'}</button>

<style>
  .al { display: flex; flex-direction: column; gap: 6px; }
  .al-tete { display: flex; justify-content: space-between; }
  .al-l { list-style: none; margin: 0; padding: 0; }
  .al-l li { display: grid; grid-template-columns: 4px 1fr auto; align-items: center; gap: 14px; min-height: 58px; border-bottom: 1px solid var(--line); }
  .al-l li:last-child { border-bottom: 0; }
  .al-l i { width: 4px; height: 30px; border-radius: 2px; }
  .al-n { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
  .al-n b { font-size: 16px; font-weight: 600; }
  .al-v { font-family: var(--f-data); font-size: 19px; font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .al-toutes { align-self: center; min-height: 44px; padding: 0 12px; border: 0; background: none; color: var(--muted, var(--ink-2)); font: 500 14px var(--f-body); cursor: pointer; }
</style>
