<script lang="ts">
  // Questionnaire du bilan de l'athlète : une section par page, toutes les questions d'un coup.
  // Chaque réponse est enregistrée tout de suite (rien n'est perdu si l'appli se ferme).
  import { untrack } from 'svelte';
  import { visibleSections, ZONES, DAYS, type Answers, type Q, type Injury, type Range } from '../../core/anamnese';
  import { cite } from '../../core/sources';
  import { getAnswers, saveAnswers, sex } from '../bilan';

  let { done, start = 0, onchange = () => {}, intro = '' }: { done: (a: Answers) => void; start?: number; onchange?: () => void; intro?: string } = $props();
  const synced = !!(window as unknown as { __ONBOARD?: boolean }).__ONBOARD; // appli installée : chiffré avec le compte
  let a: Answers = $state({ ...getAnswers() });
  const who = { sex: sex() };
  const secs = $derived(visibleSections(a, who));
  let page = $state(untrack(() => start));
  const sec = $derived(secs[Math.min(page, secs.length - 1)]);
  const progress = $derived((page + 1) / (secs.length + 1));

  function set(id: string, v: unknown) { a[id] = v; saveAnswers($state.snapshot(a) as Answers, { silent: true }); onchange(); }
  const has = (id: string, v: string) => Array.isArray(a[id]) && (a[id] as string[]).includes(v);
  function toggle(id: string, v: string) { const cur = Array.isArray(a[id]) ? [...(a[id] as string[])] : []; set(id, cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]); }
  const num = (q: Q, raw: string) => { const x = raw === '' ? null : Number(raw.replace(',', '.')); set(q.id, x == null || !isFinite(x) ? null : x); };
  const inj = (id: string) => (Array.isArray(a[id]) ? (a[id] as Injury[]) : []);
  const rng = (id: string) => (Array.isArray(a[id]) ? (a[id] as Range[]) : []);
  const month0 = new Date().toISOString().slice(0, 7);
  function next() { if (page < secs.length - 1) { page++; top(); } else finish(); }
  function prev() { if (page > 0) { page--; top(); } }
  function top() { requestAnimationFrame(() => document.querySelector('.bsheet-body')?.scrollTo({ top: 0, behavior: 'smooth' })); }
  function finish() { const out = { ...($state.snapshot(a) as Answers), _done: true }; saveAnswers(out); done(out); }
</script>

<div class="bform">
  {#if page === 0}
    {#if intro}<p class="bintro">{intro}</p>{/if}
    {#if synced}<p class="small muted">🔒 <span>Tes réponses sont chiffrées sur ton téléphone avant d’être gardées avec ton compte.</span> <span>Personne d’autre ne peut les lire, pas même l’administrateur du serveur.</span></p>
    {:else}<p class="small muted">🔒 <span>Tes réponses restent sur cet appareil.</span></p>{/if}
  {/if}
  <div class="bprog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(progress * 100)}><i style="width:{progress * 100}%"></i></div>
  <p class="bstep small muted"><span>Étape {page + 1} sur {secs.length}</span></p>
  <h2>{sec.title}</h2>
  <p class="cap">{sec.intro}{#if sec.src.length}{@html cite(...sec.src)}{/if}</p>

  {#each sec.qs as q (q.id)}
    <fieldset class="bq">
      <legend>{q.label}</legend>
      {#if q.help}<p class="small muted">{q.help}</p>{/if}
      {#if q.type === 'yn'}
        <div class="bchips">
          <button type="button" class="bchip" aria-pressed={a[q.id] === true} onclick={() => set(q.id, true)}>Oui</button>
          <button type="button" class="bchip" aria-pressed={a[q.id] === false} onclick={() => set(q.id, false)}>Non</button>
        </div>
      {:else if q.type === 'one'}
        <div class="bchips" class:bdays={q.opts === DAYS}>{#each q.opts || [] as [v, l] (v)}<button type="button" class="bchip" aria-pressed={a[q.id] === v} onclick={() => set(q.id, a[q.id] === v ? null : v)}>{l}</button>{/each}</div>
      {:else if q.type === 'many'}
        <div class="bchips">{#each q.opts || [] as [v, l] (v)}<button type="button" class="bchip" aria-pressed={has(q.id, v)} onclick={() => toggle(q.id, v)}>{l}</button>{/each}</div>
      {:else if q.type === 'days'}
        <div class="bchips bdays">{#each [['0', 'Lun'], ['1', 'Mar'], ['2', 'Mer'], ['3', 'Jeu'], ['4', 'Ven'], ['5', 'Sam'], ['6', 'Dim']] as [v, l] (v)}<button type="button" class="bchip" aria-pressed={has(q.id, v)} onclick={() => toggle(q.id, v)}>{l}</button>{/each}</div>
      {:else if q.type === 'scale'}
        <div class="bscale">{#each Array.from({ length: (q.max ?? 5) - (q.min ?? 0) + 1 }, (_, i) => (q.min ?? 0) + i) as v (v)}<button type="button" class="bchip" aria-pressed={a[q.id] === v} onclick={() => set(q.id, v)}>{v}</button>{/each}</div>
      {:else if q.type === 'num'}
        <div class="bnum"><input type="number" inputmode="decimal" min={q.min} max={q.max} step={q.step || 1} value={a[q.id] ?? ''} oninput={(e) => num(q, (e.target as HTMLInputElement).value)} aria-label={q.label}>{#if q.unit}<span>{q.unit}</span>{/if}</div>
      {:else if q.type === 'text'}
        <textarea rows="2" value={(a[q.id] as string) || ''} oninput={(e) => set(q.id, (e.target as HTMLTextAreaElement).value)} aria-label={q.label}></textarea>
      {:else if q.type === 'date'}
        <input type="date" value={(a[q.id] as string) || ''} onchange={(e) => set(q.id, (e.target as HTMLInputElement).value)} aria-label={q.label}>
      {:else if q.type === 'injuries'}
        {#each inj(q.id) as x, i (i)}
          <div class="brow">
            <select value={x.zone} onchange={(e) => { const l = [...inj(q.id)]; l[i] = { ...x, zone: (e.target as HTMLSelectElement).value }; set(q.id, l); }} aria-label="Zone">{#each ZONES as [v, l] (v)}<option value={v}>{l}</option>{/each}</select>
            <label><span class="small">Quand</span><input type="month" value={x.month} max={month0} onchange={(e) => { const l = [...inj(q.id)]; l[i] = { ...x, month: (e.target as HTMLInputElement).value }; set(q.id, l); }}></label>
            <label><span class="small">Semaines d’arrêt</span><input type="number" inputmode="numeric" min="0" max="104" value={x.weeks} oninput={(e) => { const l = [...inj(q.id)]; l[i] = { ...x, weeks: +(e.target as HTMLInputElement).value || 0 }; set(q.id, l); }}></label>
            <button type="button" class="bchip" aria-pressed={x.healed} onclick={() => { const l = [...inj(q.id)]; l[i] = { ...x, healed: !x.healed }; set(q.id, l); }}>{x.healed ? 'Guérie' : 'Pas guérie'}</button>
            <button type="button" class="linklike" onclick={() => set(q.id, inj(q.id).filter((_, j) => j !== i))}>Retirer</button>
          </div>
        {/each}
        <button type="button" class="btn ghost sm" onclick={() => set(q.id, [...inj(q.id), { zone: 'genou', month: month0, weeks: 2, healed: true }])}>+ Ajouter une blessure</button>
        {#if !inj(q.id).length}<p class="small muted">Aucune blessure ? Passe à la suite.</p>{/if}
      {:else if q.type === 'ranges'}
        {#each rng(q.id) as r, i (i)}
          <div class="brow">
            <label><span class="small">Du</span><input type="date" value={r.from} onchange={(e) => { const l = [...rng(q.id)]; l[i] = { ...r, from: (e.target as HTMLInputElement).value }; set(q.id, l); }}></label>
            <label><span class="small">Au</span><input type="date" value={r.to} onchange={(e) => { const l = [...rng(q.id)]; l[i] = { ...r, to: (e.target as HTMLInputElement).value }; set(q.id, l); }}></label>
            <button type="button" class="linklike" onclick={() => set(q.id, rng(q.id).filter((_, j) => j !== i))}>Retirer</button>
          </div>
        {/each}
        <button type="button" class="btn ghost sm" onclick={() => set(q.id, [...rng(q.id), { from: '', to: '' }])}>+ Ajouter une période</button>
      {/if}
    </fieldset>
  {/each}

  <div class="bnav">
    {#if page > 0}<button type="button" class="btn ghost" onclick={prev}>Précédent</button>{:else}<span></span>{/if}
    <button type="button" class="btn" id="bNext" onclick={next}>{page < secs.length - 1 ? 'Suivant' : 'Terminer'}</button>
  </div>
</div>

<style>
  .bform { display: flex; flex-direction: column; gap: 14px; max-width: 640px; margin: 0 auto; width: 100%; }
  .bform h2 { margin: 0; font-size: clamp(24px, 6.4vw, 34px); line-height: 1.1; }
  .bprog { height: 4px; border-radius: 2px; background: var(--panel-2); overflow: hidden; }
  .bprog i { display: block; height: 100%; background: var(--tartan); transition: width .3s var(--ease); }
  .bstep { margin: 0; }
  .bq { border: 0; border-top: 1px solid var(--line); margin: 0; padding: 14px 0 4px; display: flex; flex-direction: column; gap: 8px; min-width: 0; }
  .bq legend { font-weight: 650; padding: 0; margin-bottom: 4px; float: left; width: 100%; }
  .bq legend + * { clear: both; }
  .bq p { margin: 0; }
  .bchips { display: flex; flex-wrap: wrap; gap: 8px; }
  .bchip { font: inherit; font-size: 15px; min-height: 44px; padding: 8px 16px; border-radius: 999px; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); cursor: pointer; }
  .bchip[aria-pressed='true'] { background: var(--tartan); border-color: var(--tartan); color: var(--tartan-ink); }
  .bdays { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; }
  .bdays .bchip { padding: 8px 0; min-width: 0; }
  .bintro { font-size: 17px; margin: 0; }
  .bscale { display: grid; grid-template-columns: repeat(auto-fit, minmax(44px, 1fr)); gap: 6px; }
  .bscale .bchip { padding: 8px 0; }
  .bnum { display: flex; align-items: center; gap: 8px; }
  .bnum input { max-width: 140px; }
  input, select, textarea { font: inherit; font-size: 16px; min-height: 44px; padding: 8px 12px; border: 1px solid var(--line-2); border-radius: 12px; background: var(--panel); color: var(--ink); box-sizing: border-box; }
  textarea { width: 100%; }
  .brow { display: flex; flex-wrap: wrap; gap: 8px; align-items: flex-end; padding: 10px; border: 1px solid var(--line); border-radius: 12px; }
  .brow label { display: flex; flex-direction: column; gap: 2px; }
  .brow input[type='number'] { max-width: 90px; }
  .bnav { position: sticky; bottom: 0; display: flex; justify-content: space-between; gap: 12px; padding: 12px 0 calc(12px + env(safe-area-inset-bottom)); background: linear-gradient(transparent, var(--paper) 30%); }
  .bnav .btn { min-height: 48px; }
</style>
