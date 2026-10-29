<script lang="ts">
  // Page d'accueil : séance du jour, corps rempli selon la disponibilité du jour, six cases, météo en dernier.
  import { dispo, VERDICT_TXT } from '../../core/dispo';
  import { casesAccueil, type Case } from '../../core/accueil';
  import { readinessFrom } from '../../core/adapt';
  import { hrvAnalysis } from '../watch';
  import { nf0, nf1 } from '../../core/util';
  import { corpsSvg } from './corps';
  import { seanceHtml } from '../today';
  import Fiche from './Fiche.svelte';

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let { A }: { A: any } = $props();
  const R = $derived(readinessFrom(A.pmc, hrvAnalysis(A)));
  const D = $derived(dispo(R));
  // la fraîcheur et la charge n'existent qu'avec 28 jours de charge : sinon la case reste grise
  const cases: Case[] = $derived(casesAccueil({
    vdot: A.vdot, tsb: R.tsb, acwr: R.acwr, ctl: R.tsb != null ? A.ctl : null, ctlPeak: A.ctlPeak,
    hrRest: A.hrRest, rhrDelta: R.rhrDelta, lv: A.lv, lab: A.lab,
  }, { n0: (v) => nf0.format(v), n1: (v) => nf1.format(v) }));
  const svg = $derived(corpsSvg('ac', D.score == null ? null : D.score / 100,
    cases.map((c) => ({ x: c.point[0], y: c.point[1], etat: c.etat, id: c.id }))));
  const hour = new Date().getHours();
  const hello = hour < 5 ? 'Bonne nuit' : hour < 12 ? 'Bonjour' : hour < 18 ? 'Bon après-midi' : 'Bonsoir';
  let sel: Case | null = $state(null);
  const open = (id: string) => { sel = cases.find((c) => c.id === id) || null; };
</script>

<section class="ac">
  <p class="ac-hello"><span>{hello}</span> <b translate="no">{A.p.name || ''}</b></p>
  <div class="card ac-seance">{@html seanceHtml(A)}</div>

  <div class="card ac-corps">
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="ac-fig" onclick={(e) => { const p = (e.target as Element).closest('[data-case]'); if (p) open(p.getAttribute('data-case')!); }}>{@html svg}</div>
    <div class="ac-verdict" data-verdict={D.verdict}>
      <p class="ac-v">{VERDICT_TXT[D.verdict].titre}</p>
      <p>{VERDICT_TXT[D.verdict].phrase}</p>
      {#if D.score != null && D.missing.length === 2}
        <p class="small muted">Sans la variabilité cardiaque ni le cœur au repos de ta montre, l’estimation ne repose que sur ta fraîcheur et ta charge. C’est une estimation du carnet.</p>
      {/if}
    </div>
  </div>

  <div class="ac-cases">
    {#each cases as c (c.id)}
      <button type="button" class="ac-case" data-case={c.id} onclick={() => open(c.id)}>
        <span class="ac-dot" data-etat={c.etat}></span>
        <b class="ac-val">{c.valeur}</b>
        <span class="ac-t">{c.titre}</span>
      </button>
    {/each}
  </div>

  <div id="ac-meteo"></div>
  {#if sel}<Fiche c={sel} close={() => { sel = null; }} />{/if}
</section>
