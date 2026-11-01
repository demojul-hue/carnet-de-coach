<script lang="ts">
  // Onglet Renforcement : séances de la semaine tirées du plan, et bibliothèque d'exercices.
  import { EXERCISES, buildSession, figureSvg, type Cat, type Equip, type Session } from '../../core/strength';
  import { cite } from '../../core/sources';
  import { DAY, dFmt } from '../../core/util';
  import { strengthPrefs, setStrengthPrefs, strengthForDay } from '../renfo';

  let { A }: { A: any } = $props();
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const p0 = strengthPrefs();
  let eq: Equip = $state(p0.eq);
  let level: 1 | 2 = $state(p0.level);
  let cat: Cat | 'tout' = $state('tout');
  let open: string | null = $state(null);

  const DOW = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
  const CATS: [Cat | 'tout', string][] = [['tout', 'Tout'], ['force', 'Force'], ['pliométrie', 'Pliométrie'], ['gainage', 'Gainage'], ['prévention', 'Prévention']];
  const EQS: [Equip, string][] = [[0, 'Sans matériel'], [1, 'Haltères'], [2, 'Salle']];
  const EQ_LBL = ['sans matériel', 'haltères', 'salle'];

  // semaine en cours du plan, et ses jours de renforcement
  const week = $derived.by(() => { const P = A && A.plan; if (!P) return null; return P.W.find((w: any) => A.today >= w.t && A.today < w.t + 7 * DAY) || P.W[0]; });
  const sessions = $derived.by((): { day: string; s: Session }[] => {
    void eq; void level; // recalcul quand le matériel ou le niveau change
    if (!week) return [];
    const out: { day: string; s: Session }[] = [];
    week.days.forEach((d: any, k: number) => { const s = strengthForDay(week, k, { eq, level }); if (s) out.push({ day: `${DOW[k]} ${dFmt(week.t + k * DAY).replace(/ \d{4}$/, '')}`, s }); });
    return out;
  });
  const fallback = $derived([buildSession('base-A', eq, level), buildSession('base-B', eq, level)]);
  const list = $derived(EXERCISES.filter((e) => cat === 'tout' || e.cat === cat));
  function setEq(v: Equip) { eq = v; setStrengthPrefs({ eq: v }); }
  function setLevel(v: 1 | 2) { level = v; setStrengthPrefs({ level: v }); }
  function show(id: string) { cat = 'tout'; open = id; requestAnimationFrame(() => document.getElementById('ex-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'center' })); }
</script>

<div class="tabhead"><span class="eyebrow">Couloir 9</span><h2>Renforcement</h2>
  <p class="lede">Deux séances courtes par semaine, placées les jours de séance dure, après la course. La force rend ta foulée plus économique et réduit nettement le risque de blessure.</p></div>

<div class="g12 renfo">
  <div class="card s12 rf-prefs">
    <div><span class="eyebrow">Ton matériel</span>
      <div class="seg" role="group" aria-label="Matériel">{#each EQS as [v, l] (v)}<button type="button" aria-pressed={eq === v} onclick={() => setEq(v)}>{l}</button>{/each}</div></div>
    <div><span class="eyebrow">Ton niveau</span>
      <div class="seg" role="group" aria-label="Niveau"><button type="button" aria-pressed={level === 1} onclick={() => setLevel(1)}>Débutant</button><button type="button" aria-pressed={level === 2} onclick={() => setLevel(2)}>Confirmé</button></div></div>
    <p class="small muted">Les exercices s’adaptent : un squat à la barre devient un squat goblet avec des haltères, ou un squat lent sans matériel.</p>
  </div>

  <div class="card s12">
    <h3>{week ? 'Cette semaine dans ton plan' : 'Tes deux séances types'}</h3>
    {#if week && !sessions.length}
      <p class="cap">{week.phase === 'course' ? 'Semaine de course : pas de musculation, garde toute ta fraîcheur.' : week.phase === 'récup' ? 'Semaine de récupération : pas de musculation, le corps répare.' : 'Pas de séance de renforcement prévue cette semaine.'}</p>
    {:else}
      {#if !week}<p class="cap">Ajoute une course dans l’onglet Objectifs : les séances se placeront dans ton plan, adaptées à chaque phase. En attendant, alterne ces deux séances.</p>{/if}
      <div class="rf-sessions">
        {#each (week ? sessions : fallback.map((s, i) => ({ day: i ? 'Séance B' : 'Séance A', s }))) as x (x.day + x.s.key)}
          <div class="rf-session">
            <div class="rf-head"><span class="chip info">{x.day}</span><b>{x.s.title}</b><span class="small muted">{x.s.minutes} min</span></div>
            <p class="small">{x.s.goal}</p>
            <ol class="rf-items">
              {#each x.s.items as it (it.ex.id)}
                <li><button type="button" class="rf-ex" onclick={() => show(it.ex.id)}>{@html figureSvg(it.ex, 44, false)}<span>{it.ex.name}</span></button><span class="mono">{it.dose}</span></li>
              {/each}
            </ol>
            <p class="small muted">{x.s.load}</p>
          </div>
        {/each}
      </div>
    {/if}
  </div>

  <div class="card s12">
    <h3>Pourquoi un coureur fait de la musculation</h3>
    <ul class="tips">
      <li><b>Économie de course.</b> La force lourde et la pliométrie te font dépenser moins d’énergie à la même allure. {@html cite('ronnestad2014', 'balsalobre2016', 'blagrove2018')}</li>
      <li><b>Moins de blessures.</b> Les programmes de renforcement réduisent les blessures sportives à moins d’un tiers. Les étirements seuls ne protègent pas. {@html cite('lauersen2014')}</li>
      <li><b>Sans prise de masse.</b> Peu de répétitions et des charges élevées développent la force nerveuse, pas le volume musculaire. {@html cite('ronnestad2014', 'beattie2014')}</li>
      <li><b>Au bon moment.</b> Le même jour que la séance dure, après la course : les jours faciles restent faciles. En affûtage, une seule séance légère suffit à garder la force. {@html cite('ronnestad2014')}</li>
    </ul>
  </div>

  <div class="card s12">
    <h3>Bibliothèque d’exercices</h3>
    <div class="seg" role="group" aria-label="Catégorie">{#each CATS as [v, l] (v)}<button type="button" aria-pressed={cat === v} onclick={() => (cat = v)}>{l}</button>{/each}</div>
    <div class="rf-lib">
      {#each list as e (e.id)}
        <article class="rf-card" class:open={open === e.id} id={'ex-' + e.id}>
          <div class="rf-fig">{@html figureSvg(e, 128, !reduce)}</div>
          <div class="rf-body">
            <h4>{e.name}</h4>
            <div class="rf-tags"><span class="chip info">{e.cat}</span><span class="chip">{EQ_LBL[e.eq]}</span>{#if e.level === 2}<span class="chip warn">confirmé</span>{/if}</div>
            <p class="small muted">{e.muscles}</p>
            <ol class="small">{#each e.how as h, i (i)}<li>{h}</li>{/each}</ol>
            <p class="small"><b>Pour la course :</b> {e.why} {@html cite(...e.src)}</p>
          </div>
        </article>
      {/each}
    </div>
  </div>
</div>

<style>
  .rf-prefs { display: flex; flex-direction: row; flex-wrap: wrap; gap: 14px 28px; align-items: flex-start; }
  .rf-prefs > div { display: flex; flex-direction: column; gap: 6px; }
  .rf-prefs p { flex-basis: 100%; margin: 0; }
  .rf-sessions { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(280px, 100%), 1fr)); gap: 14px; }
  .rf-session { border: 1px solid var(--line); border-radius: 14px; padding: 14px 16px; background: var(--panel-2); display: flex; flex-direction: column; gap: 6px; }
  .rf-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .rf-items { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 4px; }
  .rf-items li { display: flex; align-items: center; justify-content: space-between; gap: 10px; border-bottom: 1px dashed var(--line); padding: 2px 0; }
  .rf-items .mono { text-align: right; max-width: 45%; flex-shrink: 0; }
  .rf-ex { display: flex; align-items: center; gap: 8px; background: none; border: 0; padding: 0; color: var(--ink); font: inherit; font-size: 14px; text-align: left; cursor: pointer; }
  .rf-ex:hover span { text-decoration: underline; }
  .rf-lib { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr)); gap: 14px; margin-top: 12px; }
  .rf-card { display: flex; gap: 12px; border: 1px solid var(--line); border-radius: 14px; padding: 12px; background: var(--panel); transition: box-shadow .3s; }
  .rf-card.open { box-shadow: 0 0 0 2px var(--tartan); }
  .rf-fig { flex: none; align-self: flex-start; background: var(--panel-2); border-radius: 12px; display: grid; place-items: center; }
  .rf-body h4 { margin: 0 0 4px; font-size: 16px; }
  .rf-body ol { margin: 6px 0; padding-left: 18px; }
  .rf-tags { display: flex; gap: 6px; flex-wrap: wrap; }
  :global(.figure .fg), :global(.figure .fg-b) { stroke: var(--tartan); stroke-width: 4; stroke-linecap: round; }
  :global(.figure .fg-b) { stroke: color-mix(in srgb, var(--tartan) 40%, transparent); }
  :global(.figure .fg-h) { fill: var(--tartan); }
  :global(.figure .fg-g) { stroke: var(--line); stroke-width: 1.5; }
  :global(.figure .fg-p) { fill: color-mix(in srgb, var(--ink-2) 22%, transparent); }
  :global(.figure .fg-w) { fill: var(--gold); stroke: var(--gold); stroke-width: 4; stroke-linecap: round; }
  @media (max-width: 520px) { .rf-card { flex-direction: column; } .rf-fig { align-self: center; } }
</style>
