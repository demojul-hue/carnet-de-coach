<script lang="ts">
  // La séance du jour du plan débutant : titre, durée, barre marche/course, consigne, et « J'ai couru ».
  import { consigne } from '../../core/beginner';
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
  <div class="card ac-seance db-seance">
    <p class="db-q eyebrow">{#if quand}<span translate="no">{quand}</span>{:else}<span>Aujourd’hui</span>{/if} · <span>Course-marche</span></p>
    <p class="db-t"><span>{carte.titre}</span></p>
    <p class="db-min"><b>{carte.minutes}</b> <span>min</span></p>
    {@html barreSeance(carte)}
    <p class="db-c"><span>{consigne(carte)}</span></p>
    {#if s.faiteAujourdhui}<p class="db-ok"><span>Séance faite</span></p>{:else}
      <div class="db-actions">
        {#if s.aujourdhui}<button type="button" class="btn" id="dbGuide" onclick={guider}>Démarrer</button>{/if}
        <button type="button" class="btn ghost" class:db-seul={!s.aujourdhui} id="jaiCouru" onclick={() => { minGuide = null; kmGuide = null; sortie = true; }}>J’ai couru</button>
      </div>{/if}
  </div>
{:else}
  <div class="card ac-seance db-seance"><p class="db-t"><span>{s.fini ? 'Plan terminé' : 'Pas d’autre séance cette semaine'}</span></p>
    {#if !s.fini}<button type="button" class="btn ghost" id="jaiCouru" onclick={() => { sortie = true; }}>J’ai couru</button>{/if}</div>
{/if}
{#if sortie}<Sortie minutes={minGuide ?? carte?.minutes ?? 20} km={kmGuide} close={() => { sortie = false; }} />{/if}

<style>
  .db-seance { display: flex; flex-direction: column; gap: 12px; padding: 20px; }
  .db-seance p { margin: 0; }
  .db-t { font-family: var(--f-cond); text-transform: uppercase; font-weight: 700; font-size: 40px; line-height: 0.92; }
  .db-min b { font-family: var(--f-data); font-size: 52px; font-weight: 700; letter-spacing: -0.03em; line-height: 1; }
  .db-min span { font-family: var(--f-data); color: var(--muted, var(--ink-2)); }
  .db-c { color: var(--ink-2); }
  .db-actions { display: flex; flex-direction: column; gap: 6px; }
  .db-actions .btn { width: 100%; }
  .db-actions .btn.ghost { box-shadow: none; }
</style>
