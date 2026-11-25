<script lang="ts">
  // Choisir un objectif de progression (sans course) : ce que je sais courir aujourd'hui, mon objectif, mes séances par semaine.
  import { OBJECTIFS, JOURS, joursValides, planDebutant, type Kind, type Niveau, type Prog } from '../../core/beginner';
  import { cite } from '../../core/sources';
  import { portal } from '../portail';
  import { aujourdhui } from './store';
  import { distanceLibre } from '../../core/distances';

  let box: HTMLElement | undefined = $state();
  $effect(() => { const prev = document.activeElement as HTMLElement | null; box?.focus({ preventScroll: true }); return () => prev?.focus?.({ preventScroll: true }); });
  let { prog = null, remplace = false, close, save }: { prog?: Prog | null; remplace?: boolean; close: () => void; save: (p: Prog) => void } = $props();
  let kind: Kind = $state(prog?.kind ?? '30min');
  let kmTxt = $state(prog?.km ? String(prog.km).replace('.', ',') : '15'); // objectif sur une distance libre
  const kmV = $derived(distanceLibre(kmTxt) ? distanceLibre(kmTxt)! / 1000 : null);
  let niveau: Niveau = $state(prog?.niveau ?? 0);
  let par: 2 | 3 = $state(prog?.parSemaine ?? 3);
  let prenom = $state(prog?.prenom ?? '');
  let jours: number[] = $state(prog?.jours ? [...prog.jours] : [...JOURS[prog?.parSemaine ?? 3]]);
  const NOMS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  const ok = $derived(kind === 'dist' && !kmV ? null : joursValides(jours, par));
  function basculer(j: number) { jours = jours.includes(j) ? jours.filter((x) => x !== j) : [...jours, j].sort((a, b) => a - b); }
  $effect(() => { if (jours.length > par) jours = jours.slice(-par).sort((a, b) => a - b); });
  const NIV: Array<[Niveau, string]> = [[0, 'Moins d’1 minute'], [1, 'De 1 à 5 minutes'], [2, 'De 5 à 15 minutes'], [3, 'De 15 à 30 minutes'], [4, 'Plus de 30 minutes']];
  const KINDS = (Object.keys(OBJECTIFS) as Kind[]).filter((k) => k !== 'dist');
  const duree = (k: Kind) => planDebutant({ kind: k, niveau, parSemaine: par, debut: aujourdhui() }).semaines.length;
  const go = () => { if (!ok) return; save({ kind, ...(kind === 'dist' ? { km: kmV! } : {}), niveau, parSemaine: par, debut: aujourdhui(), repetes: [], jours: ok, ...(prenom.trim() ? { prenom: prenom.trim() } : {}) }); };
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
      <div class="db-tile db-libre" class:on={kind === 'dist'}>
        <button type="button" role="radio" aria-checked={kind === 'dist'} id="dbAutre" onclick={() => { kind = 'dist'; }}><b>Autre distance</b></button>
        {#if kind === 'dist'}<label class="db-km"><input id="dbKm" inputmode="decimal" bind:value={kmTxt} aria-label="Distance en km"><span>km</span></label>{/if}
      </div>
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
    <h3>Tes jours</h3>
    <div class="db-jours" role="group" aria-label="Jours de séance">
      {#each NOMS as n, j (j)}<button type="button" class="db-jour" data-jour={j} aria-pressed={jours.includes(j)} onclick={() => basculer(j)}>{n}</button>{/each}
    </div>
    {#if !ok}<p class="small err-soft"><span>{jours.length !== par ? `Choisis ${par} jours.` : 'Garde au moins un jour de repos entre deux séances (dimanche puis lundi compte aussi).'}</span></p>{/if}
    {#if !prog}
      <label class="db-name"><span class="small muted">Ton prénom (facultatif)</span><input type="text" bind:value={prenom} maxlength="40" autocomplete="given-name"></label>
    {/if}
    {#if remplace}<p class="small db-remplace"><span>Ce plan remplace ta course au plan. Elle revient si tu retires cet objectif.</span></p>{/if}
    <button type="button" class="btn" id="dbGo" disabled={!ok} onclick={go}>Créer mon plan</button>
    <p class="small muted"><span>Tu alternes marche et course, et tu avances d’un cran par semaine, avec une semaine plus légère toutes les quatre.</span> {@html cite('ooms2013', 'buist2008', 'nielsen2014')} <span>Le rythme exact (un cran par semaine) reste une règle de terrain. Rien n’est décidé à ta place : tu peux refaire une semaine quand tu veux.</span></p>
   </div>
</div>

<style>
  .db-jours { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; }
  .db-jour { min-height: 44px; border-radius: 10px; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); font: 600 13px var(--f-body); padding: 0; cursor: pointer; touch-action: manipulation; }
  .db-jour[aria-pressed='true'] { background: var(--ink); color: var(--paper); border-color: var(--ink); }
  .err-soft { color: var(--amber); margin: 0; }
  .db-libre { display: flex; align-items: center; gap: 10px; }
  .db-libre > button { flex: 1; min-height: 44px; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; padding: 0; }
  .db-km { display: flex; align-items: center; gap: 6px; }
  .db-km input { width: 84px; min-height: 44px; border-radius: 12px; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); text-align: center; font: 700 17px var(--f-data); }
</style>
