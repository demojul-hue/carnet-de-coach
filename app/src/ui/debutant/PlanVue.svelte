<script lang="ts">
  // Plan sans course (remise en forme, course-marche) : même présentation que le plan vers une course —
  // en-tête de l'objectif, puce par semaine, bandeau de sept jours et une carte par jour.
  import { objectifDe, consigne } from '../../core/beginner';
  import { suivi } from '../../core/suivi';
  import { dFmt } from '../../core/util';
  import { barreSeance } from './barre';
  import { getProg, getSorties, planCourant } from './store';
  import { renfoDansPlan, setRenfoDansPlan, renfoDebutant } from '../renfo';

  const prog = getProg()!, plan = planCourant()!, sorties = getSorties();
  const s = suivi(plan, sorties, Date.now());
  const DAY = 86400000;
  const DOW = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  const auj = new Date().toISOString().slice(0, 10);
  const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
  const fait = new Set(sorties.map((x) => x.date));
  const wNow = s.index ?? (s.fini ? plan.semaines.length - 1 : 0);
  let wi = $state(wNow);
  let rfOn = $state(renfoDansPlan());
  const w = $derived(plan.semaines[wi]);
  const jours = $derived(DOW.map((n, k) => {
    const x = w.seances.find((y) => y.jour === k) || null;
    const d = iso(w.t + k * DAY);
    const c = !x ? '' : fait.has(d) ? 'conforme' : d < auj && d >= prog.debut ? 'manquee' : 'a-venir'; // avant le début du plan : rien de manqué
    const nth = x ? w.seances.filter((y) => y.jour < k).length : -1;
    return { k, n, d, x, c, num: new Date(w.t + k * DAY).getUTCDate(), rf: x && rfOn ? renfoDebutant(nth) : null };
  }));
  const faites = $derived(jours.filter((j) => j.x && fait.has(j.d)).length);
  const total = plan.semaines.reduce((a, x) => a + x.seances.length, 0);
  const totalFaites = plan.semaines.reduce((a, x) => a + x.seances.filter((y) => fait.has(iso(x.t + y.jour * DAY))).length, 0);
  const fin = plan.semaines[plan.semaines.length - 1];
  const ST: Record<string, string> = { conforme: '✓ Faite', manquee: '✗ Manquée' };
</script>

<div class="tabhead"><span class="eyebrow">Couloir 8</span><h2>Plan d’entraînement</h2></div>
<div class="planhero phead db-phead">
  <div class="ph-row"><div class="ph-id"><span class="eyebrow">Objectif principal</span><div class="ph-name"><span>{objectifDe(prog).titre}</span></div>
    <div class="small"><span>Jusqu’au {dFmt(fin.t + 6 * DAY)}</span> · <span>{prog.parSemaine} séances par semaine</span></div></div></div>
  <div class="ph-segs" role="img" aria-label="Semaines du plan">{#each plan.semaines as x, k (x.i)}<i class="{k < wNow ? 'd' : k === wNow ? 'c' : ''}{x.type === 'allegee' ? ' dl' : ''}"></i>{/each}</div>
  <div class="ph-kv"><div><small>Semaines</small><b class="mono">{Math.min(wNow + 1, plan.semaines.length)} / {plan.semaines.length}</b></div><div><small>Séances faites</small><b class="mono">{totalFaites} / {total}</b></div></div>
</div>
<div class="pmode"><label class="moi-switch rf-plan" for="rfPlan"><b>Renfo dans le plan</b><input type="checkbox" id="rfPlan" role="switch" checked={rfOn} onchange={(e) => { rfOn = (e.currentTarget as HTMLInputElement).checked; setRenfoDansPlan(rfOn); }}></label></div>
<div class="card" id="wkCard"><div class="wk-head"><h3>Semaine par semaine</h3><div class="wk-chips" role="tablist">
  {#each plan.semaines as x, i (x.i)}<button type="button" class="wk-chip" class:on={i === wi} class:now={i === s.index} class:rep={x.type === 'repetee'} data-wk={i} style="--c:var({x.type === 'allegee' ? '--z1' : '--z2'})" onclick={() => { wi = i; }}>S{i + 1}</button>{/each}
</div></div>
  <div id="wkView">
    <div class="wk-top"><div><span class="eyebrow"><span>Semaine {wi + 1}</span> · <span translate="no">{dFmt(w.t).replace(/ \d{4}$/, '')} → {dFmt(w.t + 6 * DAY)}</span></span>
      <div class="wk-title">{#if w.type === 'allegee'}<span class="chip info"><span>Allégée</span></span>{:else if w.type === 'repetee'}<span class="chip info"><span>Refaite</span></span>{/if}{#if w.seances.some((x) => x.test)}<span class="chip warn"><span>Petit test</span></span>{/if}<b class="mono">{w.minutes} min</b></div></div>
      <div class="ring" style="--p:{w.seances.length ? (faites / w.seances.length) * 100 : 0}"><b>{faites}/{w.seances.length}</b><small>faites</small></div></div>
    <div class="wstrip">{#each jours as j (j.k)}<button type="button" class="ws-d" class:now={j.d === auj} data-ws={j.k}><span>{j.n}</span><b class="mono">{j.num}</b><i class="f-facile"></i></button>{/each}</div>
    <div class="tiles">{#each jours as j (j.k)}
      <div class="tile db-tl t-{j.x ? 'E' : 'X'} f-facile cf-{j.c}" class:done={j.c === 'conforme'} data-slot={j.k} style="--i:{j.k}">
        <div class="tl-top"><span class="dow">{j.n} {j.num}</span></div>
        <div class="tl-t">{#if j.x}<span>{j.x.titre}</span>{:else}<span>Repos</span>{/if}</div>
        {#if ST[j.c]}<span class="tl-st"><span>{ST[j.c]}</span></span>{/if}
        <div class="tl-km">{j.x ? j.x.minutes : '—'}<small>{j.x ? ' min' : ''}</small></div>
        {#if j.rf}<div class="tl-renfo"><b><span>+ Renfo</span></b><span class="mono">{j.rf.minutes} min</span></div>{/if}
        {#if j.x}{@html barreSeance(j.x)}<div class="tl-z"><span>{consigne(j.x)}</span></div>{/if}
      </div>
    {/each}</div>
  </div>
</div>
