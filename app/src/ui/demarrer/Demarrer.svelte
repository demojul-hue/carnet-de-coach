<script lang="ts">
  // Feuille « Démarrer » (bouton central de la barre d'onglets) : un seul endroit pour lancer une activité.
  // Séance du jour (guidée à la voix au téléphone) et renfo coureur.
  // Chaque entrée ouvre la page qui fait le travail ; une entrée dont la page n'existe pas dans cette version est cachée.
  import { onMount } from 'svelte';
  import { selectTab } from '../render';
  import { seanceDuJour, etapesDuJour } from '../today';
  import { lancerCourse } from '../live/live';
  import { depuisBlocs } from '../../core/guide';
  import { getProg, planCourant, getSorties } from '../debutant/store';
  import { suivi } from '../../core/suivi';

  let { ferme }: { ferme: () => void } = $props();
  const A = (window as unknown as { __A?: { plan?: unknown } & Record<string, unknown> }).__A;
  const existe = (id: string) => !!document.getElementById(id);
  const debutant = document.body.dataset.mode === 'debutant';
  const s = (() => { try { return A?.plan ? seanceDuJour(A as never) : null; } catch { return null; } })();
  const guide = (() => { try { return A?.plan && s && !s.faite ? etapesDuJour(A as never) : null; } catch { return null; } })();
  // mode débutant : la sortie course-marche du jour, guidée à la voix
  const deb = (() => { try { const p = planCourant(); if (A?.plan || !getProg() || !p) return null; const x = suivi(p, getSorties(), Date.now()); return x.aujourdhui && !x.faiteAujourdhui ? x.aujourdhui : null; } catch { return null; } })();
  const guider = () => { ferme(); if (guide) lancerCourse(guide.titre, guide.pas); };
  const guiderDeb = () => { ferme(); if (deb) lancerCourse(deb.titre, depuisBlocs(deb.blocs), { debutant: true, fin: (r) => { if (r) window.dispatchEvent(new CustomEvent('debutant:noter', { detail: r })); } }); };

  type Ent = { id: string; go: string; titre: string; dit: string; icone: string; c: string; va: () => void };
  const page = (id: string) => () => { ferme(); selectTab(id); window.scrollTo({ top: 0 }); };
  const E: Ent[] = [
    { id: 'renfo', go: 'renfo', titre: 'Renfo coureur', dit: 'Gainage et force, sans matériel', c: 'var(--s-longue)', icone: '<circle cx="12" cy="5" r="2"/><path d="M12 7v6l-4 7M12 13l4 7M7 10h10"/>', va: page('renfo') },
  ].filter((e) => existe(e.id) && !(debutant && e.id === 'renfo'));

  let boite: HTMLElement;
  onMount(() => {
    document.body.classList.add('dm-ouvert');
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') ferme(); };
    addEventListener('keydown', esc); requestAnimationFrame(() => boite?.querySelector<HTMLElement>('button')?.focus());
    return () => { removeEventListener('keydown', esc); document.body.classList.remove('dm-ouvert'); };
  });
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="dm-fond" onclick={ferme}></div>
<div class="dm" role="dialog" aria-modal="true" aria-label="Démarrer" bind:this={boite}>
  <div class="dm-poignee" aria-hidden="true"></div>
  <div class="dm-tete"><h2>Démarrer</h2><button type="button" class="dm-x" aria-label="Fermer" onclick={ferme}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button></div>

  {#if s && !s.repos}
    <div class="dm-jour" data-faite={s.faite}>
      <span class="dm-eb">{s.faite ? 'Séance du jour faite' : 'Séance du jour'}</span>
      <b class="dm-titre">{s.titre}</b>
      <div class="dm-row">
        {#if guide}<button type="button" class="btn dm-voir" id="dmGuide" onclick={guider}>Guidée au téléphone</button>{/if}
        <button type="button" class="btn dm-voir" class:ghost={!!guide} onclick={page('plan')}>{s.faite ? 'Voir la semaine' : 'Voir la séance'}</button>
      </div>
    </div>
  {:else if deb}
    <div class="dm-jour">
      <span class="dm-eb">Ta sortie du jour</span>
      <b class="dm-titre">{deb.titre}</b>
      <button type="button" class="btn dm-voir" id="dmGuide" onclick={guiderDeb}>C’est parti, la voix te guide</button>
    </div>
  {/if}

  <div class="dm-grille">
    {#each E as e (e.go)}
      <button type="button" class="dm-e" data-go={e.go} onclick={e.va}>
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke={e.c} stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="color:{e.c}">{@html e.icone}</svg>
        <span class="dm-t"><b>{e.titre}</b><span class="small muted">{e.dit}</span></span>
      </button>
    {/each}
  </div>
</div>

<style>
  :global(body.dm-ouvert) { overflow: hidden; }
  .dm-fond { position: fixed; inset: 0; z-index: 80; background: rgba(5, 6, 8, 0.6); animation: dm-f 0.2s ease; }
  .dm { position: fixed; left: 0; right: 0; bottom: 0; z-index: 81; max-width: 560px; margin: 0 auto; max-height: 88vh; overflow-y: auto; box-sizing: border-box;
    background: var(--panel); color: var(--ink); border-radius: 28px 28px 0 0; border-top: 1px solid var(--line); padding: 10px 20px calc(24px + env(safe-area-inset-bottom, 0px));
    display: flex; flex-direction: column; gap: 16px; animation: dm-m 0.25s var(--ease); }
  @media (prefers-reduced-motion: reduce) { .dm, .dm-fond { animation: none; } }
  @keyframes dm-m { from { transform: translateY(40px); opacity: 0; } }
  @keyframes dm-f { from { opacity: 0; } }
  .dm-poignee { width: 40px; height: 5px; border-radius: 3px; background: var(--line-2); align-self: center; }
  .dm-tete { display: flex; justify-content: space-between; align-items: center; }
  .dm-tete h2 { font-size: 24px; }
  .dm-x { width: 44px; height: 44px; border-radius: 50%; border: 0; background: var(--panel-2); color: var(--ink); display: grid; place-items: center; cursor: pointer; }
  .dm-jour { display: flex; flex-direction: column; gap: 8px; padding: 16px; border-radius: 22px; background: var(--panel-2); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--action) 45%, transparent); }
  .dm-jour[data-faite='true'] { box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--grass) 45%, transparent); }
  .dm-eb { font-size: 12px; font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase; color: var(--action); }
  .dm-jour[data-faite='true'] .dm-eb { color: var(--grass); }
  .dm-titre { font-size: 18px; }
  .dm-voir { flex: 1 1 140px; }
  .dm-row { display: flex; flex-wrap: wrap; gap: 8px; }
  .dm-jour > .dm-voir { align-self: stretch; }
  .dm-grille { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .dm-e { min-height: 112px; border: 1px solid var(--line); border-radius: 22px; background: var(--panel-2); color: var(--ink); padding: 14px; display: flex; flex-direction: column; justify-content: space-between; align-items: flex-start; gap: 10px; text-align: left; font: inherit; cursor: pointer; }
  .dm-e:active, .dm-ligne:active { transform: scale(0.98); }
  .dm-t { display: flex; flex-direction: column; gap: 2px; }
  .dm-t b { font-size: 15px; }
  .dm-ligne { min-height: 56px; display: flex; align-items: center; gap: 12px; padding: 0 4px; border: 0; background: none; color: var(--ink); font: inherit; text-align: left; cursor: pointer; }
  .dm-ligne > span:nth-child(2) { flex: 1; }
</style>
