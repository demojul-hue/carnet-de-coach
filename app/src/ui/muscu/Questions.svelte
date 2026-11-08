<script lang="ts">
  // Les 8 questions avant le programme de musculation, une par écran (comme Fitbod ou Freeletics).
  import { untrack } from 'svelte';
  import type { Reponses, Objectif, Niveau } from '../../core/muscu.ts';
  import { MUSCLES, type Materiel, type Gene, type Muscle } from '../../core/exosMuscu.ts';

  let { init = null, fini, annule }: { init?: Reponses | null; fini: (r: Reponses) => void; annule?: () => void } = $props();
  const d0: Reponses = { objectif: 'muscle', niveau: 1, jours: [0, 2, 4], duree: 60, materiel: 'salle', priorites: [], genes: [], course: 0 };
  let r: Reponses = $state(JSON.parse(JSON.stringify(untrack(() => init) ?? d0)));
  let etape = $state(0);
  const N = 8;

  const OBJ: [Objectif, string, string][] = [['muscle', 'Prendre du muscle', 'Hypertrophie : 6 à 15 répétitions, volume qui monte'], ['force', 'Gagner en force', 'Charges lourdes sur les gros exercices, 3 à 6 répétitions'], ['mixte', 'Les deux', 'Un exercice lourd par séance, le reste pour le muscle'], ['forme', 'Forme et santé', 'Tonifier, bouger mieux, sans aller à l’échec']];
  const NIV: [Niveau, string, string][] = [[1, 'Je débute', 'Moins de 6 mois de musculation régulière'], [2, 'Intermédiaire', 'De 6 mois à 2 ans'], [3, 'Confirmé', 'Plus de 2 ans, je connais les gros exercices']];
  const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
  const DUREES = [45, 60, 75, 90];
  const MAT: [Materiel, string, string][] = [['salle', 'Salle complète', 'Barres, haltères, machines, poulies'], ['base', 'Salle de base', 'Barres, haltères, banc, poulie, barre de traction'], ['maison', 'À la maison', 'Haltères, banc, barre de traction'], ['pdc', 'Poids du corps', 'Rien, ou une barre de traction']];
  const GENES: [Gene, string][] = [['epaule', 'Épaule'], ['dos', 'Bas du dos'], ['genou', 'Genou'], ['coude', 'Coude ou poignet']];
  const COURSE: [0 | 1 | 2, string, string][] = [[0, 'Non', 'La musculation est mon sport principal'], [1, 'Un peu', '1 à 3 sorties par semaine'], [2, 'Beaucoup', '4 sorties ou plus, ou une course en vue']];

  const bascule = <T,>(a: T[], v: T, max = 99) => a.includes(v) ? a.filter((x) => x !== v) : a.length < max ? [...a, v] : a;
  const ok = $derived(etape !== 2 || r.jours.length >= 2);
  function suite() { if (!ok) return; if (etape < N - 1) { etape++; requestAnimationFrame(() => document.querySelector<HTMLElement>('.mq-q h3')?.focus()); } else fini($state.snapshot(r) as Reponses); }
  function retour() { if (etape > 0) etape--; else annule?.(); }
</script>

<div class="card s12 mq" role="group" aria-label="Questions avant le programme">
  <div class="mq-prog" aria-hidden="true"><i style="width:{((etape + 1) / N) * 100}%"></i></div>
  <p class="small muted"><span>Question</span> {etape + 1}/{N}</p>
  <div class="mq-q">
    {#if etape === 0}
      <h3 tabindex="-1">Quel est ton objectif ?</h3>
      <div class="mq-opts">{#each OBJ as [v, l, s] (v)}<button type="button" class="mq-o" aria-pressed={r.objectif === v} onclick={() => { r.objectif = v; suite(); }}><b>{l}</b><span>{s}</span></button>{/each}</div>
    {:else if etape === 1}
      <h3 tabindex="-1">Ton expérience en musculation ?</h3>
      <div class="mq-opts">{#each NIV as [v, l, s] (v)}<button type="button" class="mq-o" aria-pressed={r.niveau === v} onclick={() => { r.niveau = v; suite(); }}><b>{l}</b><span>{s}</span></button>{/each}</div>
    {:else if etape === 2}
      <h3 tabindex="-1">Quels jours peux-tu t’entraîner ?</h3>
      <p class="small muted">Au moins 2. Chaque muscle sera travaillé deux fois par semaine.</p>
      <div class="mq-jours">{#each JOURS as j, k (j)}<button type="button" class="mq-j" aria-pressed={r.jours.includes(k)} aria-label={j} onclick={() => (r.jours = bascule(r.jours, k).sort())}><span>{j.slice(0, 3)}</span></button>{/each}</div>
      <p class="small"><b>{r.jours.length}</b> <span>{r.jours.length > 1 ? 'séances par semaine' : 'séance par semaine'}</span></p>
    {:else if etape === 3}
      <h3 tabindex="-1">Combien de temps par séance ?</h3>
      <div class="mq-opts mq-row">{#each DUREES as v (v)}<button type="button" class="mq-o" aria-pressed={r.duree === v} onclick={() => { r.duree = v; suite(); }}><b>{v} min</b></button>{/each}</div>
    {:else if etape === 4}
      <h3 tabindex="-1">Où t’entraînes-tu ?</h3>
      <div class="mq-opts">{#each MAT as [v, l, s] (v)}<button type="button" class="mq-o" aria-pressed={r.materiel === v} onclick={() => { r.materiel = v; suite(); }}><b>{l}</b><span>{s}</span></button>{/each}</div>
    {:else if etape === 5}
      <h3 tabindex="-1">Des muscles à privilégier ?</h3>
      <p class="small muted">Deux au plus : ils auront plus de séries. Tu peux n’en choisir aucun.</p>
      <div class="mq-chips">{#each MUSCLES as [v, l] (v)}<button type="button" class="mq-c" aria-pressed={r.priorites.includes(v)} onclick={() => (r.priorites = bascule<Muscle>(r.priorites, v, 2))}>{l}</button>{/each}</div>
    {:else if etape === 6}
      <h3 tabindex="-1">Une gêne ou une douleur quelque part ?</h3>
      <p class="small muted">Les exercices qui la chargent seront remplacés. En cas de douleur forte ou qui dure, vois un médecin ou un kiné.</p>
      <div class="mq-chips">{#each GENES as [v, l] (v)}<button type="button" class="mq-c" aria-pressed={r.genes.includes(v)} onclick={() => (r.genes = bascule<Gene>(r.genes, v))}>{l}</button>{/each}
        <button type="button" class="mq-c" aria-pressed={!r.genes.length} onclick={() => (r.genes = [])}>Aucune</button></div>
    {:else}
      <h3 tabindex="-1">Tu cours aussi ?</h3>
      <div class="mq-opts">{#each COURSE as [v, l, s] (v)}<button type="button" class="mq-o" aria-pressed={r.course === v} onclick={() => { r.course = v; }}><b>{l}</b><span>{s}</span></button>{/each}</div>
    {/if}
  </div>
  <div class="mq-nav">
    <button type="button" class="btn ghost" onclick={retour}>{etape ? 'Retour' : 'Annuler'}</button>
    {#if etape === 2 || etape >= 5}<button type="button" class="btn" id="mqSuite" disabled={!ok} onclick={suite}>{etape === N - 1 ? 'Voir mon programme' : 'Continuer'}</button>{/if}
  </div>
</div>

<style>
  .mq { gap: 14px; }
  .mq-prog { height: 6px; border-radius: 3px; background: var(--panel-2); overflow: hidden; }
  .mq-prog i { display: block; height: 100%; background: var(--tartan); transition: width .3s var(--ease); }
  .mq-q h3 { margin: 0 0 6px; outline: none; }
  .mq-opts { display: flex; flex-direction: column; gap: 10px; margin-top: 8px; }
  .mq-row { flex-direction: row; flex-wrap: wrap; }
  .mq-row .mq-o { flex: 1 1 70px; align-items: center; }
  .mq-o { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; text-align: left; min-height: 56px; padding: 12px 16px; border-radius: 14px; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); font: inherit; cursor: pointer; }
  .mq-o span { font-size: 13.5px; color: var(--ink-2); }
  .mq-o[aria-pressed='true'], .mq-j[aria-pressed='true'], .mq-c[aria-pressed='true'] { border-color: var(--tartan); background: var(--tint); box-shadow: 0 0 0 1px var(--tartan) inset; }
  .mq-jours { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; margin-top: 8px; }
  .mq-j { min-height: 48px; border-radius: 12px; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); font: inherit; font-weight: 650; font-size: 13px; padding: 0; cursor: pointer; }
  .mq-chips { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
  .mq-c { min-height: 44px; padding: 8px 16px; border-radius: 999px; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); font: inherit; font-weight: 600; cursor: pointer; }
  .mq-nav { display: flex; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
  .mq-nav .btn { min-height: 44px; }
</style>
