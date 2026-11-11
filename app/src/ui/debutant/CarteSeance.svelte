<script lang="ts">
  // La séance du jour du plan débutant : titre, durée, barre marche/course, consigne, et « J'ai couru ».
  import { consigne, RESSENTI } from '../../core/beginner';
  import type { Suivi } from '../../core/suivi';
  import { LANG, LOCS } from '../../core/util';
  import { barreSeance } from './barre';
  import Sortie from './Sortie.svelte';
  import { onMount } from 'svelte';
  import { lancerCourse } from '../live/live';
  import { depuisBlocs } from '../../core/guide';

  let { s }: { s: Suivi } = $props();
  let sortie = $state(false), kmGuide: number | null = $state(null), minGuide: number | null = $state(null);
  // fin de la course guidée : le formulaire « J'ai couru » s'ouvre, déjà rempli avec la durée et la distance
  const noter = (r: { min: number; km: number | null }) => { minGuide = r.min; kmGuide = r.km; sortie = true; };
  onMount(() => { const f = (e: Event) => noter((e as CustomEvent).detail); addEventListener('debutant:noter', f); return () => removeEventListener('debutant:noter', f); });
  const guider = () => { if (carte) lancerCourse(carte.titre, depuisBlocs(carte.blocs), { debutant: true, fin: (r) => { if (r) noter(r); } }); };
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
    {#if s.faiteAujourdhui}<p class="db-ok"><span>Séance faite</span></p>{:else}
      <div class="db-actions">
        {#if s.aujourdhui}<button type="button" class="btn" id="dbGuide" onclick={guider}>C’est parti, la voix te guide</button>{/if}
        <button type="button" class="btn" class:ghost={!!s.aujourdhui} id="jaiCouru" onclick={() => { minGuide = null; kmGuide = null; sortie = true; }}>J’ai couru</button>
      </div>{/if}
  </div>
{:else}
  <div class="card db-seance"><p class="db-t"><span>{s.fini ? 'Ton plan est terminé.' : 'Pas d’autre séance cette semaine.'}</span></p>
    {#if !s.fini}<button type="button" class="btn ghost" id="jaiCouru" onclick={() => { sortie = true; }}>J’ai couru</button>{/if}</div>
{/if}
{#if sortie}<Sortie minutes={minGuide ?? carte?.minutes ?? 20} km={kmGuide} close={() => { sortie = false; }} />{/if}

<style>
  .db-actions { display: flex; flex-wrap: wrap; gap: 8px; }
  .db-actions .btn { flex: 1 1 150px; }
</style>
