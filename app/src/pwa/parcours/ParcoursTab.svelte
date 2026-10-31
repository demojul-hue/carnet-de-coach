<script lang="ts">
  // Parcours balisés d'OpenStreetMap autour de toi ou d'un lieu (course, vélo, randonnée), aperçu et export GPX
  // à importer dans l'appli COROS ou Garmin Connect, qui l'envoie à la montre.
  import { nf1 } from '../../core/util';
  import { srvBase, authH } from '../sync';
  import { profil } from '../../ui/sport';

  type Sport = 'run' | 'bike' | 'hike';
  type Route = { id: number; name: string; route: string; network: string | null; ref: string | null; km: number | null; from: number | null; roundtrip: boolean };
  let sport: Sport = $state(profil() === 'cycliste' ? 'bike' : 'run');
  let rayon = $state(10);
  let lieu = $state('');
  let centre: { lat: number; lon: number; nom: string } | null = $state(null);
  let routes: Route[] = $state([]);
  let charge = $state(false); let err = $state('');
  let ouvert: { id: number; km: number; segs: [number, number][][] } | null = $state(null);
  let choisi: Route | null = $state(null);

  const base = () => srvBase();
  async function get(path: string) {
    const r = await fetch(base() + path, { headers: authH(), cache: 'no-store' });
    if (!r.ok) throw new Error((await r.text().catch(() => '')) || `Erreur ${r.status}`);
    return r.json();
  }
  async function chercher() {
    if (!centre) return; charge = true; err = ''; ouvert = null; choisi = null;
    try { const j = await get(`/routes?lat=${centre.lat}&lon=${centre.lon}&km=${rayon}&sport=${sport}`); routes = j.routes || []; if (!routes.length) err = 'Aucun parcours balisé dans cette zone : agrandis le rayon ou change de sport.'; }
    catch (e) { err = (e as Error).message; routes = []; } finally { charge = false; }
  }
  function autourDeMoi() {
    err = ''; if (!navigator.geolocation) { err = 'Ton téléphone ne donne pas sa position : cherche un lieu.'; return; }
    charge = true;
    navigator.geolocation.getCurrentPosition((p) => { centre = { lat: Math.round(p.coords.latitude * 100) / 100, lon: Math.round(p.coords.longitude * 100) / 100, nom: 'Autour de moi' }; chercher(); },
      () => { charge = false; err = 'Position refusée ou indisponible : cherche un lieu à la place.'; }, { maximumAge: 600000, timeout: 15000 });
  }
  async function trouverLieu() {
    if (!lieu.trim()) return; charge = true; err = '';
    try { const g = await get(`/geocode?q=${encodeURIComponent(lieu.trim())}`); centre = { lat: g.lat, lon: g.lon, nom: String(g.name).split(',').slice(0, 2).join(',') }; await chercher(); }
    catch (e) { err = (e as Error).message; charge = false; }
  }
  async function ouvrir(r: Route) {
    choisi = r; ouvert = null; err = '';
    try { ouvert = await get(`/routes/${r.id}`); } catch (e) { err = (e as Error).message; }
  }
  async function gpx() {
    if (!choisi) return;
    const url = `${base()}/routes/${choisi.id}.gpx?name=${encodeURIComponent(choisi.name)}`;
    try {
      const r = await fetch(url, { headers: authH() }); const b = await r.blob();
      const nom = (choisi.name.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'parcours') + '.gpx';
      const f = new File([b], nom, { type: 'application/gpx+xml' });
      const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
      if (nav.canShare && nav.canShare({ files: [f] })) { await navigator.share({ files: [f], title: choisi.name }); return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = nom; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    } catch (e) { if ((e as Error).name !== 'AbortError') err = (e as Error).message; }
  }
  // aperçu : projection simple (équirectangulaire), assez juste à l'échelle d'un parcours
  const apercu = $derived.by(() => {
    if (!ouvert || !ouvert.segs.length) return null;
    const pts = ouvert.segs.flat(); const lat0 = pts.reduce((s, p) => s + p[0], 0) / pts.length; const k = Math.cos((lat0 * Math.PI) / 180);
    const xs = pts.map((p) => p[1] * k), ys = pts.map((p) => -p[0]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); const s = 300 / Math.max(x1 - x0, y1 - y0, 1e-6);
    const W = (x1 - x0) * s + 20, H = (y1 - y0) * s + 20;
    const d = ouvert.segs.map((seg) => 'M' + seg.map((p) => `${((p[1] * k - x0) * s + 10).toFixed(1)},${((-p[0] - y0) * s + 10).toFixed(1)}`).join('L')).join('');
    const st = ouvert.segs[0][0]; return { W, H, d, sx: (st[1] * k - x0) * s + 10, sy: (-st[0] - y0) * s + 10 };
  });
  const TYPE: Record<string, string> = { hiking: 'Randonnée', foot: 'Sentier', running: 'Course', fitness_trail: 'Parcours santé', bicycle: 'Vélo', mtb: 'VTT' };
  const RESEAU: Record<string, string> = { lwn: 'local', rwn: 'régional', nwn: 'national', iwn: 'international', lcn: 'local', rcn: 'régional', ncn: 'national', icn: 'international' };
</script>

<div class="tabhead"><span class="eyebrow">Parcours</span><h2>Trouver un parcours</h2>
  <p class="lede"><span>Les parcours balisés d’OpenStreetMap autour de toi ou d’un lieu, à exporter en GPX vers ta montre.</span> <span>Gratuit, sans compte.</span></p></div>

<div class="card pa-form">
  <div class="pa-seg" role="group" aria-label="Sport">
    {#each [['run', 'Course'], ['bike', 'Vélo'], ['hike', 'Randonnée']] as [v, l] (v)}<button type="button" data-psport={v} aria-pressed={sport === v} onclick={() => { sport = v as Sport; if (centre) chercher(); }}>{l}</button>{/each}
  </div>
  <button type="button" class="btn" id="paMoi" onclick={autourDeMoi} disabled={charge}>Autour de moi</button>
  <div class="pa-lieu"><input type="text" id="paLieu" bind:value={lieu} placeholder="Ville ou lieu (ex. Spa, Kathmandou)" onkeydown={(e) => { if (e.key === 'Enter') trouverLieu(); }} /><button type="button" class="btn ghost" id="paCherche" onclick={trouverLieu} disabled={charge}>Chercher</button></div>
  <label class="pa-rayon"><span class="small muted">Rayon</span><select bind:value={rayon} onchange={() => { if (centre) chercher(); }}>{#each [5, 10, 20, 40] as r (r)}<option value={r}>{`${r} km`}</option>{/each}</select></label>
  <p class="small muted"><span>Ta position est arrondie à 1 km avant d’être envoyée.</span></p>
</div>

{#if err}<p class="err"><span>{err}</span></p>{/if}
{#if charge}<p class="small muted"><span>Recherche des parcours…</span></p>{/if}

{#if centre && routes.length}
  <p class="small muted pa-centre"><span translate="no">{centre.nom}</span> · <span>{`${routes.length} parcours`}</span></p>
  <ul class="pa-list">
    {#each routes as r (r.id)}
      <li class="card" class:on={choisi?.id === r.id}>
        <button type="button" class="pa-item" data-route={r.id} onclick={() => ouvrir(r)}>
          <b translate="no">{r.name}</b>
          <span class="small muted"><span>{TYPE[r.route] || r.route}</span>{#if r.network && RESEAU[r.network]} · <span>{`réseau ${RESEAU[r.network]}`}</span>{/if}{#if r.km} · <span>{`${nf1.format(r.km)} km`}</span>{/if}{#if r.from != null} · <span>{`à ${nf1.format(r.from)} km`}</span>{/if}{#if r.roundtrip} · <span>Boucle</span>{/if}</span>
        </button>
        {#if choisi?.id === r.id}
          {#if apercu && ouvert}
            <svg class="pa-svg" viewBox="0 0 {apercu.W} {apercu.H}" role="img" aria-label="Tracé du parcours"><path d={apercu.d} /><circle cx={apercu.sx} cy={apercu.sy} r="6" /></svg>
            <p class="small"><b>{`${nf1.format(ouvert.km)} km`}</b> <span class="muted">{ouvert.segs.length > 1 ? 'Tracé en plusieurs morceaux dans OpenStreetMap : vérifie-le avant de partir.' : ''}</span></p>
            <div class="pa-act"><button type="button" class="btn" id="paGpx" onclick={gpx}>Exporter en GPX</button><a class="btn ghost" href={`https://www.openstreetmap.org/relation/${r.id}`} target="_blank" rel="noopener">Voir sur la carte</a></div>
            <details class="small"><summary>Envoyer sur ma montre</summary>
              <p><b>COROS</b> : <span>dans l’appli COROS, importe le fichier GPX dans tes parcours, puis synchronise la montre.</span></p>
              <p><b>Garmin</b> : <span>sur Garmin Connect (site web), importe le fichier GPX dans les parcours, puis envoie-le à ta montre.</span></p>
            </details>
          {:else}<p class="small muted"><span>Chargement du tracé…</span></p>{/if}
        {/if}
      </li>
    {/each}
  </ul>
{/if}
<p class="small muted pa-osm"><span>Données</span> <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© les contributeurs d’OpenStreetMap</a></p>

<style>
  .pa-form { display: flex; flex-direction: column; gap: 10px; }
  .pa-seg { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
  .pa-seg button { min-height: 44px; border-radius: 12px; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); font: 600 14px var(--f-body); cursor: pointer; }
  .pa-seg button[aria-pressed='true'] { background: var(--ink); color: var(--paper); border-color: var(--ink); }
  .pa-lieu { display: grid; grid-template-columns: 1fr auto; gap: 8px; }
  .pa-lieu input, .pa-rayon select { font: inherit; font-size: 16px; min-height: 44px; padding: 8px 12px; border: 1px solid var(--line-2); border-radius: 12px; background: var(--panel); color: var(--ink); width: 100%; box-sizing: border-box; min-width: 0; }
  .pa-rayon { display: flex; flex-direction: column; gap: 4px; }
  .pa-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
  .pa-list li { padding: 0; overflow: hidden; display: flex; flex-direction: column; gap: 8px; }
  .pa-list li.on { padding-bottom: 14px; }
  .pa-list li > :not(.pa-item) { margin: 0 16px; }
  .pa-item { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; padding: 14px 16px; min-height: 56px; border: 0; background: none; color: var(--ink); font: inherit; text-align: left; cursor: pointer; width: 100%; }
  .pa-svg { width: calc(100% - 32px); max-height: 280px; background: var(--panel-2); border-radius: 12px; }
  .pa-svg path { fill: none; stroke: var(--tartan); stroke-width: 4; stroke-linejoin: round; stroke-linecap: round; }
  .pa-svg circle { fill: var(--grass); stroke: var(--panel); stroke-width: 2; }
  .pa-act { display: flex; flex-wrap: wrap; gap: 8px; }
  .pa-centre, .pa-osm { margin: 10px 0; }
  p { margin: 0; }
</style>
