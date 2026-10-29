<script lang="ts">
  // La séance du jour du plan débutant : titre, durée, barre marche/course, consigne, et « J'ai couru ».
  import { consigne, RESSENTI } from '../../core/beginner';
  import type { Suivi } from '../../core/suivi';
  import { LANG, LOCS } from '../../core/util';
  import { barreSeance } from './barre';
  import Sortie from './Sortie.svelte';

  let { s }: { s: Suivi } = $props();
  let sortie = $state(false);
  const jour = (j: number) => new Date(Date.UTC(2024, 0, 1 + j)).toLocaleDateString(LOCS[LANG], { weekday: 'long', timeZone: 'UTC' });
  const carte = $derived(s.aujourdhui ?? s.prochaine?.seance ?? null);
  const quand = $derived(s.aujourdhui ? null : carte ? jour(carte.jour) : null);
</script>

{#if carte}
  <div class="card db-seance">
    <p class="db-q">{#if quand}<span translate="no">{quand}</span>{:else}<span>Aujourd’hui</span>{/if}</p>
    <p class="db-t"><span>{carte.titre}</span></p>
    <p class="db-min"><b>{carte.minutes}</b> <span>min</span></p>
    {@html barreSeance(carte)}
    <p class="db-c"><span>{consigne(carte)}</span></p>
    <p class="small muted"><span>{RESSENTI}</span></p>
    {#if s.faiteAujourdhui}<p class="db-ok"><span>Séance faite</span></p>{:else}<button type="button" class="btn" id="jaiCouru" onclick={() => { sortie = true; }}>J’ai couru</button>{/if}
  </div>
{:else}
  <div class="card db-seance"><p class="db-t"><span>{s.fini ? 'Ton plan est terminé.' : 'Pas d’autre séance cette semaine.'}</span></p>
    {#if !s.fini}<button type="button" class="btn ghost" id="jaiCouru" onclick={() => { sortie = true; }}>J’ai couru</button>{/if}</div>
{/if}
{#if sortie}<Sortie minutes={carte?.minutes ?? 20} close={() => { sortie = false; }} />{/if}
