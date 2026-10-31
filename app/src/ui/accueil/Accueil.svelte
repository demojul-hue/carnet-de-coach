<script lang="ts">
  // Page d'accueil : séance du jour, corps rempli selon la disponibilité du jour, six cases, météo en dernier.
  import { dispo, VERDICT_TXT } from '../../core/dispo';
  import { casesAccueil, entreesAccueil, seriesAccueil, type Case } from '../../core/accueil';
  import { spark } from './spark';
  import { cite } from '../../core/sources';
  import { readinessFrom } from '../../core/adapt';
  import { hrvAnalysis } from '../watch';
  import { nf0, nf1 } from '../../core/util';
  import { corpsSvg, teteSvg } from './corps';
  import { seanceHtml, seanceDuJour } from '../today';
  import { paroles, nouveautes, type Parole } from '../../core/coach';
  import { forecast } from '../weather';
  import { costOf } from '../../core/weather';
  import Coach from './Coach.svelte';
  import { getPhoto } from '../profil';
  import CarteSeance from '../debutant/CarteSeance.svelte';
  import { getProg, getSorties, planCourant } from '../debutant/store';
  import { suivi } from '../../core/suivi';
  import Fiche from './Fiche.svelte';

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let { A, sel0 = null, onsel = () => {}, vu = null }: { A: any; sel0?: string | null; onsel?: (id: string | null) => void; vu?: number | null } = $props();
  const R = $derived(readinessFrom(A.pmc, hrvAnalysis(A)));
  // fraîcheur de la veille (comme la page Détails) ; sans 42 jours de charge, ni verdict ni cases de charge
  const E = $derived(entreesAccueil({ vdot: A.vdot, tsb: A.tsb, ctl: A.ctl, ctlPeak: A.ctlPeak, hrRest: A.hrRest, lv: A.lv, lab: A.lab, pmc: A.pmc }, R));
  const D = $derived(dispo(E.dispo));
  const cases: Case[] = $derived(casesAccueil(E.accueil, { n0: (v) => nf0.format(v), n1: (v) => nf1.format(v) }));
  const series = $derived(seriesAccueil({ pmc: A.pmc, wellness: A.wellness, months: A.months }));
  // le petit coureur : sans les points des cases (elles sont juste en dessous), habillé selon la météo du jour
  const chaud = (() => { try { const fc = forecast(); if (!fc || !fc[0]) return false; return costOf(fc[0].w, 1000 / (A.paces?.E?.[0] || 330), A.vdot).total >= 0.02; } catch { return false; } })();
  const temp = (() => { try { const fc = forecast(); return fc && fc[0] ? fc[0].w.t : null; } catch { return null; } })();
  const reposPlan = (() => { try { return !!seanceDuJour(A)?.repos; } catch { return false; } })();
  const svg = $derived(corpsSvg('ac', D.score == null ? null : D.score / 100, [],
    { bpm: A.hrRest, photo: getPhoto(), nom: A.p?.name, humeur: D.verdict, meteo: chaud || (temp != null && temp >= 25) ? 'chaud' : temp != null && temp <= 5 ? 'froid' : null, pose: reposPlan ? 'etire' : null }));
  const tete = $derived(teteSvg('ac', D.score == null ? null : D.score / 100, { photo: getPhoto(), nom: A.p?.name }));
  // ce que dit le coach : les vrais chiffres du jour, et ce qui est arrivé depuis la dernière visite
  const joursSans = A.runs?.length ? Math.max(0, Math.floor((A.today - A.runs[A.runs.length - 1].date) / 86400000)) : null;
  const dits: Parole[] = $derived.by(() => {
    const base = paroles({ verdict: D.verdict, hasPlan: !!A.plan, seance: seanceDuJour(A), joursSansCourir: joursSans, acwr: E.dispo.acwr ?? null, chaud });
    const n = nouveautes(vu, A.runs || [], (v) => nf1.format(v));
    return n ? [n, ...base] : base;
  });
  // sans course au plan mais avec un objectif de progression (débutant) : la séance vient de ce plan
  const sDeb = (() => { try { const p = planCourant(); return !A.plan && getProg() && p ? suivi(p, getSorties(), Date.now()) : null; } catch { return null; } })();
  const hour = new Date().getHours();
  const hello = hour < 5 ? 'Bonne nuit' : hour < 12 ? 'Bonjour' : hour < 18 ? 'Bon après-midi' : 'Bonsoir';
  // la page est redessinée à chaque calcul (météo, synchro, plan) : la fiche ouverte est mémorisée hors du composant
  let selId: string | null = $state(sel0);
  // le verdict a sa propre fiche : le calcul et ses sources, sans encombrer la page
  const ETAT = { pret: 'ok', doucement: 'warn', repos: 'bad', inconnu: 'none' } as const;
  const casVerdict: Case = $derived({ id: 'fraicheur', titre: 'Disponibilité du jour', valeur: D.score == null ? '—' : `${D.score} %`, etat: ETAT[D.verdict], dit: VERDICT_TXT[D.verdict].phrase,
    conseil: 'Calculée à partir de ta fraîcheur, de ta charge et, avec une montre, de ta variabilité cardiaque.', detail: 'd-fraicheur', src: D.src, estime: true, point: [0, 0] });
  const sel = $derived(selId === 'verdict' ? casVerdict : cases.find((c) => c.id === selId) || null);
  const open = (id: string) => { selId = id; onsel(id); };
  const close = () => { selId = null; onsel(null); };
</script>

<section class="ac">
  <div class="ac-hello">
    <button type="button" class="ac-av" aria-label="Disponibilité du jour" onclick={() => open('verdict')}>{@html tete}</button>
    <p><span>{hello}</span> <b translate="no">{A.p.name || ''}</b></p>
  </div>
  {#if sDeb}<CarteSeance s={sDeb} />{:else}<div class="card ac-seance">{@html seanceHtml(A)}</div>{/if}

  <Coach items={dits} />

  <div class="card ac-corps ac-mini">
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="ac-fig ac-piste" data-run={D.verdict} onclick={(e) => { const s = (e.currentTarget as Element).querySelector('svg'); s?.classList.add('saut'); setTimeout(() => s?.classList.remove('saut'), 750); const p = (e.target as Element).closest('[data-case]'); open(p ? p.getAttribute('data-case')! : 'verdict'); }}>{@html svg}</div>
    <div class="ac-verdict" data-verdict={D.verdict}>
      <p class="ac-v">{VERDICT_TXT[D.verdict].titre}</p>
      <p><span>{VERDICT_TXT[D.verdict].phrase}</span></p>
      {#if D.score != null}
        <p class="small muted"><span>Estimation du carnet.</span> <button type="button" class="ac-link" onclick={() => { selId = 'verdict'; onsel('verdict'); }}>Pourquoi ?</button></p>
        {#if D.missing.length === 2}
          <p class="small muted"><span>Sans la variabilité cardiaque ni le cœur au repos de ta montre, l’estimation ne repose que sur ta fraîcheur et ta charge.</span></p>
        {/if}
      {/if}
    </div>
  </div>

  <div class="ac-cases">
    {#each cases as c (c.id)}
      <button type="button" class="ac-case" data-case={c.id} onclick={() => open(c.id)}>
        <span class="ac-dot" data-etat={c.etat}></span>
        <b class="ac-val">{c.valeur}</b>
        <span class="ac-t">{c.titre}</span>
        {@html spark(series[c.id], c.etat)}
      </button>
    {/each}
  </div>
  <p class="ac-hint"><span>Touche une case pour comprendre.</span></p>

  <div id="ac-meteo"></div>
  {#if sel}<Fiche c={sel} serie={selId === 'verdict' ? series.fraicheur : series[sel.id]} {close} />{/if}
</section>
