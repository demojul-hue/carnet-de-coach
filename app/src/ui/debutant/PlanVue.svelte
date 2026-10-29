<script lang="ts">
  // Plan débutant, semaine par semaine : la semaine en cours est ouverte, les autres se déplient d'un appui.
  import { consigne, OBJECTIFS } from '../../core/beginner';
  import { suivi } from '../../core/suivi';
  import { LANG, LOCS, dFmt } from '../../core/util';
  import { barreSeance } from './barre';
  import { getProg, getSorties, planCourant } from './store';

  const prog = getProg()!, plan = planCourant()!, sorties = getSorties();
  const s = suivi(plan, sorties, Date.now());
  const DAY = 86400000;
  const jour = (j: number) => new Date(Date.UTC(2024, 0, 1 + j)).toLocaleDateString(LOCS[LANG], { weekday: 'long', timeZone: 'UTC' });
  const faites = (t: number) => sorties.filter((x) => { const d = Date.parse(x.date + 'T00:00:00Z'); return d >= t && d < t + 7 * DAY; }).length;
</script>

<section class="db">
  <div class="tabhead"><span class="eyebrow">Ton plan</span><h2>{OBJECTIFS[prog.kind].titre}</h2>
    <p class="lede"><span>Touche une semaine pour voir ses séances.</span></p></div>
  {#each plan.semaines as w (w.i)}
    {@const passee = s.index != null ? w.i < s.index : s.fini}
    <details class="db-w" class:passee class:now={w.i === s.index} open={w.i === s.index}>
      <summary>
        <span class="db-wn"><span>Semaine {w.i + 1}</span> <small class="muted" translate="no">{dFmt(w.t)}</small></span>
        {#if w.type === 'allegee'}<span class="chip info"><span>Allégée</span></span>{:else if w.type === 'repetee'}<span class="chip info"><span>Refaite</span></span>{/if}
        {#if w.seances.some((x) => x.test)}<span class="chip warn"><span>Petit test</span></span>{/if}
      </summary>
      <ul class="db-sl">
        {#each w.seances as x}
          <li><p><b translate="no">{jour(x.jour)}</b> · <span>{x.titre}</span> · <span>{x.minutes} min</span></p>{@html barreSeance(x)}<p class="small muted"><span>{consigne(x)}</span></p></li>
        {/each}
      </ul>
      {#if passee}<p class="small muted"><span>Séances faites : {faites(w.t)} sur {w.seances.length}</span></p>{/if}
    </details>
  {/each}
</section>
