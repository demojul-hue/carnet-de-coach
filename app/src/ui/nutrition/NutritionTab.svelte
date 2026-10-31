<script lang="ts">
  // Rubrique Nutrition : plan de repas du jour (selon la séance), semaine et liste de courses, recettes adaptées
  // au régime, hydratation (test de transpiration), semaine de course. Aucun compteur de calories.
  import { DIETS, EXCLUSIONS, SLOT_LBL, dishes, raceWeek, shoppingList, sweatRate, type Dish, type Prefs } from '../../core/nutrition.ts';
  import type { Role } from '../../core/foods.ts';
  import { cite } from '../../core/sources';
  import { DAY, LANG, LOCS, nf0, nf1, fT } from '../../core/util';
  import { autreIdee, getPoids, getSwaps, nutriPrefs, onNutri, planDays, setNutriPrefs } from '../nutrition';
  import { getAnswers } from '../bilan';
  import { forecast } from '../weather';
  import Poids from './Poids.svelte';
  import { platSvg } from './plats';
  import { trStr } from '../i18n';

  let { A }: { A: any } = $props();
  type View = 'jour' | 'semaine' | 'recettes' | 'eau' | 'course' | 'reglages' | 'poids';
  let view: View = $state('jour');
  let prefs: Prefs = $state(nutriPrefs());
  let dayI = $state(0);
  let open: string | null = $state(null);
  let role: Role | 'tous' = $state('tous');
  let q = $state('');
  // test de transpiration
  let kb = $state(''), ka = $state(''), drank = $state(''), dur = $state('');

  const kg = $derived((A && A.p && A.p.weight) || 70);
  // « Autre idée » : les changements demandés relancent le calcul
  let swaps = $state(getSwaps());
  $effect(() => onNutri(() => { swaps = getSwaps(); }));
  const days = $derived(planDays(A, 7, prefs, swaps));
  // objectif « Perdre du poids » dans le bilan, sans poids de forme en cours : on propose le mode
  const proposePoids = $derived.by(() => { void swaps; const g = getPoids(); return getAnswers()['goal.focus'] === 'poids' && !g.obj && !g.atteint; });
  const day = $derived(days[Math.min(dayI, days.length - 1)]);
  const shop = $derived(shoppingList(days, prefs.persons || 1));
  const lib = $derived(dishes(prefs).filter((d) => (role === 'tous' || d.roles.includes(role)) && (!q.trim() || d.name.toLowerCase().includes(q.trim().toLowerCase()))));
  const lc = (LOCS as Record<string, string>)[LANG] || 'fr-BE';
  const dayLbl = (iso: string, i: number) => (i === 0 ? 'Aujourd’hui' : i === 1 ? 'Demain' : new Date(iso + 'T12:00:00Z').toLocaleDateString(lc, { weekday: 'long', day: 'numeric' }));
  const LOAD_LBL: Record<string, string> = { repos: 'Jour de repos', léger: 'Journée légère', modéré: 'Journée modérée', élevé: 'Grosse journée', recharge: 'Recharge en glucides', course: 'Jour de course' };
  const ROLES: [Role | 'tous', string][] = [['tous', 'Toutes'], ['pdj', 'Petit-déjeuner'], ['repas', 'Repas'], ['collation', 'Collation'], ['avant', 'Avant l’effort'], ['recup', 'Récupération'], ['veille', 'Veille de course'], ['pendant', 'Pendant l’effort']];
  const qty = (g: number, f: number, ml?: boolean, piece?: [number, string]) => {
    const v = g * f; const r = v >= 100 ? Math.round(v / 10) * 10 : Math.round(v / 5) * 5 || Math.round(v);
    const pc = piece && piece[0] >= 8 ? Math.max(1, Math.round(v / piece[0])) : 0;
    return `${nf0.format(r)} ${ml ? 'ml' : 'g'}` + (pc ? ` (${pc})` : '');
  };
  // liste de courses en texte : à copier ou à partager (Notes, WhatsApp, messages), dans la langue de l'appli
  let copie = $state('');
  const texteListe = () => [trStr('Liste de courses'), '', ...shop.map((x) => `- ${trStr(x.name)} : ${qty(x.g, 1, x.ml)}`)].join('\n');
  async function copier() {
    try { await navigator.clipboard.writeText(texteListe()); copie = 'Liste copiée : colle-la où tu veux.'; }
    catch { copie = 'Copie impossible ici : utilise « Partager ».'; }
  }
  async function partager() {
    if (navigator.share) { try { await navigator.share({ title: trStr('Liste de courses'), text: texteListe() }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; } }
    await copier();
  }
  function save(p: Partial<Prefs>) { prefs = { ...prefs, ...p }; setNutriPrefs($state.snapshot(prefs) as Prefs); }
  function toggleExcl(f: any) { const e = prefs.excl.includes(f) ? prefs.excl.filter((x) => x !== f) : [...prefs.excl, f]; save({ excl: e }); }
  const rate = $derived(sweatRate(+kb.replace(',', '.'), +ka.replace(',', '.'), +drank || 0, +dur || 0));
  // course principale du plan
  const race = $derived.by(() => { const g = A && A.plan && A.plan.mains && A.plan.mains[0]; return g && g.t > A.today ? g : null; });
  const rw = $derived(race ? raceWeek(race.goalT / 60, kg, prefs.sweat) : null);
  const hotToday = $derived.by(() => { const f = forecast(); const d = f && f[0]; return d && d.w.t >= 22 ? d : null; });
</script>

<div class="tabhead"><span class="eyebrow">Nutrition</span><h2>Bien manger pour s’entraîner</h2>
  <p class="lede">Tes repas suivent ton plan : plus de glucides les jours chargés, des protéines bien réparties, de quoi récupérer après les séances dures. Les recettes s’adaptent à ton régime. Pas de calories à compter.</p></div>

<div class="nu-views seg" role="group" aria-label="Nutrition">
  {#each [['jour', 'Jour'], ['semaine', 'Semaine'], ['recettes', 'Recettes'], ['eau', 'Hydratation'], ['course', 'Course'], ['poids', 'Poids'], ['reglages', 'Régime']] as [v, l] (v)}
    <button type="button" data-nview={v} aria-pressed={view === v} onclick={() => (view = v as View)}>{l}</button>
  {/each}
</div>

{#if view === 'jour' && day}
  {#if proposePoids}<div class="card nu-propose"><p><span>Dans ton bilan, tu as indiqué vouloir perdre du poids.</span> <span>Le mode Poids de forme adapte tes repas pour y arriver doucement, sans toucher aux jours d’entraînement exigeants.</span></p><button type="button" class="btn" id="nuPropose" onclick={() => (view = 'poids')}>Viser mon poids de forme</button></div>{/if}
  <div class="nu-days" role="group" aria-label="Jour">
    {#each days as d, i (d.date)}<button type="button" aria-pressed={dayI === i} onclick={() => { dayI = i; open = null; }}><span translate="no">{dayLbl(d.date, i)}</span></button>{/each}
  </div>
  <div class="card nu-sum">
    <div class="nu-load"><b>{LOAD_LBL[day.needs.load]}</b>{#if A.plan}<span class="small muted">{day.during ? `Séance de ${day.during.min} min` : ''}</span>{/if}</div>
    <div class="nu-kpis">
      <div><span class="small muted">Glucides</span><b>{nf0.format(day.needs.carbs)} g</b><span class="small muted">{nf1.format(day.needs.cPerKg)} g/kg</span></div>
      <div><span class="small muted">Protéines</span><b>{nf0.format(day.needs.prot)} g</b><span class="small muted">{nf1.format(day.needs.pPerKg)} g/kg</span></div>
      <div><span class="small muted">Eau</span><b>{nf1.format(day.needs.fluid / 1000)} L</b><span class="small muted">repas compris</span></div>
    </div>
    {#each day.notes as n (n)}<p class="small nu-note">{n}</p>{/each}
    {#if !A.plan}<p class="small muted">Ajoute un objectif : les repas suivront les séances de ton plan. En attendant, journée type modérée.</p>{/if}
    <p class="small muted">Repères de la position commune des nutritionnistes du sport {@html cite('thomas2016', 'jager2017')}. Les quantités sont indicatives : ta faim et ton énergie restent les meilleurs juges.</p>
  </div>
  <ol class="nu-meals">
    {#each day.meals as m (m.slot)}
      <li class="card nu-meal">
        <button type="button" class="nu-mhead" aria-expanded={open === m.slot} onclick={() => (open = open === m.slot ? null : m.slot)}>
          <span class="nu-pic">{@html platSvg(m.dish.name)}</span>
          <span class="nu-slot">{SLOT_LBL[m.slot]}</span>
          <b class="nu-dish">{m.dish.name}</b>
          <span class="small muted"><span>{m.dish.min} min</span> · <span>{m.factor === 1 ? '1 portion' : `× ${nf1.format(m.factor)} portion`}</span> · <span>{m.C} g glucides, {m.P} g protéines</span></span>
        </button>
        {#if open === m.slot}{@render recipe(m.dish, m.factor)}{/if}
        <button type="button" class="nu-autre" data-autre={m.slot} onclick={() => { open = null; autreIdee(day.date, m.slot); }}><span aria-hidden="true">↻</span> <span>Autre idée</span></button>
      </li>
    {/each}
  </ol>
  {#if day.during}
    <div class="card nu-during"><h3>Pendant la séance</h3>
      <p><span>{`${day.during.gPerH} g de glucides par heure à partir de 20 minutes, soit environ ${day.during.total} g`}</span> <span>{`(≈ ${day.during.gels} gels de 25 g, ou boisson d’effort, banane, pâte de fruits).`}</span></p>
      <p><span>{`Boire environ ${day.during.fluidPerH} ml par heure, par petites gorgées.`}</span>{#if hotToday && dayI === 0} <span>{`Il fera ${Math.round(hotToday.w.t)} °C : bois un peu plus et ajoute du sel.`}</span>{/if}</p>
      <p class="small muted">Entraîne ton intestin : teste ton ravitaillement de course pendant les sorties longues {@html cite('jeukendrup2014')}.</p>
    </div>
  {/if}
{/if}

{#if view === 'semaine'}
  <div class="card"><h3>Les 7 prochains jours</h3>
    <ul class="nu-week">
      {#each days as d, i (d.date)}
        <li><button type="button" onclick={() => { dayI = i; view = 'jour'; }}><b translate="no">{dayLbl(d.date, i)}</b><span class="chip info">{LOAD_LBL[d.needs.load]}</span><span class="small muted">{d.meals.map((m) => m.dish.name).join(' · ')}</span></button></li>
      {/each}
    </ul>
  </div>
  <div class="card"><h3>Liste de courses</h3>
    <div class="nu-persons"><span>Pour</span>{#each [1, 2, 3, 4] as n (n)}<button type="button" class="bchip" aria-pressed={(prefs.persons || 1) === n} onclick={() => save({ persons: n })}>{n}</button>{/each}<span>{(prefs.persons || 1) > 1 ? 'personnes' : 'personne'}</span></div>
    <ul class="nu-shop">{#each shop as s (s.id)}<li><span>{s.name}</span><b class="mono">{qty(s.g, 1, s.ml)}</b></li>{/each}</ul>
    <p class="small muted">Sel, épices, herbes et bouillon non comptés.</p>
    <div class="nu-copy"><button type="button" class="btn" id="nuCopy" onclick={copier}>Copier la liste</button><button type="button" class="btn ghost" id="nuShare" onclick={partager}>Partager</button></div>
    {#if copie}<p class="small nu-copied" role="status"><span>{copie}</span></p>{/if}
  </div>
{/if}

{#if view === 'recettes'}
  <div class="nu-filter">
    <input type="search" placeholder="Chercher une recette" bind:value={q} aria-label="Chercher une recette">
    <div class="nu-roles">{#each ROLES as [r, l] (r)}<button type="button" class="bchip" aria-pressed={role === r} onclick={() => (role = r)}>{l}</button>{/each}</div>
  </div>
  <p class="small muted"><span>{`${lib.length} recettes adaptées à ton régime.`}</span> <span>Les ingrédients remplacés sont signalés par ↻.</span></p>
  <ul class="nu-lib">
    {#each lib as d (d.id)}
      <li class="card nu-meal">
        <button type="button" class="nu-mhead" aria-expanded={open === d.id} onclick={() => (open = open === d.id ? null : d.id)}>
          <span class="nu-pic">{@html platSvg(d.name)}</span>
          <b class="nu-dish">{d.name}</b>
          <span class="small muted"><span>{d.min} min</span> · <span>{d.C} g glucides, {d.P} g protéines par portion</span>{#if d.swapped} · <span>↻ adaptée</span>{/if}</span>
        </button>
        {#if open === d.id}{@render recipe(d, 1)}{/if}
      </li>
    {/each}
  </ul>
{/if}

{#if view === 'eau'}
  <div class="card"><h3>Ton taux de transpiration</h3>
    <p class="cap">Pèse-toi nu juste avant et juste après une sortie d’environ une heure, sans aller aux toilettes entre les deux. Note ce que tu as bu {@html cite('sawka2007')}.</p>
    <div class="nu-form">
      <label><span class="small">Poids avant (kg)</span><input inputmode="decimal" bind:value={kb}></label>
      <label><span class="small">Poids après (kg)</span><input inputmode="decimal" bind:value={ka}></label>
      <label><span class="small">Bu pendant (ml)</span><input inputmode="numeric" bind:value={drank}></label>
      <label><span class="small">Durée (min)</span><input inputmode="numeric" bind:value={dur}></label>
    </div>
    {#if rate}<p><span>Tu perds environ</span> <b>{nf1.format(rate)} L</b> <span>par heure.</span> <button type="button" class="btn sm" id="nuSweat" onclick={() => save({ sweat: rate })}>Enregistrer</button></p>{/if}
    {#if prefs.sweat}<p class="small ok-txt"><span>{`Taux enregistré : ${nf1.format(prefs.sweat)} L/h.`}</span> <span>Les conseils de boisson en tiennent compte.</span></p>{/if}
  </div>
  <div class="card"><h3>Les repères</h3>
    <ul class="nu-tips">
      <li>Au quotidien : environ {nf1.format((kg * 35) / 1000)} L par jour, repas compris ; des urines claires sont un bon repère.</li>
      <li>Pendant l’effort : vise à perdre moins de 2 % de ton poids ({nf1.format(kg * 0.02)} kg) ; boire plus que ce qu’on transpire est aussi dangereux.</li>
      <li>Au-delà d’une heure, ou par forte chaleur : ajoute du sel (sodium) à ta boisson.</li>
      <li>Après : environ 1,5 fois le poids perdu, sur les heures qui suivent.</li>
    </ul>
  </div>
{/if}

{#if view === 'course'}
  {#if race && rw}
    <div class="card"><h3><span>Préparer ta course</span> <span translate="no">{race.name || ''}</span></h3>
      <p class="small muted"><span>{`Temps visé : ${fT(race.goalT)}`}</span> · <span>{new Date(race.t).toLocaleDateString(lc, { day: 'numeric', month: 'long' })}</span></p>
      <ol class="nu-race">
        {#each rw.days as d (d.offset)}<li><b>{d.offset === -2 ? 'Avant-veille' : 'Veille'}</b> <span>{d.label}</span> <span class="small muted">{`${d.cPerKg} g/kg, soit ${Math.round(d.cPerKg * kg)} g de glucides`}</span><ul>{#each d.tips as t (t)}<li>{t}</li>{/each}</ul></li>{/each}
        <li><b>Matin</b> <span>{`Petit-déjeuner ${rw.morning.hBefore} h avant le départ, environ ${rw.morning.carbs} g de glucides : riz au lait, pain blanc et confiture, banane.`}</span></li>
        {#if rw.during}<li><b>Pendant</b> <span>{`${rw.during.gPerH} g de glucides par heure (≈ ${rw.during.gels} gels au total) et ${rw.during.fluidPerH} ml de boisson par heure.`}</span></li>{/if}
        {#if prefs.caffeine}<li><b>Caféine</b> <span>{`Environ ${Math.round(kg * 3)} mg une heure avant le départ, si tu y es habitué.`}</span></li>{/if}
      </ol>
      <p class="small muted">Rien de nouveau le jour de la course : teste tout pendant tes sorties longues {@html cite('burke2011', 'jeukendrup2014', 'guest2021')}.</p>
    </div>
  {:else}<div class="card"><p>Ajoute une course dans tes objectifs : la semaine de course et le ravitaillement se calculent à partir de sa distance et de ton temps visé.</p></div>{/if}
{/if}

{#if view === 'poids'}<Poids {A} />{/if}

{#if view === 'reglages'}
  <div class="card"><h3>Ton régime</h3>
    <div class="bchips">{#each DIETS as [d, l] (d)}<button type="button" class="bchip" data-diet={d} aria-pressed={prefs.diet === d} onclick={() => save({ diet: d })}>{l}</button>{/each}</div>
    <h3 class="nu-h">Intolérances et allergies</h3>
    <div class="bchips">{#each EXCLUSIONS as [f, l] (f)}<button type="button" class="bchip" aria-pressed={prefs.excl.includes(f)} onclick={() => toggleExcl(f)}>{l}</button>{/each}</div>
    <h3 class="nu-h">Préférences</h3>
    <div class="bchips">
      <button type="button" class="bchip" aria-pressed={!!prefs.quick} onclick={() => save({ quick: !prefs.quick })}>Recettes de 20 min maximum</button>
      <button type="button" class="bchip" aria-pressed={!!prefs.caffeine} onclick={() => save({ caffeine: !prefs.caffeine })}>Je prends de la caféine</button>
    </div>
    <p class="small muted">Les recettes s’adaptent toutes seules : un ingrédient interdit est remplacé par une alternative (boisson soja, tofu, pâtes sans gluten…). Une allergie sévère demande toujours de lire les étiquettes.</p>
  </div>
{/if}

{#snippet recipe(d: Dish, f: number)}
  <div class="nu-recipe">
    <ul class="nu-ing">{#each d.lines.filter((l) => l.id !== 'sel') as l (l.id + l.g)}<li><span>{l.name}</span>{#if l.was}<span class="chip info" title={l.was}>↻</span>{/if}<b class="mono">{qty(l.g, f, l.ml, l.piece)}</b></li>{/each}</ul>
    <ol class="nu-steps">{#each d.steps as s (s)}<li>{s}</li>{/each}</ol>
    {#if d.tip}<p class="small nu-note">{d.tip}</p>{/if}
    {#if d.lines.some((l) => l.was)}<p class="small muted"><span>Remplacé pour ton régime :</span> {#each d.lines.filter((l) => l.was) as l, i (l.id)}{i ? ', ' : ''}<span>{l.was}</span> → <span>{l.name}</span>{/each}</p>{/if}
  </div>
{/snippet}

<style>
  .nu-views { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); border-radius: 16px; width: 100%; box-sizing: border-box; margin-bottom: 12px; }
  .nu-views button { padding: 8px 4px; border-radius: 12px; min-height: 40px; }
  @media (max-width: 640px) { .nu-views { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
  .nu-days { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 4px; margin-bottom: 10px; scrollbar-width: none; }
  .nu-days button { flex: 0 0 auto; min-height: 40px; padding: 6px 14px; border-radius: 999px; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); font: 600 14px var(--f-body); cursor: pointer; text-transform: capitalize; }
  .nu-days button[aria-pressed='true'] { background: var(--ink); color: var(--paper); border-color: var(--ink); }
  .nu-sum { display: flex; flex-direction: column; gap: 10px; margin-bottom: 12px; }
  .nu-load { display: flex; justify-content: space-between; gap: 10px; align-items: baseline; flex-wrap: wrap; font-size: 18px; }
  .nu-kpis { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
  .nu-kpis > div { display: flex; flex-direction: column; padding: 10px 12px; border-radius: 12px; background: var(--panel-2); min-width: 0; }
  .nu-kpis b { font-family: var(--f-data); font-size: 21px; }
  .nu-note { margin: 0; padding: 8px 12px; border-radius: 10px; background: color-mix(in srgb, var(--tartan) 8%, var(--panel)); }
  .nu-meals, .nu-lib { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
  .nu-meal { padding: 0; overflow: hidden; }
  .nu-mhead { width: 100%; display: flex; flex-direction: column; align-items: flex-start; gap: 3px; padding: 14px 16px; border: 0; background: none; color: var(--ink); font: inherit; text-align: left; cursor: pointer; min-height: 56px; }
  .nu-slot { font-size: 12px; font-weight: 650; text-transform: uppercase; letter-spacing: .04em; color: var(--tartan); }
  .nu-dish { font-size: 17px; }
  .nu-copy { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 10px; } .nu-copied { margin: 8px 0 0; }
  .nu-propose { display: flex; flex-direction: column; gap: 10px; margin-bottom: 10px; } .nu-propose p { margin: 0; }
  .nu-meal { position: relative; }
  .nu-meals .nu-mhead { padding-right: 112px; }
  .nu-mhead { position: relative; padding-left: 88px !important; min-height: 76px !important; justify-content: center; }
  .nu-pic { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); width: 64px; height: 46px; display: block; }
  .nu-pic :global(svg) { width: 100%; height: 100%; display: block; }
  .nu-autre { position: absolute; top: 8px; right: 8px; min-height: 44px; padding: 0 12px; border-radius: 999px; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); font: 600 13px var(--f-body); cursor: pointer; }
  .nu-recipe { padding: 0 16px 16px; display: flex; flex-direction: column; gap: 10px; }
  .nu-ing, .nu-shop { list-style: none; margin: 0; padding: 0; }
  .nu-ing li, .nu-shop li { display: flex; gap: 8px; align-items: baseline; justify-content: space-between; padding: 7px 0; border-bottom: 1px solid var(--line); }
  .nu-ing li span:first-child, .nu-shop li span:first-child { flex: 1; min-width: 0; }
  .nu-steps { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 6px; }
  .nu-during { margin-top: 12px; }
  .nu-week { list-style: none; margin: 0; padding: 0; }
  .nu-week li button { width: 100%; display: flex; flex-direction: column; align-items: flex-start; gap: 4px; padding: 12px 0; border: 0; border-bottom: 1px solid var(--line); background: none; color: var(--ink); font: inherit; text-align: left; cursor: pointer; text-transform: none; }
  .nu-week b { text-transform: capitalize; }
  .nu-persons { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-bottom: 8px; }
  .nu-filter { display: flex; flex-direction: column; gap: 8px; margin-bottom: 8px; }
  .nu-filter input, .nu-form input { font: inherit; font-size: 16px; min-height: 44px; padding: 8px 12px; border: 1px solid var(--line-2); border-radius: 12px; background: var(--panel); color: var(--ink); width: 100%; box-sizing: border-box; }
  .nu-roles { display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none; padding-bottom: 2px; }
  .nu-roles .bchip { flex: 0 0 auto; }
  .nu-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin: 8px 0; }
  .nu-form label { display: flex; flex-direction: column; gap: 4px; }
  .nu-tips, .nu-race { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 8px; }
  .nu-race ul { margin: 4px 0 0; padding-left: 18px; }
  .nu-h { margin: 16px 0 8px; font-size: 16px; }
  .bchips { display: flex; flex-wrap: wrap; gap: 8px; }
  .bchip { font: inherit; font-size: 15px; min-height: 44px; padding: 8px 16px; border-radius: 999px; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); cursor: pointer; }
  .bchip[aria-pressed='true'] { background: var(--tartan); border-color: var(--tartan); color: var(--tartan-ink); }
  @media (max-width: 420px) { .nu-kpis b { font-size: 18px; } .nu-kpis > div { padding: 8px; } }
</style>
