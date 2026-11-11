<script lang="ts">
  // Cadre commun des séances guidées en plein écran (refonte Nuit, maquette « Séance en direct ») : barre du haut
  // (quitter, titre, réglage de la voix), segments de progression, contenu, bas d'écran pour l'action principale,
  // feuille « Quitter la séance ». Utilisé par la muscu (ui/muscu/Seance.svelte) et la course guidée (live/Course.svelte).
  import type { Snippet } from 'svelte';
  import { voixDispo, type Mode } from '../muscu/voix';

  interface Option { label: string; primaire?: boolean; fait: () => void }
  let { pre = 'live', titre, sous = '', segments = [], mode = null, changeMode = () => {}, quitte, quitter = false, options = [], corps, bas, aria = 'Séance guidée' }: {
    pre?: string; titre: string; sous?: string; segments?: { e: 'fait' | 'cur' | 'a'; c?: string }[]; mode?: Mode | null; changeMode?: () => void;
    quitte: () => void; quitter?: boolean; options?: Option[]; corps: Snippet; bas: Snippet; aria?: string;
  } = $props();
  const NOM: Record<Mode, string> = { complet: 'Voix complète', essentiel: 'Voix essentielle', bips: 'Bips seulement' };
</script>

<div class="live {pre}" role="dialog" aria-modal="true" aria-label={aria}>
  <header class="live-top {pre}-top">
    <button type="button" class="live-ico {pre}-ico" aria-label="Quitter la séance" onclick={quitte}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
    <div class="live-titre {pre}-titre"><b>{titre}</b>{#if sous}<span class="small">{sous}</span>{/if}</div>
    {#if mode && voixDispo()}
      <button type="button" class="live-ico live-voix {pre}-voix" aria-label={NOM[mode]} data-mode={mode} onclick={changeMode}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M4 9v6h4l5 4V5L8 9z" />{#if mode === 'bips'}<path d="m17 9 4 6M21 9l-4 6" />{:else}<path d="M16 9a4 4 0 0 1 0 6" />{#if mode === 'complet'}<path d="M18.5 6.5a8 8 0 0 1 0 11" />{/if}{/if}
        </svg>
      </button>
    {:else}<span></span>{/if}
  </header>
  {#if segments.length}<div class="live-segs" aria-hidden="true">{#each segments as s, i (i)}<i data-e={s.e} style={s.c ? `--c:${s.c}` : ''}></i>{/each}</div>{/if}
  <main class="live-corps {pre}-corps">{@render corps()}</main>
  <footer class="live-bas {pre}-bas">{@render bas()}</footer>
  {#if quitter}
    <div class="live-quit {pre}-quit" role="alertdialog" aria-modal="true" aria-label="Quitter la séance">
      <p><b>Quitter la séance ?</b></p>
      {#each options as o (o.label)}<button type="button" class="btn" class:ghost={!o.primaire} onclick={o.fait}>{o.label}</button>{/each}
    </div>
  {/if}
</div>

<style>
  .live { position: fixed; inset: 0; z-index: 90; display: flex; flex-direction: column; background: var(--paper); color: var(--ink); padding: env(safe-area-inset-top) 0 env(safe-area-inset-bottom); }
  :global(body.live-ouvert) { overflow: hidden; }
  .live-top { display: grid; grid-template-columns: 48px 1fr 48px; align-items: center; gap: 4px; padding: 8px 10px 6px; }
  .live-titre { display: flex; flex-direction: column; align-items: center; min-width: 0; text-align: center; }
  .live-titre b { font-size: 16px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; }
  .live-titre .small { color: var(--ink-2); }
  .live-ico { width: 44px; height: 44px; border-radius: 50%; border: 0; background: var(--panel-2); color: var(--ink); display: grid; place-items: center; cursor: pointer; }
  .live-segs { display: flex; gap: 4px; padding: 0 16px; }
  .live-segs i { flex: 1; height: 4px; border-radius: 2px; background: var(--line-2); }
  .live-segs i[data-e='fait'] { background: var(--c, var(--grass)); opacity: 0.55; }
  .live-segs i[data-e='cur'] { background: var(--c, var(--action)); }
  .live-corps { flex: 1; overflow-y: auto; padding: 16px; }
  .live-bas { padding: 10px 16px 14px; display: flex; flex-direction: column; gap: 10px; max-width: 592px; width: 100%; margin: 0 auto; box-sizing: border-box; }
  .live-quit { position: absolute; inset: auto 0 0 0; background: var(--panel); border-top: 1px solid var(--line); border-radius: 24px 24px 0 0; padding: 18px 16px calc(18px + env(safe-area-inset-bottom)); display: flex; flex-direction: column; gap: 10px; box-shadow: 0 -10px 40px rgba(0, 0, 0, 0.3); }
  .live-quit p { margin: 0; }
  .live-quit .btn { align-self: stretch; min-height: 48px; }
</style>
