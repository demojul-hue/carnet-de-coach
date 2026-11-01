<script lang="ts">
  // Fiche « Suivi du cycle menstruel » ouverte depuis Moi : interrupteur et, une fois activé, la carte complète.
  import { portal } from '../portail';
  import CycleCarte from './CycleCarte.svelte';
  import { cycleActif, getCycle, setCycle } from '../cycle.svelte';

  let { today, close }: { today: number; close: () => void } = $props();
  let actif = $state(cycleActif());
  let box: HTMLElement | undefined = $state();
  $effect(() => { const prev = document.activeElement as HTMLElement | null; box?.focus({ preventScroll: true }); return () => prev?.focus?.({ preventScroll: true }); });
  function basculer() { actif = !actif; setCycle({ ...getCycle(), actif }); }
</script>

<svelte:window onkeydown={(e) => { if (e.key === 'Escape') close(); }} />
<div class="ac-layer" use:portal>
  <div class="ac-back" role="presentation" onclick={close}></div>
  <div class="ac-fiche cy-fiche" role="dialog" aria-modal="true" aria-labelledby="cy-ft" tabindex="-1" bind:this={box}>
    <button type="button" class="ac-x" aria-label="Fermer" onclick={close}>×</button>
    <h3 id="cy-ft">Suivi du cycle menstruel</h3>
    <button type="button" class="cy-sw" id="cySwitch" role="switch" aria-checked={actif} onclick={basculer}><span class="cy-k" aria-hidden="true"></span><span>{actif ? 'Activé : la carte est aussi sur la page Aujourd’hui' : 'Désactivé'}</span></button>
    {#if actif}<CycleCarte {today} />
    {:else}<p class="small"><span>Note tes règles et tes symptômes : Tempo prévoit les suivantes, place les jours difficiles de ton bilan et allège la séance dure du jour quand les symptômes sont forts.</span> <span>Les données restent sur ton téléphone.</span></p>{/if}
  </div>
</div>

<style>
  .cy-fiche { display: flex; flex-direction: column; gap: 12px; }
  .cy-fiche h3 { margin: 0 44px 0 0; }
  .cy-sw { display: flex; align-items: center; gap: 12px; min-height: 48px; border: 0; background: none; color: var(--ink); font: inherit; text-align: left; cursor: pointer; padding: 0; }
  .cy-k { flex: none; width: 46px; height: 28px; border-radius: 14px; background: var(--line-2); position: relative; transition: background .2s; }
  .cy-k::after { content: ''; position: absolute; top: 3px; left: 3px; width: 22px; height: 22px; border-radius: 50%; background: #fff; transition: transform .2s; }
  .cy-sw[aria-checked='true'] .cy-k { background: #D9577A; }
  .cy-sw[aria-checked='true'] .cy-k::after { transform: translateX(18px); }
  p { margin: 0; }
</style>
