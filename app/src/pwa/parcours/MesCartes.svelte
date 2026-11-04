<script lang="ts">
  // Mes cartes : télécharger la carte autour de ma position ou de la zone affichée (n'importe où dans le monde), voir la
  // taille avant, suivre le téléchargement (pause, reprise), puis afficher, mettre à jour ou supprimer.
  import { onMount } from 'svelte';
  import { nf0, nf1 } from '../../core/util';
  import { autour, type Bbox } from '../../core/zones';
  import { cartes, preparer, telechargerZone, supprimer, renommer, oublieRelief, type Carte, type Preparation } from '../cartes';
  import { P, maPosition } from './etat.svelte';
  import type { Api } from './Carte.svelte';

  let { api }: { api?: Api } = $props();
  let liste: Carte[] = $state([]); let place: { usage: number; quota: number } | null = $state(null);
  let ou: 'moi' | 'vue' = $state('moi'); let rayon = $state(10);
  let prep: Preparation | null = $state(null); let nom = $state(''); let estime = $state(false); let err = $state('');
  let encours: Record<string, number> = $state({}); const arrets: Record<string, AbortController> = {};
  let enLigne = $state(navigator.onLine); addEventListener('online', () => (enLigne = true)); addEventListener('offline', () => (enLigne = false));
  const mo = (o: number) => (o >= 1e9 ? `${nf1.format(o / 1e9)} Go` : o >= 1e6 ? `${nf0.format(o / 1e6)} Mo` : `${nf0.format(Math.max(1, o / 1e3))} Ko`);
  const date = (t: number) => new Date(t).toLocaleDateString(document.documentElement.lang || 'fr', { day: 'numeric', month: 'short', year: 'numeric' });

  async function maj() { liste = await cartes().catch(() => []); const e = await navigator.storage?.estimate?.().catch(() => null); place = e && e.quota ? { usage: e.usage ?? 0, quota: e.quota } : null; }
  onMount(() => { maj(); return () => { P.zonePrev = null; }; });

  async function zoneVoulue(): Promise<Bbox | null> {
    if (ou === 'vue') return api?.bornes() ?? null;
    const p = P.ici && Date.now() - P.ici.t < 120000 ? P.ici : await maPosition(); return autour(p.lon, p.lat, rayon);
  }
  async function estimer() {
    err = ''; prep = null; estime = true;
    try {
      const z = await zoneVoulue(); if (!z) throw new Error('Carte pas encore prête.');
      P.zonePrev = z; api?.fit(z, 14); prep = await preparer(z);
      nom = ou === 'moi' ? `Autour de ma position (${rayon} km)` : `Zone du ${date(Date.now())}`;
    } catch (e) { err = (e as Error).message; P.zonePrev = null; } finally { estime = false; }
  }
  async function lancer(id: string | null, remplace?: Carte) {
    err = ''; const ctl = new AbortController(); const cle = id ?? 'nouvelle'; arrets[cle] = ctl; encours[cle] = 0;
    try {
      const fin = await telechargerZone(id ? null : prep, nom.trim() || 'Ma zone', id, (f) => { encours[cle] = f; }, ctl.signal);
      if (remplace) await supprimer(remplace); // l'ancienne version n'est retirée qu'une fois la nouvelle complète
      prep = null; P.zonePrev = null; oublieRelief(); P.cartesV++; await maj();
      const c = liste.find((x) => x.id === fin); if (c) afficher(c);
    } catch (e) { if (!ctl.signal.aborted) err = (e as Error).message; await maj(); }
    finally { delete encours[cle]; delete arrets[cle]; }
  }
  async function mettreAJour(c: Carte) {
    err = ''; try { prep = await preparer(c.bbox, c.maxzoom); nom = c.nom; await lancer(null, c); } catch (e) { err = (e as Error).message; }
  }
  function afficher(c: Carte) { P.zonePrev = null; api?.fit(c.bbox, 15); P.feuille = 'bas'; }
  async function retirer(c: Carte) { arrets[c.id]?.abort(); await supprimer(c); oublieRelief(); P.cartesV++; await maj(); }
  let edit: string | null = $state(null); let editNom = $state('');
</script>

<div class="mc-bloc" id="paCartes">
  <b>Télécharger une carte</b>
  <p class="small muted"><span>La carte, les chemins et le relief de la zone restent sur le téléphone : carte, itinéraires, boucles et suivi marchent ensuite sans réseau, partout dans le monde.</span></p>
  <div class="mc-seg" role="group" aria-label="Zone à télécharger">
    <button type="button" aria-pressed={ou === 'moi'} data-ou="moi" onclick={() => { ou = 'moi'; prep = null; P.zonePrev = null; }}>Autour de moi</button>
    <button type="button" aria-pressed={ou === 'vue'} data-ou="vue" onclick={() => { ou = 'vue'; prep = null; P.zonePrev = null; }}>La zone affichée</button>
  </div>
  {#if ou === 'moi'}<div class="mc-chips">{#each [5, 10, 25, 40] as r (r)}<button type="button" class="bchip" data-rayon={r} aria-pressed={rayon === r} onclick={() => { rayon = r; prep = null; }}>{`${r} km`}</button>{/each}</div>
    <p class="small muted"><span>{`Un carré de ${rayon * 2} km de côté centré sur ta position.`}</span></p>
  {:else}<p class="small muted"><span>Déplace et zoome la carte sur la zone voulue (60 km de côté au plus), puis estime la taille.</span></p>{/if}
  {#if !prep}<button type="button" class="btn" id="paCEstimer" onclick={estimer} disabled={estime || !enLigne}>{estime ? 'Calcul…' : 'Voir la taille'}</button>
    {#if !enLigne}<p class="small muted"><span>Il faut du réseau pour télécharger une carte (wifi conseillé).</span></p>{/if}
  {:else}
    <p class="mc-taille" id="paCTaille"><b>{`≈ ${mo(prep.taille)}`}</b> <span class="small muted">{`${nf0.format(prep.tuiles)} tuiles de carte, relief compris`}</span></p>
    <input class="mc-nom" bind:value={nom} maxlength="60" aria-label="Nom de la carte" />
    <div class="mc-act"><button type="button" class="btn" id="paCGo" onclick={() => lancer(null)} disabled={'nouvelle' in encours}>Télécharger</button><button type="button" class="btn ghost" onclick={() => { prep = null; P.zonePrev = null; }}>Annuler</button></div>
  {/if}
  {#if 'nouvelle' in encours}<div class="mc-prog" role="progressbar" aria-valuenow={Math.round(encours.nouvelle * 100)} aria-valuemin="0" aria-valuemax="100"><i style="width:{(encours.nouvelle * 100).toFixed(1)}%"></i></div><p class="small muted"><span>{`Téléchargement : ${nf0.format(encours.nouvelle * 100)} %`}</span> <button type="button" class="lien" onclick={() => arrets.nouvelle?.abort()}>Pause</button></p>{/if}
  {#if err}<p class="err" id="paCErr"><span>{err}</span></p>{/if}
</div>

<div class="mc-bloc">
  <b>Mes cartes</b>
  {#if place}<p class="small muted"><span>{`Place utilisée sur le téléphone : ${mo(place.usage)} sur ${mo(place.quota)}.`}</span></p>{/if}
  {#if !liste.length}<p class="small muted"><span>Aucune carte téléchargée pour l’instant.</span></p>{/if}
  <ul class="mc-liste">
    {#each liste as c (c.id)}
      {@const p = encours[c.id]}{@const vieille = c.type === 'zone' && Date.now() - c.date > 30 * 864e5}
      <li data-carte={c.id}>
        <span class="mc-c">{#if edit === c.id}<input class="mc-nom" bind:value={editNom} maxlength="60" aria-label="Nom de la carte" onkeydown={async (e) => { if (e.key === 'Enter') { await renommer(c.id, editNom); edit = null; maj(); } }} />{:else}<b translate="no">{c.nom}</b>{/if}
          <span class="small muted">{#if p != null}<span>{`Téléchargement : ${nf0.format(p * 100)} %`}</span>{:else if c.complete}<span>{`${mo(c.taille)} · ${date(c.date)}`}</span>{#if vieille} · <span>mise à jour conseillée</span>{/if}{:else}<span>{`Interrompu · ${nf0.format((c.avance ?? 0) * 100)} %`}</span>{/if}</span></span>
        <span class="mc-act">
          {#if c.complete}<button type="button" class="btn" data-voir={c.id} onclick={() => afficher(c)}>Afficher</button>{/if}
          {#if !c.complete && p == null && c.type === 'zone'}<button type="button" class="btn" data-reprendre={c.id} onclick={() => lancer(c.id)} disabled={!enLigne}>Reprendre</button>{/if}
          {#if p != null}<button type="button" class="btn ghost" onclick={() => arrets[c.id]?.abort()}>Pause</button>{/if}
          {#if c.complete && c.type === 'zone' && enLigne}<button type="button" class="btn ghost" data-maj={c.id} onclick={() => mettreAJour(c)}>Mettre à jour</button>{/if}
          {#if c.type === 'zone' && edit !== c.id}<button type="button" class="btn ghost" onclick={() => { edit = c.id; editNom = c.nom; }}>Renommer</button>{/if}
          {#if edit === c.id}<button type="button" class="btn" onclick={async () => { await renommer(c.id, editNom); edit = null; maj(); }}>OK</button>{/if}
          <button type="button" class="btn ghost" data-suppr={c.id} onclick={() => retirer(c)}>Supprimer</button>
        </span>
      </li>
    {/each}
  </ul>
  <p class="small muted"><span>Carte : Protomaps, données © les contributeurs d’OpenStreetMap (ODbL), mises à jour chaque jour. Relief : Terrain Tiles (AWS Open Data). Sans réseau, pas de recherche de lieu par son nom : déplace la carte.</span></p>
</div>

<style>
  .mc-bloc { display: flex; flex-direction: column; gap: 8px; padding-bottom: 12px; margin-bottom: 12px; border-bottom: 1px solid var(--line); }
  .mc-seg { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
  .mc-seg button { min-height: 44px; border-radius: 12px; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); font: 600 14px var(--f-body); }
  .mc-seg button[aria-pressed='true'] { background: var(--ink); color: var(--paper); border-color: var(--ink); }
  .mc-chips { display: flex; gap: 6px; flex-wrap: wrap; } .mc-chips .bchip { min-height: 40px; }
  .mc-taille { margin: 0; font-size: 18px; }
  .mc-nom { min-height: 44px; font: inherit; font-size: 16px; padding: 0 12px; border-radius: 12px; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); width: 100%; box-sizing: border-box; }
  .mc-act { display: flex; flex-wrap: wrap; gap: 6px; } .mc-act .btn, .mc-bloc > .btn { min-height: 44px; }
  .mc-prog { height: 8px; border-radius: 4px; background: var(--line); overflow: hidden; } .mc-prog i { display: block; height: 100%; background: var(--tartan); transition: width .3s; }
  .mc-liste { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
  .mc-liste li { display: flex; flex-direction: column; gap: 6px; padding: 10px 0; border-bottom: 1px solid var(--line); } .mc-liste li:last-child { border-bottom: 0; }
  .mc-c { display: flex; flex-direction: column; gap: 2px; min-width: 0; } .mc-c b { overflow-wrap: anywhere; }
  .lien { border: 0; background: none; color: var(--tartan); font: inherit; font-weight: 600; text-decoration: underline; min-height: 44px; padding: 0 6px; }
</style>
