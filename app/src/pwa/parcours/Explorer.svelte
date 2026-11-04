<script lang="ts">
  // Explorer : parcours balisés d'OpenStreetMap (Waymarked Trails) autour d'un lieu ou de ma position, filtres, tri, fiche.
  // Demande du réseau. La position n'est envoyée qu'arrondie à 1 km.
  import { untrack } from 'svelte';
  import { nf0, nf1 } from '../../core/util';
  import { srvBase, authH } from '../sync';
  import { P, maPosition, type Trace } from './etat.svelte';
  import FicheTrace from './FicheTrace.svelte';
  import type { Api } from './Carte.svelte';

  type Route = { id: number; name: string; route: string; network: string | null; km: number | null; from: number | null; span: number | null; roundtrip: boolean; group?: string | null; rank?: number };
  type Det = { id: number; km: number; dplus: number | null; dminus: number | null; alt: number[]; segs: [number, number][][]; diff: { effort: number; niveau: number } | null; from: number | null; boucle?: boolean };
  let { api, balises = $bindable([]), choisi = $bindable(null) }: { api?: Api; balises?: { id: number; segs: [number, number][][]; c: string; n: number }[]; choisi?: number | null } = $props();

  let lieu = $state(''); let centre: { lat: number; lon: number; nom: string } | null = $state(null);
  let routes: Route[] = $state([]); let det: Record<number, Det> = $state({}); let attente = $state(0);
  let charge = $state(false); let err = $state(''); let filtres = $state(false); let rayon = $state(10);
  let fDist = $state('tous'); let fDen = $state('tous'); let fDiff = $state(-1); let fBoucle = $state(false); let tri = $state('proche');
  let gen = 0; let enLigne = $state(navigator.onLine);
  addEventListener('online', () => (enLigne = true)); addEventListener('offline', () => (enLigne = false));

  async function get(path: string, ms = 30000) {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
    try { const r = await fetch(srvBase() + path, { headers: authH({}), cache: 'no-store', signal: ctl.signal }); if (!r.ok) throw new Error((await r.text().catch(() => '')) || `Erreur ${r.status}`); return await r.json(); }
    catch (e) { if ((e as Error).name === 'AbortError') throw new Error('Le service des parcours ne répond pas : réessaie dans un instant.'); throw e; }
    finally { clearTimeout(t); }
  }
  const long = (r: Route) => r.group === 'INT' || (r.span != null && r.span > 60) || ((det[r.id]?.km ?? r.km ?? 0) > 120);
  async function details(list: Route[], g: number) {
    const ids = list.filter((r) => !long(r) && !det[r.id]).map((r) => r.id).slice(0, 100); const lots: number[][] = []; for (let i = 0; i < ids.length; i += 8) lots.push(ids.slice(i, i + 8));
    attente = ids.length; let k = 0;
    const tache = async () => { while (k < lots.length) { const lot = lots[k++]; if (g !== gen) return;
      try { const j = await get(`/routes/details?sport=${P.sport}&lat=${centre?.lat ?? ''}&lon=${centre?.lon ?? ''}&ids=${lot.join(',')}`, 45000); if (g !== gen) return; for (const d of j.routes || []) if (d && d.id != null) det[d.id] = d; } catch { /* liste gardée sans détails */ }
      if (g !== gen) return; attente = Math.max(0, attente - lot.length); } };
    await Promise.all([tache(), tache()]); if (g === gen) attente = 0;
  }
  async function chercher() {
    if (!centre) return; const g = ++gen; charge = true; err = ''; choisi = null; routes = []; det = {};
    try {
      const j = await get(`/routes?lat=${centre.lat}&lon=${centre.lon}&km=${rayon}&sport=${P.sport}`); if (g !== gen) return;
      const vu = new Set<number>(); routes = ((j.routes || []) as Route[]).filter((r) => r && !vu.has(r.id) && vu.add(r.id));
      if (!routes.length) err = 'Aucun parcours balisé dans cette zone : agrandis le rayon, change de sport ou trace ton propre itinéraire.';
      charge = false; api?.centre(centre.lon, centre.lat, 12); details(routes, g);
    } catch (e) { if (g === gen) { err = (e as Error).message; charge = false; } }
  }
  async function autourDeMoi() { err = ''; charge = true; try { const p = await maPosition(); centre = { lat: Math.round(p.lat * 100) / 100, lon: Math.round(p.lon * 100) / 100, nom: 'Autour de moi' }; lieu = ''; await chercher(); } catch (e) { err = (e as Error).message; charge = false; } }
  async function trouverLieu() {
    if (!lieu.trim()) return; charge = true; err = '';
    try { const g = await get(`/geocode?q=${encodeURIComponent(lieu.trim())}`, 15000); centre = { lat: g.lat, lon: g.lon, nom: String(g.name).split(',').slice(0, 2).join(',') }; await chercher(); }
    catch (e) { err = (e as Error).message; charge = false; }
  }
  let sportVu = P.sport; $effect(() => { const s = P.sport; if (s !== sportVu) { sportVu = s; if (centre) untrack(chercher); } });

  const kmDe = (r: Route) => det[r.id]?.km ?? r.km ?? (long(r) ? 1e6 : null);
  const DIST: Record<string, [number, number]> = { tous: [0, 1e9], '5': [0, 5], '10': [5, 10], '20': [10, 20], '40': [20, 40], plus: [40, 1e9] };
  const DEN: Record<string, [number, number]> = { tous: [0, 1e9], plat: [0, 150], moyen: [150, 500], fort: [500, 1e9] };
  const filtre = (r: Route) => {
    const d = det[r.id]; if (d && d.km < 0.5) return false; if (fBoucle && !(r.roundtrip || d?.boucle)) return false; const km = kmDe(r);
    if (fDist !== 'tous') { if (km == null) return false; const [a, b] = DIST[fDist]; if (km < a || km >= b) return false; }
    if (fDen !== 'tous') { if (!d || d.dplus == null) return false; const [a, b] = DEN[fDen]; if (d.dplus < a || d.dplus >= b) return false; }
    if (fDiff >= 0 && (!d || !d.diff || d.diff.niveau !== fDiff)) return false; return true;
  };
  const vus = $derived.by(() => { void det; const k = (r: Route) => (tri === 'distance' ? kmDe(r) ?? 1e9 : tri === 'denivele' ? det[r.id]?.dplus ?? 1e9 : (det[r.id]?.from ?? r.from ?? 500 + (r.rank ?? 1) * 100) + (long(r) ? 1e6 : 0)); return routes.filter(filtre).sort((a, b) => k(a) - k(b)); });
  const nFiltres = $derived((fDist !== 'tous' ? 1 : 0) + (fDen !== 'tous' ? 1 : 0) + (fDiff >= 0 ? 1 : 0) + (fBoucle ? 1 : 0));
  const COUL = ['#E4572E', '#2E86AB', '#7B2CBF', '#F18F01', '#2A9D8F', '#C1121F', '#3A86FF', '#8D6E63'];
  $effect(() => { balises = vus.filter((r) => det[r.id]?.segs?.length).map((r, i) => ({ id: r.id, segs: det[r.id].segs, c: COUL[r.id % COUL.length], n: i + 1 })); });
  const NIV = ['Facile', 'Moyen', 'Difficile', 'Très difficile'];
  const NIVC = ['var(--grass)', 'var(--tartan)', 'var(--amber)', 'var(--bad)'];
  const TYPE: Record<string, string> = { hiking: 'Randonnée', foot: 'Sentier', running: 'Course', fitness_trail: 'Parcours santé', bicycle: 'Vélo', mtb: 'VTT' };
  function versTrace(r: Route): Trace | null {
    const d = det[r.id]; if (!d || !d.segs.length) return null; const pts = d.segs.flat().map((p) => [p[1], p[0]] as [number, number]);
    const prof = d.alt.length > 1 ? { d: d.alt.map((_, i) => (i / (d.alt.length - 1)) * d.km * 1000), h: d.alt } : null;
    return { id: `b${r.id}`, nom: r.name, pts, prof, km: d.km, dplus: d.dplus, dmoins: d.dminus, sport: P.sport, source: 'balise', date: Date.now() };
  }
  const fiche = $derived(choisi != null ? routes.find((r) => r.id === choisi) ?? null : null);
  const ficheT = $derived(fiche ? versTrace(fiche) : null);
  $effect(() => { const t = ficheT; if (t) { P.affiche = null; api?.fit(t.pts); } });
</script>

{#if fiche}
  {#if ficheT}<FicheTrace t={ficheT} fermer={() => (choisi = null)}>{#snippet extra()}<p class="small"><a href={`https://www.openstreetmap.org/relation/${fiche.id}`} target="_blank" rel="noopener">Voir sur OpenStreetMap</a></p>{/snippet}</FicheTrace>
  {:else}<p class="small muted"><span class="pa-spin" aria-hidden="true"></span> <span>Calcul des distances et dénivelés…</span></p><button type="button" class="btn ghost" onclick={() => (choisi = null)}>Retour</button>{/if}
{:else}
  <div class="ex-cherche">
    <input type="search" id="paLieu" bind:value={lieu} placeholder={centre ? (centre.nom === 'Autour de moi' ? 'Autour de moi' : `Autour de ${centre.nom}`) : 'Ville ou lieu (ex. Spa, Katmandou)'} onkeydown={(e) => { if (e.key === 'Enter') trouverLieu(); }} enterkeyhint="search" disabled={!enLigne} />
    <button type="button" class="btn" id="paCherche" onclick={trouverLieu} disabled={charge || !lieu.trim() || !enLigne}>Chercher</button>
  </div>
  <div class="ex-ligne">
    <button type="button" class="btn ghost" id="paMoi" onclick={autourDeMoi} disabled={charge || !enLigne}>Autour de moi</button>
    <button type="button" class="btn ghost" id="paFiltresBtn" aria-expanded={filtres} onclick={() => (filtres = !filtres)}>{nFiltres ? `Filtres (${nFiltres})` : 'Filtres'}</button>
    <select bind:value={tri} aria-label="Trier par" id="paTri"><option value="proche">Les plus proches</option><option value="distance">Les plus courts</option><option value="denivele">Le moins de dénivelé</option></select>
  </div>
  {#if !enLigne}<p class="small muted"><span>Hors connexion : la recherche de parcours balisés demande du réseau. Tes cartes téléchargées, l’itinéraire, le suivi et Mes parcours marchent sans réseau.</span></p>{/if}
  {#if filtres}
    <div class="ex-filtres" id="paFiltres">
      <label class="ex-f"><span class="small muted">Rayon de recherche</span><select bind:value={rayon} onchange={() => { if (centre) chercher(); }}>{#each [5, 10, 20, 40] as r (r)}<option value={r}>{`${r} km`}</option>{/each}</select></label>
      <div class="ex-f"><span class="small muted">Distance</span><div class="ex-chips">{#each [['tous', 'Toutes'], ['5', '< 5 km'], ['10', '5–10 km'], ['20', '10–20 km'], ['40', '20–40 km'], ['plus', '> 40 km']] as [v, l] (v)}<button type="button" class="bchip" data-fdist={v} aria-pressed={fDist === v} onclick={() => (fDist = v)}>{l}</button>{/each}</div></div>
      <div class="ex-f"><span class="small muted">Dénivelé positif</span><div class="ex-chips">{#each [['tous', 'Tous'], ['plat', '< 150 m'], ['moyen', '150–500 m'], ['fort', '> 500 m']] as [v, l] (v)}<button type="button" class="bchip" data-fden={v} aria-pressed={fDen === v} onclick={() => (fDen = v)}>{l}</button>{/each}</div></div>
      <div class="ex-f"><span class="small muted">Difficulté</span><div class="ex-chips"><button type="button" class="bchip" data-fdiff="-1" aria-pressed={fDiff < 0} onclick={() => (fDiff = -1)}>Toutes</button>{#each NIV as l, i (l)}<button type="button" class="bchip" data-fdiff={i} aria-pressed={fDiff === i} onclick={() => (fDiff = i)}>{l}</button>{/each}</div></div>
      <button type="button" class="bchip" data-fboucle aria-pressed={fBoucle} onclick={() => (fBoucle = !fBoucle)}><span>Boucles seulement</span></button>
      <p class="small muted"><span>Difficulté estimée en « kilomètres-effort » : distance + dénivelé positif ÷ 100 à pied, ÷ 45 à vélo (règle de terrain).</span></p>
      {#if nFiltres}<button type="button" class="btn ghost" id="paSansFiltre" onclick={() => { fDist = 'tous'; fDen = 'tous'; fDiff = -1; fBoucle = false; }}>Retirer les filtres</button>{/if}
    </div>
  {/if}
  {#if err}<p class="err"><span>{err}</span></p>{/if}
  {#if charge}<p class="small muted"><span class="pa-spin" aria-hidden="true"></span> <span>Recherche des parcours…</span></p>{/if}
  {#if centre && routes.length}<p class="small muted pa-centre"><span translate="no">{centre.nom}</span> · <span>{`${vus.length} parcours`}</span>{#if attente} · <span class="pa-spin" aria-hidden="true"></span> <span>Calcul des distances et dénivelés…</span>{/if}</p>{/if}
  {#if !centre && !charge}<p class="small muted"><span>Cherche un lieu ou touche « Autour de moi » pour voir les parcours balisés (GR, promenades, circuits VTT) d’OpenStreetMap.</span></p>{/if}
  <ul class="ex-liste">
    {#each vus as r, i (r.id)}
      {@const d = det[r.id]}
      <li><button type="button" class="ex-item" data-route={r.id} onclick={() => (choisi = r.id)}>
        <span class="ex-num" style="--c:{COUL[r.id % COUL.length]}">{i + 1}</span>
        <span class="ex-corps"><b translate="no">{r.name}</b>
          <span class="small muted"><span>{TYPE[r.route] || r.route}</span>{#if kmDe(r) != null && kmDe(r)! < 1e5} · <span>{`${nf1.format(kmDe(r)!)} km`}</span>{/if}{#if d && d.dplus != null} · <span>{`D+ ${nf0.format(d.dplus)} m`}</span>{/if}{#if (d?.from ?? r.from) != null} · <span>{`à ${nf1.format((d?.from ?? r.from)!)} km`}</span>{/if}{#if r.roundtrip || d?.boucle} · <span>Boucle</span>{/if}</span>
          {#if d?.diff}<span class="ex-niv" style="--c:{NIVC[d.diff.niveau]}"><span>{NIV[d.diff.niveau]}</span></span>{:else if long(r)}<span class="small muted"><span>Grand itinéraire</span></span>{/if}
        </span></button></li>
    {/each}
  </ul>
{/if}

<style>
  .ex-cherche { display: flex; gap: 8px; } .ex-cherche input { flex: 1; min-width: 0; min-height: 44px; font: inherit; font-size: 16px; padding: 0 12px; border-radius: 12px; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); }
  .ex-ligne { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 8px; } .ex-ligne select { min-height: 44px; border-radius: 12px; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); font: inherit; padding: 0 8px; flex: 1; min-width: 0; }
  .ex-ligne .btn, .ex-cherche .btn { min-height: 44px; }
  .ex-filtres { display: flex; flex-direction: column; gap: 10px; margin-top: 10px; } .ex-f { display: flex; flex-direction: column; gap: 4px; } .ex-f select { min-height: 44px; }
  .ex-chips { display: flex; flex-wrap: wrap; gap: 6px; } .ex-chips .bchip, .ex-filtres > .bchip { min-height: 40px; }
  .ex-liste { list-style: none; margin: 8px 0 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
  .ex-item { width: 100%; display: flex; gap: 10px; align-items: center; text-align: left; padding: 10px; border-radius: 14px; border: 1px solid var(--line); background: var(--panel); color: var(--ink); font: inherit; min-height: 56px; }
  .ex-num { flex: none; width: 28px; height: 28px; border-radius: 50%; background: var(--c); color: #fff; display: grid; place-items: center; font-weight: 700; font-size: 13px; }
  .ex-corps { display: flex; flex-direction: column; gap: 2px; min-width: 0; } .ex-corps b { overflow-wrap: anywhere; }
  .ex-niv { align-self: flex-start; font-size: 12px; font-weight: 600; color: var(--c); }
</style>
