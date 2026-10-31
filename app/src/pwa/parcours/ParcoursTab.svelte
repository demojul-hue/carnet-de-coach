<script lang="ts">
  // Parcours balisés d'OpenStreetMap autour de toi ou d'un lieu (course, vélo, randonnée). La liste s'affiche tout de
  // suite ; longueur, dénivelé et difficulté arrivent ensuite par petits paquets, et les filtres s'appliquent au fur et
  // à mesure. Export GPX à importer dans l'appli COROS ou Garmin Connect, qui l'envoie à la montre.
  import { nf0, nf1 } from '../../core/util';
  import { srvBase, authH } from '../sync';
  import { profil } from '../../ui/sport';

  type Sport = 'run' | 'bike' | 'hike';
  type Route = { id: number; name: string; route: string; network: string | null; km: number | null; from: number | null; span: number | null; roundtrip: boolean; group?: string | null; rank?: number };
  type Det = { id: number; km: number; dplus: number | null; dminus: number | null; alt: number[]; segs: [number, number][][]; diff: { effort: number; niveau: number } | null; from: number | null; boucle?: boolean };
  let sport: Sport = $state(profil() === 'cycliste' ? 'bike' : 'run');
  let rayon = $state(10);
  let lieu = $state('');
  let centre: { lat: number; lon: number; nom: string } | null = $state(null);
  let routes: Route[] = $state([]);
  let det: Record<number, Det> = $state({});
  let attente = $state(0);
  let charge = $state(false); let err = $state('');
  let choisi: number | null = $state(null);
  // filtres
  let fDist = $state('tous'); let fDen = $state('tous'); let fDiff = $state(-1); let fBoucle = $state(false); let tri = $state('proche');
  let gen = 0;

  const base = () => srvBase();
  async function get(path: string, ms = 30000) {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
    try {
      const r = await fetch(base() + path, { headers: authH(), cache: 'no-store', signal: ctl.signal });
      if (!r.ok) throw new Error((await r.text().catch(() => '')) || `Erreur ${r.status}`);
      return await r.json();
    } catch (e) { if ((e as Error).name === 'AbortError') throw new Error('Le service des parcours ne répond pas : réessaie dans un instant.'); throw e; }
    finally { clearTimeout(t); }
  }
  // grands itinéraires (GR, EuroVelo) : trop longs pour un calcul de dénivelé, gardés en fin de liste
  const long = (r: Route) => r.group === 'INT' || (r.span != null && r.span > 60) || ((det[r.id]?.km ?? r.km ?? 0) > 120);
  // détails de tous les parcours (pas seulement les premiers) : sinon les filtres écartent ceux qui n'en ont pas.
  // Paquets de 8 (limite du serveur), deux à la fois.
  async function details(list: Route[], g: number) {
    const ids = list.filter((r) => !long(r) && !det[r.id]).map((r) => r.id).slice(0, 100);
    const lots: number[][] = []; for (let i = 0; i < ids.length; i += 8) lots.push(ids.slice(i, i + 8));
    attente = ids.length; let k = 0;
    const tache = async () => {
      while (k < lots.length) {
        const lot = lots[k++]; if (g !== gen) return;
        try { const j = await get(`/routes/details?sport=${sport}&lat=${centre?.lat ?? ''}&lon=${centre?.lon ?? ''}&ids=${lot.join(',')}`, 45000); if (g !== gen) return; for (const d of j.routes || []) if (d && d.id != null) det[d.id] = d; }
        catch { /* on garde la liste, sans détails pour ce paquet */ }
        if (g !== gen) return; attente = Math.max(0, attente - lot.length);
      }
    };
    await Promise.all([tache(), tache()]);
    if (g === gen) attente = 0;
  }
  async function chercher() {
    if (!centre) return; const g = ++gen; charge = true; err = ''; choisi = null; routes = []; det = {};
    try {
      const j = await get(`/routes?lat=${centre.lat}&lon=${centre.lon}&km=${rayon}&sport=${sport}`);
      if (g !== gen) return; const vu = new Set<number>(); routes = ((j.routes || []) as Route[]).filter((r) => r && !vu.has(r.id) && vu.add(r.id));
      if (!routes.length) err = 'Aucun parcours balisé dans cette zone : agrandis le rayon ou change de sport.';
      charge = false; details(routes, g);
    } catch (e) { if (g === gen) { err = (e as Error).message; routes = []; charge = false; } }
  }
  function autourDeMoi() {
    err = ''; if (!navigator.geolocation) { err = 'Ton téléphone ne donne pas sa position : cherche un lieu.'; return; }
    charge = true;
    navigator.geolocation.getCurrentPosition((p) => { centre = { lat: Math.round(p.coords.latitude * 100) / 100, lon: Math.round(p.coords.longitude * 100) / 100, nom: 'Autour de moi' }; chercher(); },
      () => { charge = false; err = 'Position refusée ou indisponible : cherche un lieu à la place.'; }, { maximumAge: 600000, timeout: 15000 });
  }
  async function trouverLieu() {
    if (!lieu.trim()) return; charge = true; err = '';
    try { const g = await get(`/geocode?q=${encodeURIComponent(lieu.trim())}`, 15000); centre = { lat: g.lat, lon: g.lon, nom: String(g.name).split(',').slice(0, 2).join(',') }; await chercher(); }
    catch (e) { err = (e as Error).message; charge = false; }
  }
  async function gpx(r: Route) {
    const url = `${base()}/routes/${r.id}.gpx?sport=${sport}&name=${encodeURIComponent(r.name)}`;
    try {
      const res = await fetch(url, { headers: authH() }); if (!res.ok) throw new Error(await res.text()); const b = await res.blob();
      const nom = (r.name.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'parcours') + '.gpx';
      const f = new File([b], nom, { type: 'application/gpx+xml' });
      const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
      if (nav.canShare && nav.canShare({ files: [f] })) { await navigator.share({ files: [f], title: r.name }); return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = nom; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    } catch (e) { if ((e as Error).name !== 'AbortError') err = (e as Error).message; }
  }

  // grands itinéraires sans détails : comptés comme « > 40 km »
  const kmDe = (r: Route) => det[r.id]?.km ?? r.km ?? (long(r) ? 1e6 : null);
  const DIST: Record<string, [number, number]> = { tous: [0, 1e9], '5': [0, 5], '10': [5, 10], '20': [10, 20], '40': [20, 40], plus: [40, 1e9] };
  const DEN: Record<string, [number, number]> = { tous: [0, 1e9], plat: [0, 150], moyen: [150, 500], fort: [500, 1e9] };
  const filtre = (r: Route) => {
    // simples tronçons de moins de 500 m (passages, liaisons) : pas des parcours
    if (det[r.id] && det[r.id].km < 0.5) return false;
    if (fBoucle && !(r.roundtrip || det[r.id]?.boucle)) return false;
    const d = det[r.id]; const km = kmDe(r);
    if (fDist !== 'tous') { if (km == null) return false; const [a, b] = DIST[fDist]; if (km < a || km >= b) return false; }
    if (fDen !== 'tous') { if (!d || d.dplus == null) return false; const [a, b] = DEN[fDen]; if (d.dplus < a || d.dplus >= b) return false; }
    if (fDiff >= 0 && (!d || !d.diff || d.diff.niveau !== fDiff)) return false;
    return true;
  };
  const vus = $derived.by(() => {
    void det;
    const l = routes.filter(filtre);
    const k = (r: Route) => (tri === 'distance' ? kmDe(r) ?? 1e9 : tri === 'denivele' ? det[r.id]?.dplus ?? 1e9 : (det[r.id]?.from ?? r.from ?? 500 + (r.rank ?? 1) * 100) + (long(r) ? 1e6 : 0));
    return l.slice().sort((a, b) => k(a) - k(b));
  });
  const filtresActifs = $derived(fDist !== 'tous' || fDen !== 'tous' || fDiff >= 0 || fBoucle);
  const masques = $derived(routes.filter((r) => !(det[r.id] && det[r.id].km < 0.5)).length - vus.length);
  function sansFiltre() { fDist = 'tous'; fDen = 'tous'; fDiff = -1; fBoucle = false; }
  // itinéraire jusqu'au départ : Plans sur iPhone, Google Maps ailleurs (l'appli s'ouvre si elle est installée)
  const ios = typeof navigator !== 'undefined' && /iPhone|iPad|iPod/.test(navigator.userAgent);
  const versDepart = (d: Det) => { const st = d.segs[0]?.[0]; if (!st) return null; const q = `${st[0].toFixed(5)},${st[1].toFixed(5)}`; return ios ? `https://maps.apple.com/?daddr=${q}` : `https://www.google.com/maps/dir/?api=1&destination=${q}`; };
  // petite carte : tuiles OpenStreetMap sous le tracé, dans un même SVG (tout se met à l'échelle ensemble)
  function carte(d: Det) {
    const pts = d.segs.flat(); if (!pts.length) return null;
    const px = (p: [number, number], z: number) => { const n = 256 * 2 ** z; const la = Math.max(-85, Math.min(85, p[0])) * Math.PI / 180; return [((p[1] + 180) / 360) * n, ((1 - Math.log(Math.tan(la) + 1 / Math.cos(la)) / Math.PI) / 2) * n]; };
    let z = 16; let xy: number[][] = [];
    for (; z > 2; z--) { xy = pts.map((p) => px(p, z)); const xs = xy.map((q) => q[0]), ys = xy.map((q) => q[1]); if (Math.max(...xs) - Math.min(...xs) <= 520 && Math.max(...ys) - Math.min(...ys) <= 420) break; }
    if (z <= 2) xy = pts.map((p) => px(p, z));
    const xs = xy.map((q) => q[0]), ys = xy.map((q) => q[1]);
    let x0 = Math.min(...xs) - 30, x1 = Math.max(...xs) + 30, y0 = Math.min(...ys) - 30, y1 = Math.max(...ys) + 30;
    // cadre d'au moins 320 × 220 px, centré sur le tracé
    const W = Math.max(320, x1 - x0), H = Math.max(220, y1 - y0, W * 0.55); const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; x0 = cx - W / 2; y0 = cy - H / 2;
    const n = 2 ** z; const tuiles: { x: number; y: number; url: string }[] = [];
    for (let tx = Math.floor(x0 / 256); tx <= Math.floor((x0 + W) / 256); tx++) for (let ty = Math.max(0, Math.floor(y0 / 256)); ty <= Math.min(n - 1, Math.floor((y0 + H) / 256)); ty++)
      tuiles.push({ x: tx * 256 - x0, y: ty * 256 - y0, url: `https://tile.openstreetmap.org/${z}/${((tx % n) + n) % n}/${ty}.png` });
    let i = 0; const path = d.segs.map((seg) => 'M' + seg.map(() => { const q = xy[i++]; return `${(q[0] - x0).toFixed(1)},${(q[1] - y0).toFixed(1)}`; }).join('L')).join('');
    const fin = d.segs[d.segs.length - 1]; const e = px(fin[fin.length - 1], z);
    return { W, H, tuiles, path, sx: xy[0][0] - x0, sy: xy[0][1] - y0, ex: e[0] - x0, ey: e[1] - y0 };
  }
  // profil d'altitude
  function profilAlt(alt: number[]) {
    if (alt.length < 2) return null; const lo = Math.min(...alt), hi = Math.max(...alt), h = Math.max(10, hi - lo);
    const pts = alt.map((a, i) => `${((i / (alt.length - 1)) * 300).toFixed(1)},${(56 - ((a - lo) / h) * 50).toFixed(1)}`).join(' ');
    return { pts, lo, hi };
  }
  const TYPE: Record<string, string> = { hiking: 'Randonnée', foot: 'Sentier', running: 'Course', fitness_trail: 'Parcours santé', bicycle: 'Vélo', mtb: 'VTT' };
  const NIV = ['Facile', 'Moyen', 'Difficile', 'Très difficile'];
  const NIVC = ['var(--grass)', 'var(--tartan)', 'var(--amber)', 'var(--bad)'];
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

{#if routes.length}
  <div class="card pa-filtres">
    <div class="pa-f"><span class="small muted">Distance</span><div class="pa-chips">{#each [['tous', 'Toutes'], ['5', '< 5 km'], ['10', '5–10 km'], ['20', '10–20 km'], ['40', '20–40 km'], ['plus', '> 40 km']] as [v, l] (v)}<button type="button" class="bchip" data-fdist={v} aria-pressed={fDist === v} onclick={() => (fDist = v)}>{l}</button>{/each}</div></div>
    <div class="pa-f"><span class="small muted">Dénivelé positif</span><div class="pa-chips">{#each [['tous', 'Tous'], ['plat', '< 150 m'], ['moyen', '150–500 m'], ['fort', '> 500 m']] as [v, l] (v)}<button type="button" class="bchip" data-fden={v} aria-pressed={fDen === v} onclick={() => (fDen = v)}>{l}</button>{/each}</div></div>
    <div class="pa-f"><span class="small muted">Difficulté</span><div class="pa-chips"><button type="button" class="bchip" aria-pressed={fDiff < 0} onclick={() => (fDiff = -1)}>Toutes</button>{#each NIV as l, i (l)}<button type="button" class="bchip" data-fdiff={i} aria-pressed={fDiff === i} onclick={() => (fDiff = i)}>{l}</button>{/each}</div></div>
    <div class="pa-f pa-row"><button type="button" class="bchip" data-fboucle aria-pressed={fBoucle} onclick={() => (fBoucle = !fBoucle)}><span class="pa-coche" aria-hidden="true">{fBoucle ? '✓' : ''}</span> <span>Boucles seulement</span></button>
      <label class="pa-tri"><span class="small muted">Trier par</span><select bind:value={tri}><option value="proche">Proximité</option><option value="distance">Distance</option><option value="denivele">Dénivelé</option></select></label></div>
    <p class="small muted"><span>Difficulté estimée en « kilomètres-effort » : distance + dénivelé positif ÷ 100 à pied, ÷ 45 à vélo (règle de terrain).</span></p>
  </div>
{/if}

{#if err}<p class="err"><span>{err}</span></p>{/if}
{#if charge}<p class="small muted pa-wait"><span class="pa-spin" aria-hidden="true"></span> <span>Recherche des parcours…</span></p>{/if}

{#if centre && routes.length}
  <p class="small muted pa-centre"><span translate="no">{centre.nom}</span> · <span>{`${vus.length} parcours`}</span>{#if attente} · <span class="pa-spin" aria-hidden="true"></span> <span>Calcul des distances et dénivelés…</span>{/if}</p>
  {#if filtresActifs && masques > 0}
    <div class="pa-masq"><p class="small"><span>{!vus.length ? (attente ? 'Aucun parcours ne correspond pour l’instant : les détails arrivent encore.' : 'Aucun parcours ne correspond à ces filtres.') : `${masques} parcours masqués par les filtres`}</span></p><button type="button" class="btn ghost" id="paSansFiltre" onclick={sansFiltre}>Retirer les filtres</button></div>
  {/if}
  <ul class="pa-list">
    {#each vus as r (r.id)}
      {@const d = det[r.id]}
      <li class="card" class:on={choisi === r.id}>
        <button type="button" class="pa-item" data-route={r.id} onclick={() => (choisi = choisi === r.id ? null : r.id)}>
          <b translate="no">{r.name}</b>
          <span class="small muted"><span>{TYPE[r.route] || r.route}</span>{#if kmDe(r) != null && kmDe(r)! < 1e5} · <span>{`${nf1.format(kmDe(r)!)} km`}</span>{/if}{#if d && d.dplus != null} · <span>{`D+ ${nf0.format(d.dplus)} m`}</span>{/if}{#if (d?.from ?? r.from) != null} · <span>{`à ${nf1.format((d?.from ?? r.from)!)} km`}</span>{/if}{#if r.roundtrip || d?.boucle} · <span>Boucle</span>{/if}</span>
          {#if d && d.diff}<span class="pa-niv" style="--c:{NIVC[d.diff.niveau]}"><span>{NIV[d.diff.niveau]}</span></span>{:else if long(r)}<span class="small muted"><span>Grand itinéraire</span></span>{:else}<span class="pa-niv pa-sk" aria-hidden="true"></span>{/if}
        </button>
        {#if choisi === r.id}
          {#if d}
            {@const a = carte(d)}{@const pr = profilAlt(d.alt)}{@const dep = versDepart(d)}
            {#if a}<svg class="pa-svg" viewBox="0 0 {a.W.toFixed(0)} {a.H.toFixed(0)}" role="img" aria-label="Carte du parcours"><rect width="100%" height="100%" class="pa-fond" />{#each a.tuiles as t (t.url)}<image href={t.url} x={t.x} y={t.y} width="256" height="256" class="pa-tuile" />{/each}<path class="pa-halo" d={a.path} /><path class="pa-trace" d={a.path} />{#if !d.boucle}<circle class="pa-fin" cx={a.ex} cy={a.ey} r="6" />{/if}<circle class="pa-dep" cx={a.sx} cy={a.sy} r="8" /><text class="pa-cp" x={a.W - 4} y={a.H - 5} text-anchor="end" translate="no">© OpenStreetMap</text></svg>
              <p class="small muted pa-leg"><span><i class="pa-dot dep"></i> <span>Départ</span></span>{#if !d.boucle} <span><i class="pa-dot fin"></i> <span>Arrivée</span></span>{/if}</p>{/if}
            {#if pr}<svg class="pa-alt" viewBox="0 0 300 60" role="img" aria-label="Profil d’altitude"><polyline points={`0,60 ${pr.pts} 300,60`} /><text x="2" y="10">{`${nf0.format(pr.hi)} m`}</text><text x="2" y="58">{`${nf0.format(pr.lo)} m`}</text></svg>{/if}
            <p class="small"><b>{`${nf1.format(d.km)} km`}</b>{#if d.dplus != null} · <span>{`D+ ${nf0.format(d.dplus)} m, D− ${nf0.format(d.dminus ?? 0)} m`}</span>{/if}{#if d.diff} · <span>{`${nf1.format(d.diff.effort)} km-effort`}</span>{/if}</p>
            {#if d.segs.length > 1}<p class="small muted"><span>Tracé en plusieurs morceaux dans OpenStreetMap : vérifie-le avant de partir.</span></p>{/if}
          {:else if long(r)}<p class="small muted"><span>Grand itinéraire de plusieurs jours : exporte-le et découpe-le dans l’appli de ta montre.</span></p>
          {:else}<p class="small muted"><span class="pa-spin" aria-hidden="true"></span> <span>Calcul du tracé…</span></p>{/if}
          <div class="pa-act">{#if d && versDepart(d)}<a class="btn" data-depart href={versDepart(d)} target="_blank" rel="noopener">Aller au départ</a>{/if}<button type="button" class={d && versDepart(d) ? 'btn ghost' : 'btn'} id="paGpx" onclick={() => gpx(r)}>Exporter en GPX</button><a class="btn ghost" href={`https://www.openstreetmap.org/relation/${r.id}`} target="_blank" rel="noopener">Voir sur la carte</a></div>
          <details class="small"><summary>Envoyer sur ma montre</summary>
            <p><b>COROS</b> : <span>dans l’appli COROS, importe le fichier GPX dans tes parcours, puis synchronise la montre.</span></p>
            <p><b>Garmin</b> : <span>sur Garmin Connect (site web), importe le fichier GPX dans les parcours, puis envoie-le à ta montre.</span></p>
          </details>
        {/if}
      </li>
    {/each}
  </ul>
{/if}
<p class="small muted pa-osm"><span>Données</span> <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© les contributeurs d’OpenStreetMap</a> · <span>altitudes Open-Meteo (Copernicus)</span></p>

<style>
  .pa-form, .pa-filtres { display: flex; flex-direction: column; gap: 10px; margin-bottom: 10px; }
  .pa-seg { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
  .pa-seg button { min-height: 44px; border-radius: 12px; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); font: 600 14px var(--f-body); cursor: pointer; }
  .pa-seg button[aria-pressed='true'] { background: var(--ink); color: var(--paper); border-color: var(--ink); }
  .pa-lieu { display: grid; grid-template-columns: 1fr auto; gap: 8px; }
  .pa-lieu input, .pa-rayon select, .pa-tri select { font: inherit; font-size: 16px; min-height: 44px; padding: 8px 12px; border: 1px solid var(--line-2); border-radius: 12px; background: var(--panel); color: var(--ink); width: 100%; box-sizing: border-box; min-width: 0; }
  .pa-rayon, .pa-f, .pa-tri { display: flex; flex-direction: column; gap: 4px; }
  .pa-chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .pa-row { flex-direction: row; justify-content: space-between; align-items: end; gap: 10px; flex-wrap: wrap; }
  .bchip { font: inherit; font-size: 14px; min-height: 44px; padding: 8px 14px; border-radius: 999px; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
  .bchip[aria-pressed='true'] { background: var(--ink); color: var(--paper); border-color: var(--ink); font-weight: 650; }
  .pa-coche { display: inline-grid; place-items: center; width: 18px; height: 18px; border-radius: 5px; border: 1.5px solid currentColor; font-size: 12px; line-height: 1; vertical-align: -3px; }
  .pa-masq { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; margin: 0 0 10px; padding: 10px 14px; border-radius: 12px; background: var(--panel-2); }
  .pa-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
  .pa-list li { padding: 0; overflow: hidden; display: flex; flex-direction: column; gap: 8px; }
  .pa-list li.on { padding-bottom: 14px; }
  .pa-list li > :not(.pa-item) { margin: 0 16px; }
  .pa-item { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; padding: 14px 16px; min-height: 56px; border: 0; background: none; color: var(--ink); font: inherit; text-align: left; cursor: pointer; width: 100%; }
  .pa-niv { font-size: 12px; font-weight: 650; padding: 2px 10px; border-radius: 999px; color: var(--c); background: color-mix(in srgb, var(--c) 14%, transparent); }
  .pa-sk { width: 64px; height: 18px; background: var(--line); animation: pa-pulse 1.2s ease-in-out infinite; }
  .pa-svg { width: calc(100% - 32px); height: auto; max-height: 320px; border-radius: 12px; display: block; }
  .pa-fond { fill: var(--panel-2); }
  .pa-tuile { opacity: .9; }
  :global([data-theme='dark']) .pa-tuile { filter: brightness(.75) contrast(1.1) saturate(.8); }
  @media (prefers-color-scheme: dark) { :global(:root:not([data-theme='light'])) .pa-tuile { filter: brightness(.75) contrast(1.1) saturate(.8); } }
  .pa-halo, .pa-trace { fill: none; stroke-linejoin: round; stroke-linecap: round; }
  .pa-halo { stroke: #fff; stroke-width: 8; opacity: .85; }
  .pa-trace { stroke: var(--tartan); stroke-width: 4.5; }
  .pa-dep { fill: var(--grass); stroke: #fff; stroke-width: 3; }
  .pa-fin { fill: var(--bad); stroke: #fff; stroke-width: 3; }
  .pa-cp { font: 10px var(--f-body); fill: #333; paint-order: stroke; stroke: rgba(255,255,255,.85); stroke-width: 3px; }
  .pa-leg { display: flex; gap: 12px; flex-wrap: wrap; }
  .pa-dot { display: inline-block; width: 10px; height: 10px; border-radius: 50%; vertical-align: middle; border: 2px solid #fff; box-shadow: 0 0 0 1px var(--line-2); }
  .pa-dot.dep { background: var(--grass); } .pa-dot.fin { background: var(--bad); }
  .pa-alt { width: calc(100% - 32px); height: 70px; }
  .pa-alt polyline { fill: color-mix(in srgb, var(--tartan) 18%, transparent); stroke: var(--tartan); stroke-width: 1.5; }
  .pa-alt text { font: 9px var(--f-data); fill: var(--ink-2); }
  .pa-act { display: flex; flex-wrap: wrap; gap: 8px; }
  .pa-act a { text-decoration: none; }
  .pa-centre, .pa-osm, .pa-wait { margin: 10px 0; display: flex; align-items: center; flex-wrap: wrap; gap: 4px; }
  .pa-spin { display: inline-block; width: 14px; height: 14px; border-radius: 50%; border: 2px solid var(--line-2); border-top-color: var(--tartan); animation: pa-rot .8s linear infinite; vertical-align: middle; }
  @keyframes pa-rot { to { transform: rotate(360deg); } }
  @keyframes pa-pulse { 50% { opacity: .4; } }
  @media (prefers-reduced-motion: reduce) { .pa-spin, .pa-sk { animation: none; } }
  p { margin: 0; }
</style>
