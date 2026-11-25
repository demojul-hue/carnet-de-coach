<script lang="ts" module>
  // « Plus de détails » reste ouvert d'un rendu à l'autre (la page est redessinée à chaque calcul)
  let plusOuvert = false;
</script>

<script lang="ts">
  // Page d'accueil (style « Piste ») : la séance du jour, une ligne d'état (disponibilité), 
  // le coach, les six indicateurs, les dernières séances et la météo sont repliés derrière « Plus de détails ».
  import { dispo, VERDICT_TXT } from '../../core/dispo';
  import { casesAccueil, entreesAccueil, seriesAccueil, type Case } from '../../core/accueil';
  import { spark } from './spark';
  import { cite } from '../../core/sources';
  import { readinessFrom } from '../../core/adapt';
  import { hrvAnalysis } from '../watch';
  import { fP, nf0, nf1 } from '../../core/util';
  import { teteSvg } from './corps';
  import { profil } from '../sport';
  import { msPrefs } from '../multiplan';
  import { wkg } from '../../core/profil.ts';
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
  import { etapesDuJour } from '../today';
  import { lancerCourse } from '../live/live';

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let { A, sel0 = null, onsel = () => {}, vu = null }: { A: any; sel0?: string | null; onsel?: (id: string | null) => void; vu?: number | null } = $props();
  // séance du jour guidée à la voix (remplace l'ancien bouton « Démarrer » de la barre du bas)
  const guide = $derived.by(() => { try { const x = A?.plan ? seanceDuJour(A as never) : null; return x && !(x as { faite?: boolean }).faite ? etapesDuJour(A as never) : null; } catch { return null; } });
  const R = $derived(readinessFrom(A.pmc, hrvAnalysis(A)));
  // fraîcheur de la veille (comme la page Détails) ; sans 42 jours de charge, ni verdict ni cases de charge
  const E = $derived(entreesAccueil({ vdot: A.vdot, tsb: A.tsb, ctl: A.ctl, ctlPeak: A.ctlPeak, hrRest: A.hrRest, lv: A.lv, lab: A.lab, pmc: A.pmc }, R));
  const D = $derived(dispo(E.dispo));
  // rouleur ou nageur : la case Niveau montre la FTP ou la CSS, la case Jambes (dérive en course) le volume du sport
  const casesBase: Case[] = $derived(casesAccueil(E.accueil, { n0: (v) => nf0.format(v), n1: (v) => nf1.format(v) }));
  const cases: Case[] = $derived.by(() => {
    const pr = profil(); if (pr === 'coureur' || pr === 'triathlete') return casesBase;
    const ms = msPrefs(); const sp = pr === 'cycliste' ? 'bike' : 'swim';
    const h = ((A.other || []) as { sport: string; date: number; mov: number }[]).filter((o) => o.sport === sp && o.date > A.today - 28 * 86400000).reduce((s, o) => s + o.mov, 0) / 3600;
    const w = ms.ftp && A.p?.weight ? wkg(ms.ftp, A.p.weight) : null;
    return casesBase.map((c) => {
      if (c.id === 'niveau') {
        const v = pr === 'cycliste' ? (w ? `${nf1.format(w)} W/kg` : ms.ftp ? `${ms.ftp} W` : '—') : ms.css ? `${fP(ms.css)}/100 m` : '—';
        const ok = v !== '—';
        return { ...c, valeur: v, etat: ok ? 'ok' : 'none', detail: 'sport-top', src: pr === 'cycliste' ? ['coggan'] : ['wakayoshi1992'], estime: false,
          dit: pr === 'cycliste' ? (ok ? 'Ta puissance seuil (FTP), rapportée à ton poids.' : 'Renseigne ta FTP dans Progrès › Mon sport.') : (ok ? 'Ta vitesse seuil en natation (CSS).' : 'Renseigne ta CSS dans Progrès › Mon sport.'),
          conseil: pr === 'cycliste' ? 'Refais un test de 20 minutes toutes les 6 à 8 semaines.' : 'Refais le test 400 m / 200 m toutes les 6 à 8 semaines.' } as Case;
      }
      if (c.id === 'jambes') return { ...c, titre: 'Volume', valeur: `${nf1.format(h)} h`, etat: h > 0 ? 'ok' : 'none', detail: 'sport-top', src: ['seiler2010'], estime: false,
        dit: pr === 'cycliste' ? 'Heures de vélo des 4 dernières semaines.' : 'Heures de natation des 4 dernières semaines.', conseil: 'Augmente le volume progressivement, une semaine allégée toutes les quatre.' } as Case;
      return c;
    });
  });
  const series = $derived(seriesAccueil({ pmc: A.pmc, wellness: A.wellness, months: A.months }));
  const chaud = (() => { try { const fc = forecast(); if (!fc || !fc[0]) return false; return costOf(fc[0].w, 1000 / (A.paces?.E?.[0] || 330), A.vdot).total >= 0.02; } catch { return false; } })();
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
  const dateTxt = new Date(A.today || Date.now()).toLocaleDateString(document.documentElement.lang || 'fr', { weekday: 'long', day: 'numeric', month: 'long' });
  // anneau : la part du cercle remplie = la disponibilité du jour
  const R_ANN = 46, TOUR = 2 * Math.PI * R_ANN;
  // la page est redessinée à chaque calcul (météo, synchro, plan) : la fiche ouverte est mémorisée hors du composant
  let selId: string | null = $state(sel0);
  // le verdict a sa propre fiche : le calcul et ses sources, sans encombrer la page
  const ETAT = { pret: 'ok', doucement: 'warn', repos: 'bad', inconnu: 'none' } as const;
  const casVerdict: Case = $derived({ id: 'fraicheur', titre: 'Disponibilité du jour', valeur: D.score == null ? '—' : `${D.score} %`, etat: ETAT[D.verdict], dit: VERDICT_TXT[D.verdict].phrase,
    conseil: 'Calculée à partir de ta fraîcheur, de ta charge et, avec une montre, de ta variabilité cardiaque.', detail: 'd-fraicheur', src: D.src, estime: true, point: [0, 0] });
  const sel = $derived(selId === 'verdict' ? casVerdict : cases.find((c) => c.id === selId) || null);
  const open = (id: string) => { selId = id; onsel(id); };
  const close = () => { selId = null; onsel(null); };
  // la couleur de la pastille ne suffit pas (daltonisme, lecteur d'écran) : l'état est aussi dit en toutes lettres
  const ETAT_LBL = { ok: 'Bon', warn: 'À surveiller', bad: 'Attention', none: 'Pas de mesure' } as const;
</script>

<section class="ac">
  <div class="ac-hello">
    <p class="ac-hi"><span class="ac-date" translate="no">{dateTxt}</span><span class="ac-nom"><span>{hello}</span> <b translate="no">{A.p.name || ''}</b></span></p>
    <button type="button" class="ac-av" aria-label="Disponibilité du jour" onclick={() => open('verdict')}>{@html tete}</button>
  </div>

  <!-- style « Piste » : la séance d'abord, une ligne d'état, puis le reste replié derrière « Plus de détails » -->
  {#if sDeb}<CarteSeance s={sDeb} />{:else}<div class="card ac-seance">{@html seanceHtml(A)}{#if guide}<button type="button" class="btn ac-go" id="acGuide" onclick={() => guide && lancerCourse(guide.titre, guide.pas)}>Démarrer</button>{/if}</div>{/if}
  {#if D.score != null || !sDeb}
    <button type="button" class="ac-ligne ac-verdict" data-verdict={D.verdict} onclick={() => open('verdict')} aria-label="Disponibilité du jour : pourquoi ?">
      <b>{D.score == null ? '—' : D.score}</b>
      <span class="ac-lt"><span class="ac-v">{VERDICT_TXT[D.verdict].titre}</span><span>{VERDICT_TXT[D.verdict].phrase}</span></span>
      <span class="ac-chev" aria-hidden="true">›</span>
    </button>
  {/if}
  <div id="ac-cycle"></div>
  <details class="ac-plusd" open={plusOuvert} ontoggle={(e) => (plusOuvert = (e.currentTarget as HTMLDetailsElement).open)}>
    <summary><span>Plus de détails</span></summary>
    <div class="ac-pd">
      <div class="ac-cases">
        {#each cases as c (c.id)}
          <button type="button" class="ac-case" data-case={c.id} onclick={() => open(c.id)}>
            <span class="ac-dot" data-etat={c.etat} aria-hidden="true"></span>
            <span class="sr-only">{ETAT_LBL[c.etat]}</span>
            <b class="ac-val">{c.valeur}</b>
            <span class="ac-t">{c.titre}</span>
            {@html spark(series[c.id], c.etat)}
          </button>
        {/each}
      </div>
      <Coach items={dits} />
      <div id="ac-debrief"></div>
      <div id="ac-meteo"></div>
    </div>
  </details>
  {#if sel}<Fiche c={sel} serie={selId === 'verdict' ? series.fraicheur : series[sel.id]} {close} />{/if}
</section>
