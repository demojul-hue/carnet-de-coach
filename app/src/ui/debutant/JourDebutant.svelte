<script lang="ts">
  // Aujourd'hui, sans montre : la séance du jour, le coach, la semaine, et « J'ai couru ».
  import { suivi } from '../../core/suivi';
  import { parolesDebutant } from '../../core/coach';
  import { store } from '../../core/util';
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
  const refais = () => { const prev = s.index != null && s.index > 0 ? plan.semaines[s.index - 1] : null; if (prev) refaire(prev.base); };
  const continuer = () => { store.set('coach-prop-ignore', s.index); changed(); };
  const bilanVu = store.get('coach-db-bilan-vu') === true;
  let montrerBilan = $state(!bilanDone() && !bilanVu);
  const pct = s.index == null ? (s.fini ? 100 : 0) : Math.round((s.index / s.nSemaines) * 100);
</script>

<section class="db">
  <p class="ac-hello"><span>{hello}</span> <b translate="no">{prog.prenom ?? ''}</b></p>
  <Coach items={dits} />

  <CarteSeance {s} />

  {#if s.semaine}
    <div class="card db-sem">
      <p><span>Semaine {s.index! + 1} sur {s.nSemaines}</span></p>
      <div class="db-bar" role="img" aria-label="Avancement du plan"><i style="width:{pct}%"></i></div>
      <p class="small muted"><span>Séances de la semaine : {s.faites} sur {s.prevues}</span></p>
      <div class="db-dots" aria-hidden="true">{#each Array(s.prevues) as _, k}<i class:on={k < s.faites}></i>{/each}</div>
    </div>
  {/if}

  {#if montrerBilan}
    <div class="card db-bilan" id="dbBilan">
      <p><b>Ton bilan en 5 minutes</b></p>
      <p class="small"><span>Blessures passées, sommeil, emploi du temps : quelques questions pour adapter ton plan. Les réponses restent chiffrées sur ton téléphone.</span></p>
      <div class="db-acts"><button type="button" class="btn" data-gobilan>Faire mon bilan</button><button type="button" class="btn ghost" onclick={() => { store.set('coach-db-bilan-vu', true); montrerBilan = false; }}>Plus tard</button></div>
    </div>
  {/if}

  {#if prop}
    <div class="card db-prop">
      <p><span>Refaire la semaine précédente ?</span></p>
      <div class="db-acts"><button type="button" class="btn" id="refaire" onclick={refais}>Refaire la semaine</button><button type="button" class="btn ghost" onclick={continuer}>Continuer</button></div>
    </div>
  {/if}
</section>
