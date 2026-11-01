<script lang="ts">
  // Feuille plein écran du bilan : questionnaire, puis ce qu'il change dans ton plan.
  import { untrack } from 'svelte';
  import BilanForm from './BilanForm.svelte';
  import { bilanEffects, getAnswers } from '../bilan';
  import { cite } from '../../core/sources';
  import { ZONES, completion, type Effects } from '../../core/anamnese';
  import { sex } from '../bilan';

  let { close, intro = '', start = 0 }: { close: () => void; intro?: string; start?: number } = $props();
  let step: 'form' | 'summary' = $state(getAnswers()._done && !untrack(() => intro) ? 'summary' : 'form');
  let E: Effects = $state(bilanEffects());
  let pct = $state(Math.round(completion(getAnswers(), { sex: sex() }) * 100));
  const tick = () => { pct = Math.round(completion(getAnswers(), { sex: sex() }) * 100); };
  const zone = (z: string) => (ZONES.find((x) => x[0] === z) || ['', z])[1];
  const DOW = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
  function finished() { tick(); E = bilanEffects(); step = 'summary'; document.querySelector('.bsheet-body')?.scrollTo({ top: 0 }); }
  // accessibilité : la fenêtre prend le focus à l'ouverture et le rend à la fermeture ; Échap ferme
  let sheet: HTMLElement | undefined = $state();
  $effect(() => { const prev = document.activeElement as HTMLElement | null; sheet?.focus({ preventScroll: true }); return () => prev?.focus?.({ preventScroll: true }); });
  const lvl = { medical: 'bad', warn: 'warn', info: 'info' } as const;
  const lbl = { medical: 'santé', warn: 'attention', info: 'conseil' } as const;
  // chaque morceau dans son propre élément : la traduction se fait morceau par morceau
  const list = (xs: string[]) => xs.map((x, i) => (i < xs.length - 1 ? x + ',' : x + '.'));
  const changes = $derived.by(() => {
    const c: string[][] = [];
    if (E.days) c.push(['Séances seulement les jours que tu as choisis :', ...list(E.days.map((d) => DOW[d]))]);
    if (E.longDay != null) c.push(['Sortie longue le', DOW[E.longDay] + '.']);
    if (E.maxWeek) c.push([`Sorties de semaine limitées à ${E.maxWeek} min.`]);
    if (E.maxWeekend) c.push([`Sorties du week-end limitées à ${E.maxWeekend} min.`]);
    if (E.ramp === 0) c.push(['Volume maintenu au niveau actuel tant que les signaux de manque d’énergie sont présents.']);
    else if (E.ramp != null) c.push(['Volume en hausse de 5 % par semaine au plus, pour :', ...list(E.rampWhy)]);
    if (E.focus.length) c.push(['Renforcement : exercices de prévention pour', ...list(E.focus.map(zone))]);
    if (E.painActive) c.push(['Cette semaine, pas de séance dure : footings faciles, sans douleur.']);
    if (E.cautious) c.push(['Plan dynamique plus prudent face à la fatigue, pour :', ...list(E.cautiousWhy)]);
    if (E.hrUnreliable) c.push(['Footings guidés aux sensations plutôt qu’à la fréquence cardiaque.']);
    if (E.asthma) c.push(['Échauffement allongé avant les séances dures.']);
    if (E.oneQuality) c.push(['Une seule séance dure par semaine.']);
    if (E.noHills) c.push(['Côtes remplacées par des accélérations sur le plat.']);
    if (E.cycleHard.length) c.push(['Séances dures décalées les jours du cycle que tu as signalés difficiles.']);
    if (E.off.length) c.push([E.off.length > 1 ? `Aucune séance pendant tes ${E.off.length} périodes sans course.` : 'Aucune séance pendant ta période sans course.']);
    if (E.fuelTip) c.push(['Conseils de ravitaillement sur les sorties longues de plus de 90 min.']);
    return c;
  });
</script>

<div class="bsheet" role="dialog" aria-modal="true" aria-labelledby="bsheet-title" tabindex="-1" bind:this={sheet} onkeydown={(e) => { if (e.key === 'Escape') close(); }}>
  <header class="bsheet-head">
    <button type="button" class="bsheet-x" onclick={close} aria-label="Fermer">✕</button>
    <b id="bsheet-title">Ton bilan d’athlète</b>
    <span class="small muted">{pct} %</span>
  </header>
  <div class="bsheet-body">
    {#if step === 'form'}
      <BilanForm {intro} done={finished} {start} onchange={tick} />
    {:else}
      <div class="bform">
        <h2>Ce que ton bilan change</h2>
        {#if E.flags.length}
          <ul class="bflags">{#each E.flags as f, i (i)}<li><span class="chip {lvl[f.level]}">{lbl[f.level]}</span> <span>{#each f.parts as p, j (j)}{j ? ' ' : ''}{#if typeof p === 'string'}<span>{p}</span>{:else}<b>{p.b}</b>{/if}{/each}</span>{@html cite(...f.src)}</li>{/each}</ul>
        {/if}
        {#if changes.length}
          <ul class="bchanges">{#each changes as c, i (i)}<li>{#each c as p, j (j)}{j ? ' ' : ''}<span>{p}</span>{/each}</li>{/each}</ul>
        {:else}<p>Rien à adapter : le plan reste celui prévu pour ton objectif.</p>{/if}
        <p class="small muted">Tu peux revenir sur tes réponses quand tu veux : le plan suit.</p>
        <div class="bnav2"><button type="button" class="btn ghost" onclick={() => (step = 'form')}>Modifier mes réponses</button><button type="button" class="btn" id="bClose" onclick={close}>C’est parti</button></div>
      </div>
    {/if}
  </div>
</div>

<style>
  .bsheet { outline: none; position: fixed; inset: 0; z-index: 1000; background: var(--paper); display: flex; flex-direction: column; animation: bup .28s var(--ease); }
  @keyframes bup { from { transform: translateY(24px); opacity: 0; } to { transform: none; opacity: 1; } }
  @media (prefers-reduced-motion: reduce) { .bsheet { animation: none; } }
  .bsheet-head { display: flex; align-items: center; gap: 12px; padding: calc(10px + env(safe-area-inset-top)) 16px 10px; border-bottom: 1px solid var(--line); background: var(--panel); }
  .bsheet-head b { flex: 1; font-family: var(--f-display); font-size: 17px; }
  .bsheet-x { width: 44px; height: 44px; border-radius: 50%; border: 0; background: var(--panel-2); color: var(--ink); font-size: 18px; cursor: pointer; }
  .bsheet-body { flex: 1; overflow-y: auto; padding: 16px 16px 0; -webkit-overflow-scrolling: touch; }
  .bintro { font-size: 17px; max-width: 640px; margin: 0 auto 10px; }
  .bprivacy { max-width: 640px; margin: 0 auto 14px; }
  .bform :global(h2), .bform h2 { font-size: clamp(24px, 6.4vw, 34px); line-height: 1.1; }
  .bform { display: flex; flex-direction: column; gap: 14px; max-width: 640px; margin: 0 auto; padding-bottom: 24px; }
  .bflags, .bchanges { margin: 0; padding-left: 0; list-style: none; display: grid; gap: 10px; }
  .bflags li, .bchanges li { padding: 12px 14px; border: 1px solid var(--line); border-radius: 12px; background: var(--panel); }
  .bchanges li::before { content: '↻ '; color: var(--tartan); font-weight: 700; }
  .bnav2 { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; padding-bottom: calc(12px + env(safe-area-inset-bottom)); }
</style>
