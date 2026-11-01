<script lang="ts">
  // Fiche d'une case : la valeur, sa courbe, une phrase, un conseil et le détail en un appui. Montée dans <body> pour rester
  // collée à l'écran quelle que soit la page qui la porte.
  import { cite } from '../../core/sources';
  import type { Case } from '../../core/accueil';
  import { selectTab } from '../render';
  import { spark } from './spark';

  let { c, serie = null, close }: { c: Case; serie?: number[] | null; close: () => void } = $props();
  let box: HTMLElement | undefined = $state();

  function portal(node: HTMLElement) { document.body.appendChild(node); return { destroy() { node.remove(); } }; }

  $effect(() => {
    const prev = document.activeElement as HTMLElement | null;
    box?.focus({ preventScroll: true });
    return () => prev?.focus?.({ preventScroll: true });
  });

  function detail() {
    const id = c.detail;
    close(); selectTab(id === 'sport-top' ? 'sport' : 'details');
    requestAnimationFrame(() => {
      const el = document.getElementById(id); if (!el) { window.scrollTo({ top: 0 }); return; }
      el.scrollIntoView({ block: 'center' }); el.classList.add('ac-flash'); setTimeout(() => el.classList.remove('ac-flash'), 1800);
    });
  }
</script>

<div class="ac-layer" use:portal>
  <div class="ac-back" role="presentation" onclick={close}></div>
  <div class="ac-fiche" role="dialog" aria-modal="true" aria-labelledby="ac-ft" tabindex="-1" bind:this={box}
       onkeydown={(e) => { if (e.key === 'Escape') close(); }}
       onclick={(e) => { if ((e.target as HTMLElement).closest('a[data-src]')) close(); }}>
    <button type="button" class="ac-x" aria-label="Fermer" onclick={close}>×</button>
    <p class="ac-ft"><span class="ac-dot" data-etat={c.etat} aria-hidden="true"></span><span id="ac-ft">{c.titre}</span></p>
    <p class="ac-fv">{c.valeur}</p>
    {#if serie}<div class="ac-fs">{@html spark(serie, c.etat, 280, 64)}</div>{/if}
    <p class="ac-fd"><span>{c.dit}</span></p>
    <p class="ac-fc"><span>{c.conseil}</span></p>
    <button type="button" class="btn" onclick={detail}>Voir le détail</button>
    <p class="small muted ac-src">{#if c.estime}<span>Seuil estimé par Tempo, pas une valeur publiée.</span> {/if}<span>Sources</span> {@html cite(...c.src)}</p>
  </div>
</div>
