<script lang="ts">
  // Mes parcours : itinéraires gardés, sorties enregistrées, GPX importés (de Wikiloc, Komoot, d'un ami…). Tout reste
  // sur le téléphone et marche sans réseau.
  import { onMount } from 'svelte';
  import { nf0, nf1 } from '../../core/util';
  import { lireGpx, lonLats } from '../../core/gpx';
  import { P, chargerBiblio, garder, nouvelId, type Trace } from './etat.svelte';
  import { avecRelief } from './calcul';
  import FicheTrace from './FicheTrace.svelte';
  import type { Api } from './Carte.svelte';

  let { api }: { api?: Api } = $props();
  let ouvert: string | null = $state(null); let err = $state(''); let charge = $state(false);
  onMount(() => { chargerBiblio(); });
  const SRC: Record<Trace['source'], string> = { itineraire: 'Itinéraire', boucle: 'Boucle', enregistrement: 'Sortie', import: 'GPX', balise: 'Balisé' };
  const t = $derived(ouvert ? P.biblio.find((x) => x.id === ouvert) ?? null : null);
  function voir(x: Trace) { ouvert = x.id; P.affiche = x; P.trace = null; api?.fit(x.pts); }
  async function importer(f: File) {
    err = ''; charge = true;
    try {
      if (f.size > 20e6) throw new Error('Fichier trop gros pour un GPX.');
      const g = lireGpx(await f.text()); if (!g || g.pts.length < 2) throw new Error('Ce fichier n’est pas un GPX avec une trace ou un itinéraire.');
      const pts = lonLats(g); const alt = g.pts.map((p) => p[2]);
      const c = await avecRelief(pts, alt.some((a) => a != null) ? alt : null, true);
      const x: Trace = { id: nouvelId(), nom: g.nom || f.name.replace(/\.gpx$/i, ''), pts, prof: c.prof, km: c.km, dplus: c.dplus, dmoins: c.dmoins, sport: P.sport, source: 'import', date: Date.now(), points: g.points };
      await garder(x); voir(x);
    } catch (e) { err = (e as Error).message; } finally { charge = false; }
  }
</script>

{#if t}
  <FicheTrace {t} enBiblio fermer={() => { ouvert = null; P.affiche = null; }} />
{:else}
  <div class="mp-act">
    <label class="btn" id="paImport"><span>Importer un GPX</span><input type="file" accept=".gpx,application/gpx+xml,application/xml,text/xml" hidden onchange={(e) => { const f = (e.currentTarget as HTMLInputElement).files?.[0]; if (f) importer(f); (e.currentTarget as HTMLInputElement).value = ''; }} /></label>
  </div>
  {#if charge}<p class="small muted"><span class="pa-spin" aria-hidden="true"></span> <span>Lecture du fichier…</span></p>{/if}
  {#if err}<p class="err" id="paMErr"><span>{err}</span></p>{/if}
  {#if !P.biblio.length}<p class="small muted"><span>Rien pour l’instant. Garde un itinéraire, enregistre une sortie ou importe un GPX (de Wikiloc, Komoot ou d’un ami) : il sera ici, même sans réseau.</span></p>{/if}
  <ul class="mp-liste">
    {#each P.biblio as x (x.id)}
      <li><button type="button" class="mp-item" data-biblio={x.id} onclick={() => voir(x)}>
        <span class="mp-src">{SRC[x.source]}</span>
        <span class="mp-c"><b translate="no">{x.nom}</b><span class="small muted"><span>{`${nf1.format(x.km)} km`}</span>{#if x.dplus != null} · <span>{`D+ ${nf0.format(x.dplus)} m`}</span>{/if} · <span translate="no">{new Date(x.date).toLocaleDateString(document.documentElement.lang || 'fr', { day: 'numeric', month: 'short', year: 'numeric' })}</span></span></span>
      </button></li>
    {/each}
  </ul>
{/if}

<style>
  .mp-act { display: flex; gap: 8px; margin-bottom: 8px; } .mp-act .btn { min-height: 44px; display: inline-flex; align-items: center; cursor: pointer; }
  .mp-liste { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
  .mp-item { width: 100%; display: flex; gap: 10px; align-items: center; text-align: left; padding: 10px; border-radius: 14px; border: 1px solid var(--line); background: var(--panel); color: var(--ink); font: inherit; min-height: 56px; }
  .mp-src { flex: none; font-size: 11.5px; font-weight: 700; padding: 4px 8px; border-radius: 999px; background: var(--panel-2); color: var(--ink-2); }
  .mp-c { display: flex; flex-direction: column; gap: 2px; min-width: 0; } .mp-c b { overflow-wrap: anywhere; }
</style>
