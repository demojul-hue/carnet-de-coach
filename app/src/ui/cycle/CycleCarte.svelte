<script lang="ts">
  // Carte « Mon cycle » de la page Aujourd'hui : jour et phase estimée, prochaines règles, conseil honnête, alertes de santé,
  // « Mes règles ont commencé », symptômes du jour, historique. Tout reste sur le téléphone.
  import { cite } from '../../core/sources';
  import { PHASE_TXT, SRC_PHASE, nettoyer } from '../../core/cycle';
  import { getCycle, setCycle, etatCycle } from '../cycle.svelte';

  let { today }: { today: number } = $props();
  let c = $state(getCycle());
  const e = $derived.by(() => { void c; return etatCycle(today); });
  const iso = (x: number) => new Date(x).toISOString().slice(0, 10);
  const auj = $derived(iso(today));
  const fd = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString('fr-BE', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  let panneau: null | 'regles' | 'sympt' | 'histo' = $state(null);
  let dateRegles = $state(new Date().toISOString().slice(0, 10));
  let niveau: 1 | 2 | 3 = $state(1); let types: string[] = $state([]); let msg = $state('');
  const TYPES = ['crampes', 'fatigue', 'maux de tête', 'ventre gonflé', 'humeur', 'sommeil'];
  const symptAuj = $derived(c.symptomes.find((s) => s.date === auj));
  function sauver(n: typeof c) { c = n; setCycle(n); }
  function regles() { if (!dateRegles || dateRegles > auj) return; sauver({ ...c, debuts: nettoyer([...c.debuts, dateRegles]) }); panneau = null; msg = 'Noté : le calendrier se met à jour.'; }
  function symptomes() {
    sauver({ ...c, symptomes: [...c.symptomes.filter((s) => s.date !== auj), { date: auj, niveau, types }].slice(-120) }); panneau = null;
    msg = niveau >= 3 ? 'Symptômes forts notés : la séance dure du jour devient un footing.' : 'Noté.';
  }
  const retirer = (d: string) => sauver({ ...c, debuts: c.debuts.filter((x) => x !== d) });
</script>

<div class="card cy" id="cyCard">
  <div class="cy-h"><b>Mon cycle</b>{#if e.jour}<span class="chip info"><span>{`Jour ${e.jour}`}</span>{#if e.phase} · <span>{PHASE_TXT[e.phase].nom}</span>{/if}</span>{/if}</div>
  {#if !e.dernier}
    <p class="small"><span>Note le premier jour de tes prochaines règles : Tempo calcule ton cycle et prévoit les suivantes.</span></p>
  {:else}
    {#if e.retard}<p><span>{`Règles attendues depuis ${e.retard} jour${e.retard > 1 ? 's' : ''}.`}</span> <span>Note-les dès qu’elles arrivent.</span></p>
    {:else}<p class="small"><span>Prochaines règles vers le</span> <b>{fd(e.prochaines[0])}</b>{#if e.ovulation && e.ovulation >= auj} · <span>ovulation estimée vers le</span> <b>{fd(e.ovulation)}</b>{/if}</p>{/if}
    {#if e.phase}<p class="small"><span>{PHASE_TXT[e.phase].conseil}</span> {@html cite(...SRC_PHASE[e.phase])}</p>{/if}
    <p class="small muted"><span>{e.source === 'notes' ? `Cycle de ${e.longueur} jours, d’après tes cycles notés.` : `Cycle de ${e.longueur} jours ${e.source === 'bilan' ? '(ton bilan)' : '(valeur par défaut)'} : il s’affine à chaque cycle noté.`}</span> <span>Phases estimées d’après le calendrier.</span></p>
  {/if}
  {#each e.alertes as a (a.id)}<p class="cy-alerte"><span class="chip bad">santé</span> <span>{a.texte}</span> {@html cite(...a.src)}</p>{/each}
  {#if symptAuj}<p class="small"><span>{symptAuj.niveau >= 3 ? 'Symptômes forts aujourd’hui : séance dure remplacée par un footing.' : symptAuj.niveau === 2 ? 'Symptômes moyens aujourd’hui : écoute tes sensations.' : 'Symptômes légers aujourd’hui.'}</span></p>{/if}
  {#if msg}<p class="small cy-ok"><span>{msg}</span></p>{/if}

  <div class="cy-act">
    <button type="button" class="btn ghost" id="cyRegles" aria-expanded={panneau === 'regles'} onclick={() => (panneau = panneau === 'regles' ? null : 'regles')}>Mes règles ont commencé</button>
    <button type="button" class="btn ghost" id="cySympt" aria-expanded={panneau === 'sympt'} onclick={() => (panneau = panneau === 'sympt' ? null : 'sympt')}>Symptômes du jour</button>
  </div>
  {#if panneau === 'regles'}
    <div class="cy-p"><label><span class="small muted">Premier jour</span><input type="date" id="cyDate" bind:value={dateRegles} max={auj}></label><button type="button" class="btn" id="cyReglesOk" onclick={regles}>Enregistrer</button></div>
  {:else if panneau === 'sympt'}
    <div class="cy-p">
      <div class="cy-niv" role="radiogroup" aria-label="Intensité">{#each [[1, 'Légers'], [2, 'Moyens'], [3, 'Forts']] as [v, l] (v)}<button type="button" class="bchip" role="radio" data-cyniv={v} aria-checked={niveau === v} aria-pressed={niveau === v} onclick={() => (niveau = v as 1 | 2 | 3)}>{l}</button>{/each}</div>
      <div class="cy-niv" role="group" aria-label="Symptômes">{#each TYPES as t (t)}<button type="button" class="bchip" aria-pressed={types.includes(t)} onclick={() => (types = types.includes(t) ? types.filter((x) => x !== t) : [...types, t])}>{t}</button>{/each}</div>
      <p class="small muted"><span>« Forts » : la séance dure du jour devient un footing. Rien d’autre ne change d’office : l’effet du cycle est minime en moyenne et varie d’une femme à l’autre.</span> {@html cite('mcnulty2020')}</p>
      <button type="button" class="btn" id="cySymptOk" onclick={symptomes}>Enregistrer</button>
    </div>
  {/if}
  <details class="small cy-histo"><summary>Historique et réglages</summary>
    <ul>{#each [...c.debuts].reverse().slice(0, 12) as d (d)}<li><span>{fd(d)}</span><button type="button" class="cy-x" aria-label="Retirer cette date" onclick={() => retirer(d)}>×</button></li>{/each}</ul>
    <label class="cy-l"><input type="checkbox" checked={!!c.contraception} onchange={(ev) => sauver({ ...c, contraception: (ev.currentTarget as HTMLInputElement).checked })}> <span>Contraception hormonale (pas de phases naturelles)</span></label>
    <label class="cy-l"><span>Durée des règles</span><select value={c.duree ?? 5} onchange={(ev) => sauver({ ...c, duree: +(ev.currentTarget as HTMLSelectElement).value })}>{#each [3, 4, 5, 6, 7, 8] as n (n)}<option value={n}>{`${n} jours`}</option>{/each}</select></label>
    <p class="muted"><span>Ces données restent sur ton téléphone : elles ne sont ni envoyées au serveur ni montrées à tes amis.</span></p>
  </details>
</div>

<style>
  .cy { display: flex; flex-direction: column; gap: 8px; margin-top: 12px; border-left: 4px solid #D9577A; }
  .cy p { margin: 0; }
  .cy-h { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .cy-act { display: flex; flex-wrap: wrap; gap: 8px; }
  .cy-p { display: flex; flex-direction: column; gap: 10px; padding: 12px; border-radius: 12px; background: var(--panel-2); }
  .cy-p label { display: flex; flex-direction: column; gap: 4px; }
  .cy-p input, .cy-l select { font: inherit; font-size: 16px; min-height: 44px; padding: 8px 12px; border: 1px solid var(--line-2); border-radius: 12px; background: var(--panel); color: var(--ink); }
  .cy-niv { display: flex; flex-wrap: wrap; gap: 6px; }
  .bchip { font: inherit; font-size: 14px; min-height: 44px; padding: 8px 14px; border-radius: 999px; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); cursor: pointer; touch-action: manipulation; }
  .bchip[aria-pressed='true'] { background: var(--ink); color: var(--paper); border-color: var(--ink); font-weight: 650; }
  .cy-alerte { padding: 8px 10px; border-radius: 10px; background: color-mix(in srgb, var(--bad) 10%, transparent); }
  .cy-ok { color: var(--grass); }
  .cy-histo summary { min-height: 44px; display: flex; align-items: center; cursor: pointer; }
  .cy-histo ul { list-style: none; margin: 0 0 8px; padding: 0; }
  .cy-histo li { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--line); }
  .cy-x { border: 0; background: none; color: var(--ink-2); font-size: 22px; min-width: 44px; min-height: 44px; cursor: pointer; }
  .cy-l { display: flex; align-items: center; gap: 8px; min-height: 44px; flex-wrap: wrap; }
  .cy-l input { width: 22px; height: 22px; }
</style>
