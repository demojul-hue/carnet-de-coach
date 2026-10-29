<script lang="ts">
  // Fiche courte d'une case : ce que ça dit, ce que tu peux faire, un lien vers le détail et les sources.
  import { cite } from '../../core/sources';
  import type { Case } from '../../core/accueil';
  import { selectTab } from '../render';

  let { c, close }: { c: Case; close: () => void } = $props();
  let box: HTMLElement | undefined = $state();

  $effect(() => {
    const prev = document.activeElement as HTMLElement | null;
    box?.focus({ preventScroll: true });
    return () => prev?.focus?.({ preventScroll: true });
  });

  function detail() {
    const id = c.detail;
    close(); selectTab('details');
    requestAnimationFrame(() => {
      const el = document.getElementById(id); if (!el) { window.scrollTo({ top: 0 }); return; }
      el.scrollIntoView({ block: 'center' }); el.classList.add('ac-flash'); setTimeout(() => el.classList.remove('ac-flash'), 1800);
    });
  }
</script>

<div class="ac-back" role="presentation" onclick={close}></div>
<div class="ac-fiche" role="dialog" aria-modal="true" aria-labelledby="ac-ft" tabindex="-1" bind:this={box}
     onkeydown={(e) => { if (e.key === 'Escape') close(); }}
     onclick={(e) => { if ((e.target as HTMLElement).closest('a[data-src]')) close(); }}>
  <div class="ac-fh">
    <span class="ac-dot" data-etat={c.etat}></span>
    <h3 id="ac-ft">{c.titre}</h3>
    <b class="ac-fv">{c.valeur}</b>
    <button type="button" class="ac-x" aria-label="Fermer" onclick={close}>×</button>
  </div>
  <p><b>Ce que ça dit.</b> <span>{c.dit}</span></p>
  <p><b>Ce que tu peux faire.</b> <span>{c.conseil}</span></p>
  {#if c.estime}<p class="small muted"><span>Seuil estimé par le carnet, pas une valeur publiée.</span></p>{/if}
  <p class="small muted"><span>Sources</span> {@html cite(...c.src)}</p>
  <button type="button" class="btn sm" onclick={detail}>Voir le détail</button>
</div>
