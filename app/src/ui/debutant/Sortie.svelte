<script lang="ts">
  // Noter une sortie : la date, la durée, comment c'était.
  import { untrack } from 'svelte';
  import { portal } from '../portail';
  import { addSortie, aujourdhui } from './store';
  import { fete } from '../fete';

  let box: HTMLElement | undefined = $state();
  $effect(() => { const prev = document.activeElement as HTMLElement | null; box?.focus({ preventScroll: true }); return () => prev?.focus?.({ preventScroll: true }); });
  let { minutes = 20, km: km0 = null, close }: { minutes?: number; km?: number | null; close: () => void } = $props();
  let date = $state(aujourdhui());
  let min = $state(minutes);
  let rpe: number | null = $state(null);
  let km: number | null = $state(untrack(() => km0));
  let err = $state('');
  const RESS: Array<[number, string]> = [[3, 'Facile'], [5, 'Correct'], [7, 'Dur'], [9, 'Très dur']];
  function enregistrer() {
    if (!date || date > aujourdhui()) { err = 'Choisis une date qui n’est pas dans le futur.'; return; }
    if (!Number.isFinite(min) || min < 1 || min > 300) { err = 'Indique la durée en minutes, entre 1 et 300.'; return; }
    if (km != null && (km as unknown) !== '' && (!Number.isFinite(+km) || +km <= 0 || +km > 60)) { err = 'La distance doit être entre 0,1 et 60 km (ou laisse vide).'; return; }
    addSortie({ date, min: Math.round(min), rpe, km: km != null && (km as unknown) !== '' ? Math.round(+km * 100) / 100 : null });
    fete();
    close();
  }
</script>

<svelte:window onkeydown={(e) => { if (e.key === 'Escape') close(); }} />
<div class="ac-layer" use:portal>
  <div class="ac-back" role="presentation" onclick={close}></div>
  <div class="ac-fiche db-sheet" role="dialog" aria-modal="true" aria-labelledby="db-st" tabindex="-1" bind:this={box}>
    <button type="button" class="ac-x" aria-label="Fermer" onclick={close}>×</button>
    <h3 id="db-st">J’ai couru</h3>
    <label class="db-f"><span class="small muted">Date</span><input id="sDate" type="date" bind:value={date} max={aujourdhui()}></label>
    <label class="db-f"><span class="small muted">Durée (minutes)</span><input id="sMin" type="number" inputmode="numeric" min="1" max="300" bind:value={min}></label>
    <label class="db-f"><span class="small muted">Distance en km (facultatif)</span><input id="sKm" type="number" inputmode="decimal" min="0.1" max="60" step="0.1" bind:value={km} placeholder="ex. 3,5"></label>
    <div class="db-f"><span class="small muted">C’était comment ?</span>
      <div class="db-grp four" role="radiogroup" aria-label="Ressenti">
        {#each RESS as [v, l]}<button type="button" class="db-tile slim" role="radio" aria-checked={rpe === v} class:on={rpe === v} onclick={() => { rpe = rpe === v ? null : v; }}><span>{l}</span></button>{/each}
      </div>
    </div>
    {#if err}<p class="err"><span>{err}</span></p>{/if}
    <button type="button" class="btn" id="sSave" onclick={enregistrer}>Enregistrer</button>
  </div>
</div>
