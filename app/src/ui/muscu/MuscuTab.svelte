<script lang="ts">
  // Onglet Plan › Muscu : musculation en salle, à part du renforcement pour coureurs. Questions d'abord, puis le
  // programme (mésocycle de 5 semaines), la prochaine séance guidée à la voix, le volume par muscle, la récupération,
  // les records et l'historique. Tout reste sur l'appareil.
  import { mount, unmount } from 'svelte';
  import Questions from './Questions.svelte';
  import Seance from './Seance.svelte';
  import { cite } from '../../core/sources';
  import { EXO, MUSCLES } from '../../core/exosMuscu.ts';
  import { cible, records, volumeSemaine, recuperation, fatigue, prochaine, debutPourDecharge, tonnage, nbSeries, SEMAINES, type Reponses, type SeanceFaite } from '../../core/muscu.ts';
  import { kg } from '../../core/muscuVoix.ts';
  import { type EtatSeance, lireMuscu, ecrireMuscu, lireLog, programme, lireChoix, ecrireChoix, lireEnCours, ecrireEnCours, lireReglages, ecrireReglages } from './etat';
  import { setMode, type Mode } from '../live/voix';

  let m = $state(lireMuscu());
  let log: SeanceFaite[] = $state(lireLog());
  let questions = $state(!lireMuscu());
  let v = $state(0); // recalcul après une séance, un remplacement
  let ouvertes: number[] = $state([]);
  let encours = $state(lireEnCours<EtatSeance>());
  const regl = $state(lireReglages());

  const prog = $derived.by(() => { void v; return m ? programme(m) : null; });
  const next = $derived(prog ? prochaine(log, prog.seances.length) : 0);
  const vol = $derived(volumeSemaine(log, Date.now()));
  const rec = $derived(recuperation(log, Date.now()));
  const recs = $derived(Object.entries(records(log)).sort((a, b) => b[1].e1 - a[1].e1).slice(0, 8));
  const fatigue_ = $derived(!!prog && !prog.decharge && fatigue(log));
  const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
  const nomM = Object.fromEntries(MUSCLES);
  const enRes = (r: number) => r === 0 ? 'à l’échec' : r === 1 ? '1 en réserve' : `${r} en réserve`;
  const dateC = (t: number) => new Date(t).toLocaleDateString(document.documentElement.lang || 'fr', { weekday: 'short', day: 'numeric', month: 'short' });

  function fini(r: Reponses) { const nouveau = !m; m = { rep: r, debut: m?.debut ?? Date.now() }; if (nouveau) m.debut = Date.now(); ecrireMuscu($state.snapshot(m)); questions = false; v++; requestAnimationFrame(() => document.getElementById('msProchaine')?.scrollIntoView({ block: 'start' })); }
  function remplacer(cle: string, id: string) { const c = lireChoix(); c[cle] = id; ecrireChoix(c); v++; }
  function decharger() { if (!m) return; m.debut = debutPourDecharge(Date.now()); ecrireMuscu($state.snapshot(m)); v++; }
  function recommencer() { if (!m) return; m.debut = Date.now(); ecrireMuscu($state.snapshot(m)); v++; }
  function setVoix(x: Mode) { regl.voix = x; setMode(x); ecrireReglages({ ...regl }); }

  let inst: ReturnType<typeof mount> | null = null, hote: HTMLElement | null = null;
  function lancer(idx: number, reprise: EtatSeance | null = null) {
    if (!prog || inst) return;
    hote = document.createElement('div'); document.body.appendChild(hote);
    inst = mount(Seance, { target: hote, props: { prog, idx, reprise, ferme: () => { if (inst) unmount(inst); inst = null; hote?.remove(); hote = null; log = lireLog(); encours = lireEnCours<EtatSeance>(); v++; } } });
  }
  const repriseOk = $derived(!!encours && !!prog && encours.idx < prog.seances.length && Date.now() - encours.maj < 12 * 3600e3);
</script>

<div class="tabhead"><span class="eyebrow">Muscu</span><h2>Musculation</h2>
  <p class="lede">Un programme de salle qui progresse avec toi, et une voix qui te guide à chaque série : charge, repos, consignes, records. À part du renforcement pour coureurs.</p></div>

<div class="g12 mu">
  {#if questions}
    {#if !m}
      <div class="card s12 mu-hero">
        <h3>Ton coach de salle</h3>
        <ul class="mu-pts">
          <li><b>8 questions</b> <span>pour un programme à ta mesure : objectif, jours, matériel, gênes.</span></li>
          <li><b>Une voix qui guide</b> <span>chaque série, compte tes répétitions et lance le repos.</span></li>
          <li><b>La charge s’ajuste</b> <span>selon ton ressenti, séance après séance.</span></li>
          <li><b>Records, volume par muscle, récupération</b> <span>pour voir tes progrès.</span></li>
        </ul>
      </div>
    {/if}
    <Questions init={m?.rep ?? null} {fini} annule={m ? () => (questions = false) : undefined} />
  {:else if m && prog}
    {#if repriseOk && encours}
      <div class="card s12 mu-reprise"><p><b>Séance en cours</b> · <span>{prog.seances[encours.idx].nom}</span></p>
        <div class="mu-row"><button type="button" class="btn" id="msReprendre" onclick={() => lancer(encours!.idx, encours)}>Reprendre</button><button type="button" class="btn ghost" onclick={() => { ecrireEnCours(null); encours = null; }}>Oublier</button></div></div>
    {/if}
    {#if fatigue_}
      <div class="card s12 mu-alerte"><p><b>Tes performances baissent depuis deux séances.</b> <span>C’est le signe qu’il est temps de récupérer : une semaine de décharge, et tu repars plus fort.</span> {@html cite('bell2023')}</p>
        <button type="button" class="btn ghost" onclick={decharger}>Passer en décharge maintenant</button></div>
    {/if}

    <div class="card s12 mu-next" id="msProchaine">
      <span class="eyebrow">Prochaine séance{prog.seances[next].jour != null ? ` · ${JOURS[prog.seances[next].jour!]}` : ''}</span>
      <h3>{prog.seances[next].nom}</h3>
      <p class="small muted"><span>{prog.seances[next].exos.length} exercices</span> · <span>environ {prog.seances[next].minutes} min</span> · <span>{enRes(prog.rir)}</span></p>
      <ol class="mu-exos">
        {#each prog.seances[next].exos as p (p.cle)}
          {@const c = cible(p, log, prog.decharge)}
          <li><b>{p.exo.nom}</b> <span class="small muted">{p.series} × {p.reps[0] === p.reps[1] ? p.reps[0] : `${p.reps[0]}–${p.reps[1]}`}</span>
            {#if c.w == null}<span class="small mu-tag">charge à trouver</span>{:else if c.w > 0}<span class="small"> · {kg(c.w)} kg</span>{/if}
            {#if c.note === 'monte'}<span class="chip ok">+ charge</span>{:else if c.note === 'baisse'}<span class="chip warn">− charge</span>{/if}</li>
        {/each}
      </ol>
      <button type="button" class="btn mu-go" id="msDemarrer" onclick={() => lancer(next)}>Démarrer avec la voix</button>
      <div class="mu-row"><span class="small muted">Voix :</span>
        <div class="seg" role="group" aria-label="Voix">{#each [['complet', 'Complète'], ['essentiel', 'Essentielle'], ['bips', 'Bips']] as [k, l] (k)}<button type="button" aria-pressed={regl.voix === k} onclick={() => setVoix(k as Mode)}>{l}</button>{/each}</div></div>
    </div>

    <div class="card s12">
      <div class="mu-tete"><h3>Ton programme</h3><button type="button" class="btn ghost" onclick={() => (questions = true)}>Modifier mes réponses</button></div>
      <p class="small"><b>{prog.nom}</b> · <span>{prog.seances.length} séances par semaine</span></p>
      <div class="mu-meso" role="img" aria-label="Semaine {prog.semaine + 1} sur {SEMAINES}">
        {#each Array(SEMAINES) as _, w}<div class:cur={w === prog.semaine} class:dch={w === SEMAINES - 1}><b>{w === SEMAINES - 1 ? 'D' : `S${w + 1}`}</b></div>{/each}
      </div>
      <p class="small muted">{#if prog.decharge}<span>Semaine de décharge : moitié des séries, charges allégées de 10 %, loin de l’échec.</span>{:else}<span>Semaine {prog.semaine + 1} sur 5 : vise</span> <span>{enRes(prog.rir)}</span><span>. L’effort monte chaque semaine, puis une semaine de décharge.</span>{/if} {@html cite('robinson2024', 'zourdos2016', 'bell2023')}</p>
      {#each prog.notes as n (n)}<p class="small mu-note">{n}</p>{/each}
      <div class="mu-seances">
        {#each prog.seances as s, i (s.nom + i)}
          <div class="mu-s">
            <button type="button" class="mu-sh" aria-expanded={ouvertes.includes(i)} onclick={() => (ouvertes = ouvertes.includes(i) ? ouvertes.filter((x) => x !== i) : [...ouvertes, i])}>
              <span class="chip info">{s.jour != null ? JOURS[s.jour] : `Séance ${i + 1}`}</span><b>{s.nom}</b><span class="small muted">{s.minutes} min</span></button>
            {#if ouvertes.includes(i)}
              <ol class="mu-exos">
                {#each s.exos as p (p.cle)}
                  <li><b>{p.exo.nom}</b> <span class="small muted">{p.series} × {p.reps[0] === p.reps[1] ? p.reps[0] : `${p.reps[0]}–${p.reps[1]}`} · <span>repos</span> {p.repos >= 120 ? `${Math.floor(p.repos / 60)} min${p.repos % 60 ? ` ${p.repos % 60}` : ''}` : `${p.repos} s`}</span>
                    {#if p.alt.length > 1}<label class="mu-alt"><span class="small muted">Remplacer par</span>
                      <select onchange={(e) => remplacer(p.cle, (e.currentTarget as HTMLSelectElement).value)}>{#each p.alt as id (id)}<option value={id} selected={id === p.exo.id}>{EXO[id].nom}</option>{/each}</select></label>{/if}</li>
                {/each}
              </ol>
              <button type="button" class="btn ghost" onclick={() => lancer(i)}>Faire cette séance</button>
            {/if}
          </div>
        {/each}
      </div>
    </div>

    <div class="card s6">
      <h3>Volume de la semaine</h3>
      <p class="small muted">Séries dures par muscle sur 7 jours, face à ta cible. {@html cite('schoenfeld2017vol', 'pelland2024')}</p>
      <ul class="mu-vol">
        {#each MUSCLES as [k, l] (k)}
          {@const c = prog.cible[k]}{@const f = vol[k]}
          <li><span class="mu-vl">{l}</span><span class="mu-vb"><i class="mu-zone" style="left:{(c[0] / 24) * 100}%;width:{((c[1] - c[0]) / 24) * 100}%"></i><i class="mu-fait" class:ok={f >= c[0]} style="width:{Math.min(100, (f / 24) * 100)}%"></i></span><span class="small mu-vn">{Math.round(f * 10) / 10} / {c[0]}–{c[1]}</span></li>
        {/each}
      </ul>
    </div>

    <div class="card s6">
      <h3>Récupération</h3>
      <p class="small muted">Estimation : chaque série fatigue le muscle, et cette fatigue s’efface de moitié en 24 heures environ. C’est une règle de terrain, pas une mesure.</p>
      <div class="mu-rec">{#each MUSCLES as [k, l] (k)}<span class="mu-rc" data-niv={rec[k] >= 85 ? 'frais' : rec[k] >= 60 ? 'moyen' : 'fatigue'}><b>{rec[k]} %</b> <span>{l}</span></span>{/each}</div>
    </div>

    <div class="card s6">
      <h3>Records</h3>
      {#if recs.length}
        <ul class="mu-recs">{#each recs as [id, r] (id)}<li><b>{EXO[id]?.nom ?? id}</b><span class="small"><span>1RM estimé</span> {kg(Math.round(r.e1 * 2) / 2)} kg · {kg(r.w)} × {r.reps}</span></li>{/each}</ul>
        <p class="small muted">1RM estimé par la formule d’Epley, avec les répétitions gardées en réserve. {@html cite('epley1985', 'helms2016')}</p>
      {:else}<p class="small muted">Tes records apparaîtront après tes premières séances.</p>{/if}
    </div>

    <div class="card s6">
      <h3>Historique</h3>
      {#if log.length}
        <ul class="mu-hist">{#each log.slice(-8).reverse() as s (s.t)}<li><b>{prog.seances.find((x) => x.type === s.type)?.nom ?? s.type}</b><span class="small muted"><span translate="no">{dateC(s.t)}</span> · <span>{s.duree} min</span> · <span>{nbSeries(s)} séries</span> · <span>{kg(Math.round(tonnage(s) / 100) / 10)} t</span></span></li>{/each}</ul>
      {:else}<p class="small muted">Aucune séance pour l’instant.</p>{/if}
      <button type="button" class="btn ghost" onclick={recommencer}>Recommencer le cycle à la semaine 1</button>
    </div>

    <p class="small muted s12">Programme fondé sur les études de référence : volume par muscle, fréquence, charges, repos, décharge, et course à pied à côté. {@html cite('schoenfeld2016freq', 'schoenfeld2021', 'schoenfeld2016rest', 'wilson2012', 'schumann2022')}</p>
  {/if}
</div>

<style>
  .mu-pts { margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 6px; }
  .mu-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .mu-tete { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
  .mu-tete h3 { margin: 0; }
  .mu-go { align-self: stretch; min-height: 54px; font-size: 17px; }
  .mu-exos { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 8px; }
  .mu-exos li { overflow-wrap: anywhere; }
  .mu-tag { color: var(--amber); font-weight: 600; margin-left: 4px; }
  .mu-alerte { border-color: var(--amber); background: var(--warn-bg); }
  .mu-note { margin: 0; padding: 8px 10px; border-radius: 10px; background: var(--panel-2); }
  .mu-meso { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
  .mu-meso div { text-align: center; padding: 8px 0; border-radius: 10px; background: var(--panel-2); font-size: 13px; color: var(--ink-2); }
  .mu-meso div.dch { background: var(--ok-bg); }
  .mu-meso div.cur { background: var(--tartan); color: var(--tartan-ink); }
  .mu-seances { display: flex; flex-direction: column; gap: 8px; }
  .mu-s { border: 1px solid var(--line); border-radius: 12px; padding: 4px 10px 10px; display: flex; flex-direction: column; gap: 8px; }
  .mu-sh { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; min-height: 44px; background: none; border: 0; color: var(--ink); font: inherit; text-align: left; cursor: pointer; padding: 6px 0 0; }
  .mu-alt { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-top: 4px; }
  .mu-alt select { min-height: 40px; max-width: 100%; border-radius: 10px; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); font: inherit; padding: 0 8px; }
  .mu-vol { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
  .mu-vol li { display: grid; grid-template-columns: 82px 1fr auto; align-items: center; gap: 8px; }
  .mu-vl { font-size: 13.5px; overflow: hidden; text-overflow: ellipsis; }
  .mu-vb { position: relative; height: 10px; border-radius: 5px; background: var(--panel-2); overflow: hidden; }
  .mu-vb i { position: absolute; top: 0; bottom: 0; left: 0; border-radius: 5px; }
  .mu-zone { background: color-mix(in srgb, var(--grass) 22%, transparent); }
  .mu-fait { background: var(--tartan); } .mu-fait.ok { background: var(--grass); }
  .mu-vn { font-variant-numeric: tabular-nums; white-space: nowrap; }
  .mu-rec { display: flex; flex-wrap: wrap; gap: 6px; }
  .mu-rc { font-size: 13px; padding: 5px 10px; border-radius: 999px; background: var(--ok-bg); }
  .mu-rc[data-niv='moyen'] { background: var(--warn-bg); } .mu-rc[data-niv='fatigue'] { background: var(--bad-bg); }
  .mu-recs, .mu-hist { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
  .mu-recs li, .mu-hist li { display: flex; flex-direction: column; }
  @media (max-width: 760px) { .mu :global(.s6) { grid-column: span 12; } }
</style>
