<script lang="ts">
  // Mes sorties : trois chiffres, les colonnes 3D des dernières semaines, la liste (on peut supprimer une sortie).
  import { suivi } from '../../core/suivi';
  import { minutesParSemaine } from '../../core/barres';
  import { colonnes3dHtml } from '../barres3d';
  import { dFmt, nf0 } from '../../core/util';
  import { delSortie, getSorties, planCourant } from './store';

  const sorties = getSorties(), plan = planCourant()!;
  const s = suivi(plan, sorties, Date.now());
  const cols = colonnes3dHtml(minutesParSemaine(sorties, Date.now(), 12), 'min');
  const liste = sorties.slice().reverse().slice(0, 30);
  const RESS: Record<number, string> = { 3: 'Facile', 5: 'Correct', 7: 'Dur', 9: 'Très dur' };
</script>

<section class="db">
  <div class="tabhead"><span class="eyebrow">Mes sorties</span><h2>Ta progression</h2></div>
  {#if sorties.length}
    <div class="db-num">
      <div><b>{s.total.sorties}</b><small><span>sorties</span></small></div>
      <div><b>{nf0.format(s.total.minutes)}</b><small><span>minutes</span></small></div>
      <div><b>{s.total.plusLongue}</b><small><span>min, la plus longue</span></small></div>
    </div>
    {#if cols}<div class="g12">{@html cols.replace('class="card b3d-card"', 'class="card s12 b3d-card"')}</div>{/if}
    <div class="card"><h3>Tes dernières sorties</h3>
      <ul class="db-sl">
        {#each liste as x (x.id)}
          <li class="db-run"><span class="small" translate="no">{dFmt(Date.parse(x.date + 'T00:00:00Z'))}</span><span>{x.min} min</span><span class="small muted">{x.rpe != null && RESS[x.rpe] ? RESS[x.rpe] : ''}</span>
            <button type="button" class="db-del" aria-label="Supprimer cette sortie" onclick={() => delSortie(x.id)}>×</button></li>
        {/each}
      </ul></div>
  {:else}
    <div class="card obj-empty"><p><span>Aucune sortie pour le moment.</span></p><p class="small muted"><span>Après ta première séance, touche « J’ai couru » : ta progression apparaît ici.</span></p></div>
  {/if}
</section>
