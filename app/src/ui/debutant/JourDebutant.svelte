<script lang="ts">
  // Aujourd'hui, sans montre : même présentation que le mode montre (style « Piste ») : la séance et Démarrer,
  // une ligne pour la semaine, une ligne pour le bilan ; le coach replié derrière « Plus de détails ».
  import { suivi } from '../../core/suivi';
  import { parolesDebutant } from '../../core/coach';
  import { store, LANG, LOCS } from '../../core/util';
  import Coach from '../accueil/Coach.svelte';
  import CarteSeance from './CarteSeance.svelte';
  import { getProg, getSorties, planCourant, refaire, changed } from './store';
  import { bilanDone } from '../bilan';

  const prog = getProg()!, plan = planCourant()!;
  const s = suivi(plan, getSorties(), Date.now());
  const ignore = store.get('coach-prop-ignore') === s.index;
  const prop = s.proposition && !ignore ? s.proposition : null;
  const dits = parolesDebutant(prop ? s : { ...s, proposition: null });
  const hour = new Date().getHours();
  const hello = hour < 5 ? 'Bonne nuit' : hour < 12 ? 'Bonjour' : hour < 18 ? 'Bon après-midi' : 'Bonsoir';
  const dateTxt = new Date().toLocaleDateString(LOCS[LANG], { weekday: 'short', day: 'numeric', month: 'short' });
  const refais = () => { const prev = s.index != null && s.index > 0 ? plan.semaines[s.index - 1] : null; if (prev) refaire(prev.base); };
  const continuer = () => { store.set('coach-prop-ignore', s.index); changed(); };
  const bilanVu = store.get('coach-db-bilan-vu') === true;
  let montrerBilan = $state(!bilanDone() && !bilanVu);
  const pct = s.index == null ? (s.fini ? 100 : 0) : Math.round((s.index / s.nSemaines) * 100);
</script>

<section class="db ac">
  <div class="ac-hello"><p class="ac-hi"><span class="ac-date" translate="no">{dateTxt}</span><span class="ac-nom"><span>{hello}</span> <b translate="no">{prog.prenom ?? ''}</b></span></p></div>

  <CarteSeance {s} />

  {#if s.semaine}
    <div class="ac-ligne db-sem" role="group" aria-label="Avancement du plan">
      <b>{s.faites}/{s.prevues}</b>
      <span class="ac-lt"><span>Semaine {s.index! + 1} sur {s.nSemaines}</span><span class="db-dots" aria-hidden="true">{#each Array(s.prevues) as _, k}<i class:on={k < s.faites}></i>{/each}</span></span>
      <span class="db-pct" aria-hidden="true"><i style="width:{pct}%"></i></span>
    </div>
  {/if}

  {#if prop}
    <div class="ac-ligne db-prop">
      <span class="ac-lt"><span>Refaire la semaine précédente ?</span></span>
      <button type="button" class="btn sm" id="refaire" onclick={refais}>Refaire</button><button type="button" class="btn ghost sm" onclick={continuer}>Non</button>
    </div>
  {/if}

  {#if montrerBilan}
    <div class="ac-ligne db-bilan" id="dbBilan">
      <span class="ac-lt"><span>Ton bilan</span><span>5 min</span></span>
      <button type="button" class="btn sm" data-gobilan>Faire</button>
      <button type="button" class="db-x" aria-label="Plus tard" onclick={() => { store.set('coach-db-bilan-vu', true); montrerBilan = false; }}>×</button>
    </div>
  {/if}

  <details class="ac-plusd"><summary><span>Plus de détails</span></summary><div class="ac-pd"><Coach items={dits} /></div></details>
</section>

<style>
  .db-sem .db-dots { display: flex; gap: 5px; margin-top: 4px; }
  .db-sem .db-dots i { width: 9px; height: 9px; border-radius: 50%; background: var(--line-2); }
  .db-sem .db-dots i.on { background: var(--action); }
  .db-pct { width: 54px; height: 6px; border-radius: 3px; background: var(--line-2); overflow: hidden; }
  .db-pct i { display: block; height: 100%; background: var(--action); }
  .ac-ligne :global(.btn.sm) { min-height: 44px; }
  .db-x { width: 44px; height: 44px; border: 0; background: none; color: var(--muted, var(--ink-2)); font-size: 22px; cursor: pointer; }
</style>
