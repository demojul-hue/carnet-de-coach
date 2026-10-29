<script lang="ts">
  // Choisir un objectif de progression (sans course) : ce que je sais courir aujourd'hui, mon objectif, mes séances par semaine.
  import { OBJECTIFS, planDebutant, type Kind, type Niveau, type Prog } from '../../core/beginner';
  import { portal } from '../portail';
  import { aujourdhui } from './store';

  let box: HTMLElement | undefined = $state();
  $effect(() => { const prev = document.activeElement as HTMLElement | null; box?.focus({ preventScroll: true }); return () => prev?.focus?.({ preventScroll: true }); });
  let { prog = null, close, save }: { prog?: Prog | null; close: () => void; save: (p: Prog) => void } = $props();
  let kind: Kind = $state(prog?.kind ?? '30min');
  let niveau: Niveau = $state(prog?.niveau ?? 0);
  let par: 2 | 3 = $state(prog?.parSemaine ?? 3);
  let prenom = $state(prog?.prenom ?? '');
  const NIV: Array<[Niveau, string]> = [[0, 'Moins d’1 minute'], [1, 'De 1 à 5 minutes'], [2, 'De 5 à 15 minutes'], [3, 'De 15 à 30 minutes'], [4, 'Plus de 30 minutes']];
  const KINDS = Object.keys(OBJECTIFS) as Kind[];
  const duree = (k: Kind) => planDebutant({ kind: k, niveau, parSemaine: par, debut: aujourdhui() }).semaines.length;
  const go = () => save({ kind, niveau, parSemaine: par, debut: aujourdhui(), repetes: [], ...(prenom.trim() ? { prenom: prenom.trim() } : {}) });
</script>

<svelte:window onkeydown={(e) => { if (e.key === 'Escape') close(); }} />
<div class="ac-layer" use:portal>
  <div class="ac-back" role="presentation" onclick={close}></div>
  <div class="ac-fiche db-sheet" role="dialog" aria-modal="true" aria-labelledby="db-dt" tabindex="-1" bind:this={box}>
    <button type="button" class="ac-x" aria-label="Fermer" onclick={close}>×</button>
    <h3 id="db-dt">Ton objectif</h3>
    <div class="db-grp" role="radiogroup" aria-label="Ton objectif">
      {#each KINDS as k}
        <button type="button" class="db-tile" role="radio" aria-checked={kind === k} class:on={kind === k} onclick={() => { kind = k; }}>
          <b>{OBJECTIFS[k].titre}</b>
          <span class="small muted">{k === 'forme' || k === 'regul' ? `Environ ${duree(k)} semaines, sans pression` : `Environ ${duree(k)} semaines`}</span>
        </button>
      {/each}
    </div>
    <h3>Aujourd’hui, je peux courir sans m’arrêter…</h3>
    <div class="db-grp" role="radiogroup" aria-label="Ce que je sais courir">
      {#each NIV as [n, l]}
        <button type="button" class="db-tile slim" role="radio" aria-checked={niveau === n} class:on={niveau === n} onclick={() => { niveau = n; }}><span>{l}</span></button>
      {/each}
    </div>
    <h3>Séances par semaine</h3>
    <div class="db-grp two" role="radiogroup" aria-label="Séances par semaine">
      <button type="button" class="db-tile slim" role="radio" aria-checked={par === 2} class:on={par === 2} onclick={() => { par = 2; }}><span>2 séances</span></button>
      <button type="button" class="db-tile slim" role="radio" aria-checked={par === 3} class:on={par === 3} onclick={() => { par = 3; }}><span>3 séances</span></button>
    </div>
    {#if !prog}
      <label class="db-name"><span class="small muted">Ton prénom (facultatif)</span><input type="text" bind:value={prenom} maxlength="40" autocomplete="given-name"></label>
    {/if}
    <button type="button" class="btn" onclick={go}>Créer mon plan</button>
    <p class="small muted"><span>Tu alternes marche et course, et tu avances d’un cran par semaine. C’est une règle de terrain, pas un seuil tiré d’une étude. Rien n’est décidé à ta place : tu peux refaire une semaine quand tu veux.</span></p>
  </div>
</div>
