<script lang="ts">
  // Onglet Parcours (barre du bas), dans l'esprit des meilleures applis de cartes (voir docs/AUDIT-CARTES.md) : une carte
  // plein écran et une feuille en bas, en cinq rubriques — Explorer (parcours balisés), Itinéraire (par points ou boucle),
  // Suivre (suivi d'un parcours, enregistrement), Cartes (téléchargement hors ligne n'importe où), Mes parcours.
  import { onMount, mount, unmount } from 'svelte';
  import Panorama from './Panorama.svelte';
  import Carte, { type Api } from './Carte.svelte';
  import Explorer from './Explorer.svelte';
  import Itineraire from './Itineraire.svelte';
  import Suivre from './Suivre.svelte';
  import MesCartes from './MesCartes.svelte';
  import MesParcours from './MesParcours.svelte';
  import { P, maPosition, suivrePosition, activerBoussole, reprendreEnreg, chargerBiblio, type Rubrique, type Sport } from './etat.svelte';
  import { cartes, type Carte as CarteT } from '../cartes';
  import { profil } from '../../ui/sport';

  let api: Api | undefined = $state(); let balises: { id: number; segs: [number, number][][]; c: string; n: number }[] = $state([]); let choisi: number | null = $state(null);
  let relief = $state((() => { try { return localStorage.getItem('coach-pa-relief') !== 'false'; } catch { return true; } })());
  let corps: HTMLDivElement | undefined = $state();
  $effect(() => { void P.rubrique; if (corps) corps.scrollTop = 0; });
  let en3d = $state((() => { try { return localStorage.getItem('coach-pa-3d') === 'true'; } catch { return false; } })());
  let horsZone = $state(false); let installees: CarteT[] = $state([]); let racine: HTMLDivElement | undefined = $state(); let haut = $state(560);
  P.sport = profil() === 'cycliste' ? 'bike' : P.sport;

  // la carte occupe tout l'écran entre la barre du haut et la barre du bas
  // fixe entre la barre du haut et celle du bas : la page ne défile jamais sous la carte
  let top = $state(60), bas = $state(70);
  function taille() { const ab = document.getElementById('appbar'), tb = document.getElementById('tabbar'); top = ab && !ab.hidden ? Math.round(ab.getBoundingClientRect().bottom) : 0; bas = tb && !tb.hidden && getComputedStyle(tb).position === 'fixed' ? tb.offsetHeight : 0; haut = Math.max(300, Math.round((window.visualViewport?.height ?? innerHeight) - top - bas)); }
  onMount(() => {
    taille(); requestAnimationFrame(taille); addEventListener('resize', taille); window.visualViewport?.addEventListener('resize', taille);
    reprendreEnreg().then((r) => { if (r) P.rubrique = 'suivre'; }); chargerBiblio();
    return () => { removeEventListener('resize', taille); window.visualViewport?.removeEventListener('resize', taille); };
  });
  $effect(() => { void P.cartesV; cartes().then((l) => (installees = l.filter((c) => c.complete))).catch(() => {}); });

  const RUB: [Rubrique, string, string][] = [
    ['explorer', 'Explorer', '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>'],
    ['itin', 'Itinéraire', '<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h6a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h6"/>'],
    ['suivre', 'Suivre', '<path d="M12 3 5 20l7-4 7 4z"/>'],
    ['cartes', 'Cartes', '<path d="M12 3v11m0 0-4-4m4 4 4-4M5 17v3h14v-3"/>'],
    ['mes', 'Mes parcours', '<path d="M6 3h12v18l-6-4-6 4z"/>'],
  ];
  function rubrique(r: Rubrique) { if (P.rubrique === r && P.feuille !== 'bas') { P.feuille = 'bas'; return; } P.rubrique = r; if (P.feuille === 'bas') P.feuille = 'mi'; if (r !== 'cartes') P.zonePrev = null; }
  function clic(p: [number, number]) { if (P.rubrique === 'itin' && P.modeItin === 'points') { P.points = [...P.points, p]; } else if (P.feuille === 'haut') P.feuille = 'mi'; }
  // panorama des sommets (façon PeakFinder), en plein écran au-dessus de la carte
  let pano: ReturnType<typeof mount> | null = null;
  function sommets() {
    if (pano) return; activerBoussole(); const hote = document.createElement('div'); document.body.appendChild(hote);
    const fin = () => { if (pano) unmount(pano); pano = null; hote.remove(); document.getElementById('paSommets')?.focus(); };
    pano = mount(Panorama, { target: hote, props: { centre: api?.centreCarte() ?? null, ferme: fin, voirSurCarte: (lon: number, lat: number) => { fin(); api?.centre(lon, lat, 14); } } });
  }
  async function moi() { P.erreur = ''; activerBoussole(); try { const p = await maPosition(); api?.centre(p.lon, p.lat, Math.max(api.zoom(), 15)); suivrePosition(true); } catch (e) { P.erreur = (e as Error).message; } }
  $effect(() => { try { localStorage.setItem('coach-pa-relief', String(relief)); localStorage.setItem('coach-pa-3d', String(en3d)); } catch { /* stockage indisponible */ } });
  const crans = $derived({ bas: 112, mi: Math.round(haut * 0.5), haut: Math.round(haut * 0.88) });
  const H = $derived(crans[P.feuille]);
  // le volet suit le doigt : on le fait glisser par sa tête (poignée + rubriques), il se pose sur le cran le plus proche
  // en tenant compte de l'élan ; un simple appui sur la poignée le replie (ou le rouvre à mi-hauteur s'il est replié)
  // le doigt est capturé dès l'appui (volet replié = petite zone : sinon le doigt en sort avant le seuil et la carte le prend) ;
  // un appui sans glisser est donc relayé à la main au bouton touché, et le clic natif qui suit est avalé
  let tire: { y: number; h: number; t: number; v: number; parti: boolean; id: number; cible: EventTarget | null } | null = null;
  let hDoigt: number | null = $state(null), avaler = false;
  const Hvu = $derived(hDoigt ?? H);
  function teteBas(e: PointerEvent) {
    if (e.button > 0) return; tire = { y: e.clientY, h: H, t: e.timeStamp, v: 0, parti: false, id: e.pointerId, cible: e.target };
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* pas de capture */ }
  }
  function teteBouge(e: PointerEvent) {
    if (!tire || e.pointerId !== tire.id) return;
    const dy = e.clientY - tire.y;
    if (!tire.parti) { if (Math.abs(dy) < 8) return; tire.parti = true; }
    const dt = Math.max(1, e.timeStamp - tire.t); const h = Math.max(80, Math.min(Math.round(haut * 0.94), tire.h - dy));
    tire.v = ((hDoigt ?? tire.h) - h) / dt * -1; tire.t = e.timeStamp; hDoigt = h; // v : px/ms, positif quand on monte
  }
  function teteHaut(e: PointerEvent) {
    if (!tire || e.pointerId !== tire.id) return;
    const t = tire; tire = null;
    if (!t.parti || hDoigt == null) { hDoigt = null; if (e.type === 'pointerup') ((t.cible as Element | null)?.closest('button') as HTMLButtonElement | null)?.click(); }
    avaler = true; setTimeout(() => (avaler = false), 0); // le clic natif qui suit le relâché est avalé (déjà relayé, ou c'était un glisser)
    if (!t.parti || hDoigt == null) return;
    const vise = hDoigt + Math.max(-1.5, Math.min(1.5, t.v)) * 180;
    P.feuille = (['bas', 'mi', 'haut'] as const).reduce((a, k) => (Math.abs(crans[k] - vise) < Math.abs(crans[a] - vise) ? k : a), 'bas' as 'bas' | 'mi' | 'haut');
    hDoigt = null;
  }
</script>

<div class="pt" bind:this={racine} style="top:{top}px;bottom:{bas}px">
  <Carte bind:api bind:horsZone bind:erreur={P.erreur} {balises} {choisi} {relief} {en3d} basPx={H} onChoisir={(id) => { choisi = id; P.rubrique = 'explorer'; if (P.feuille === 'bas') P.feuille = 'mi'; }} onClic={clic} />
  <div class="pt-fabs" class:pt-glisse={hDoigt != null} style="bottom:{Hvu + 12}px">
    <button type="button" class="pt-fab" id="paLocate" aria-label="Ma position" onclick={moi}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 4 4 11l7 2 2 7z" /></svg></button>
    <button type="button" class="pt-fab pt-3d" id="pa3d" aria-pressed={en3d} aria-label={en3d ? 'Vue 2D' : 'Vue 3D'} onclick={() => (en3d = !en3d)}><b>{en3d ? '2D' : '3D'}</b></button>
    <button type="button" class="pt-fab" id="paSommets" aria-label="Sommets autour de toi" onclick={sommets}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m2 20 7-12 3 5 2-3 8 10z" /><circle cx="17" cy="5" r="2" /></svg></button>
    <button type="button" class="pt-fab" id="paRelief" aria-pressed={relief} aria-label="Relief et courbes de niveau" onclick={() => (relief = !relief)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 19 6-9 4 5 3-4 5 8z" /></svg></button>
  </div>
  {#if P.rubrique === 'itin' && P.modeItin === 'points' && P.feuille !== 'haut'}<p class="pt-aide" role="status"><span>{P.points.length ? 'Touche la carte pour ajouter un point.' : 'Touche la carte pour placer le départ.'}</span></p>{/if}
  {#if horsZone}
    <div class="pt-hz" role="status" style="bottom:{H + 12}px"><p><span>Pas de carte téléchargée ici.</span> {#if installees.length}<span>Tes cartes :</span>{:else}<span>Télécharge-la avec du réseau (rubrique « Cartes »).</span>{/if}</p>
      {#if installees.length}<div class="pt-hz-b">{#each installees.slice(0, 3) as c (c.id)}<button type="button" class="btn" data-voir-zone={c.id} onclick={() => { if (P.feuille === 'haut') P.feuille = 'mi'; api?.fit(c.bbox, 15); }}>{c.nom}</button>{/each}</div>{/if}</div>
  {/if}
  {#if P.erreur}<p class="pt-err" role="alert"><span>{P.erreur}</span> <button type="button" aria-label="Fermer" onclick={() => (P.erreur = '')}>×</button></p>{/if}

  <section class="pt-feuille" class:pt-glisse={hDoigt != null} style="height:{Hvu}px" aria-label="Parcours">
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="pt-tete" onpointerdown={teteBas} onpointermove={teteBouge} onpointerup={teteHaut} onpointercancel={teteHaut} onclickcapture={(e) => { if (avaler) { e.stopPropagation(); e.preventDefault(); } }}>
    <button type="button" class="pt-poignee" aria-label={P.feuille === 'bas' ? 'Agrandir' : 'Réduire'} onclick={() => (P.feuille = P.feuille === 'bas' ? 'mi' : 'bas')}><i></i></button>
    <div class="pt-rub" role="tablist" aria-label="Rubriques">
      {#each RUB as [id, l, ic] (id)}<button type="button" role="tab" data-rub={id} aria-selected={P.rubrique === id} onclick={() => rubrique(id)}><svg viewBox="0 0 24 24" aria-hidden="true">{@html ic}</svg><span>{l}</span>{#if id === 'suivre' && (P.suivi || P.enreg)}<i class="pt-pt" aria-hidden="true"></i>{/if}</button>{/each}
    </div>
    </div>
    <div class="pt-corps" hidden={P.feuille === 'bas'} bind:this={corps}>
      {#if P.rubrique === 'explorer' || P.rubrique === 'itin'}
        <div class="pt-sport" role="group" aria-label="Sport">{#each [['run', 'Course'], ['hike', 'Randonnée'], ['bike', 'Vélo']] as [v, l] (v)}<button type="button" data-psport={v} aria-pressed={P.sport === v} onclick={() => (P.sport = v as Sport)}>{l}</button>{/each}</div>
      {/if}
      <div hidden={P.rubrique !== 'explorer'}><Explorer {api} bind:balises bind:choisi /></div>
      {#if P.rubrique === 'itin'}<Itineraire {api} />{/if}
      {#if P.rubrique === 'suivre'}<Suivre />{/if}
      {#if P.rubrique === 'cartes'}<MesCartes {api} />{/if}
      {#if P.rubrique === 'mes'}<MesParcours {api} />{/if}
      <p class="small muted pt-osm"><span>Données</span> <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© les contributeurs d’OpenStreetMap</a> · <span>parcours balisés Waymarked Trails, itinéraires BRouter, carte Protomaps, relief Terrain Tiles, moteur MapLibre</span></p>
    </div>
  </section>
</div>

<style>
  .pt { position: fixed; left: 0; right: 0; z-index: 20; overflow: hidden; isolation: isolate; }
  :global(body[data-sec='parcours'] #horsLigne) { display: none; }
  /* l'animation d'entrée des onglets (transform) ferait de la section le repère de la carte fixe */
  :global(#parcours.tab) { transform: none !important; animation: none !important; }
  :global(body[data-sec='parcours'] #report) { perspective: none !important; transform: none !important; }
  .pt-fabs { position: absolute; right: 12px; z-index: 600; display: flex; flex-direction: column; gap: 8px; transition: bottom .25s; }
  .pt-fab { width: 48px; height: 48px; border-radius: 14px; border: 0; background: var(--panel); color: var(--ink); display: grid; place-items: center; box-shadow: 0 2px 8px rgb(0 0 0 / .25); padding: 0; }
  .pt-fab svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .pt-fab[aria-pressed='true'] { background: var(--ink); color: var(--paper); }
  .pt-3d b { font: 800 15px var(--f-body); }
  .pt-3d[aria-pressed='true'] { background: var(--panel); color: var(--ink); }
  .pt-aide { position: absolute; left: 12px; right: 72px; top: 12px; z-index: 600; margin: 0; background: var(--ink); color: var(--paper); border-radius: 12px; padding: 10px 12px; font-size: 14px; }
  .pt-hz { position: absolute; left: 12px; right: 72px; z-index: 600; background: var(--panel); color: var(--ink); border-radius: 14px; padding: 10px 12px; box-shadow: 0 2px 10px rgb(0 0 0 / .3); display: flex; flex-direction: column; gap: 8px; }
  .pt-hz p { margin: 0; font-size: 14px; } .pt-hz-b { display: flex; flex-wrap: wrap; gap: 6px; } .pt-hz .btn { min-height: 44px; }
  .pt-err { position: absolute; left: 12px; right: 12px; top: 12px; z-index: 700; margin: 0; display: flex; align-items: center; gap: 8px; background: var(--bad); color: #fff; border-radius: 12px; padding: 6px 6px 6px 12px; font-size: 14px; }
  .pt-err button { margin-left: auto; width: 40px; height: 40px; border: 0; background: none; color: #fff; font-size: 22px; flex: none; }
  .pt-feuille { position: absolute; left: 0; right: 0; bottom: 0; z-index: 650; background: var(--paper); border-radius: 18px 18px 0 0; box-shadow: 0 -4px 18px rgb(0 0 0 / .18); display: flex; flex-direction: column; transition: height .25s; }
  .pt-tete { flex: none; touch-action: none; user-select: none; -webkit-user-select: none; }
  .pt-glisse { transition: none !important; }
  .pt-poignee { flex: none; width: 100%; height: 40px; margin-bottom: -12px; border: 0; background: none; display: grid; place-items: center; cursor: pointer; } .pt-poignee i { width: 44px; height: 5px; border-radius: 3px; background: var(--line-2); }
  .pt-rub { flex: none; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 2px; padding: 0 6px 6px; border-bottom: 1px solid var(--line); }
  .pt-rub button { position: relative; min-height: 58px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; border: 0; border-radius: 12px; background: none; color: var(--ink-2); font: 600 11.5px/1.1 var(--f-body); padding: 4px 2px; text-align: center; }
  .pt-rub svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
  .pt-rub button[aria-selected='true'] { color: var(--tartan); background: color-mix(in srgb, var(--tartan) 12%, transparent); }
  .pt-pt { position: absolute; top: 6px; right: calc(50% - 18px); width: 9px; height: 9px; border-radius: 50%; background: #D62246; }
  .pt-corps { flex: 1; overflow-y: auto; overscroll-behavior: contain; padding: 12px 16px calc(16px + env(safe-area-inset-bottom, 0px)); }
  .pt-sport { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; margin-bottom: 10px; }
  .pt-sport button { min-height: 40px; border-radius: 999px; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); font: 600 13.5px var(--f-body); }
  .pt-sport button[aria-pressed='true'] { background: var(--ink); color: var(--paper); border-color: var(--ink); }
  .pt-osm { margin-top: 14px; }
  :global(.pa-pin-w) { background: none; border: 0; }
  :global(.pa-pin) { display: grid; place-items: center; width: 28px; height: 28px; border-radius: 50% 50% 50% 0; transform: rotate(-45deg); background: var(--c, #E4572E); border: 2px solid #fff; box-shadow: 0 2px 6px rgb(0 0 0 / .35); }
  :global(.pa-pin b) { transform: rotate(45deg); color: #fff; font: 700 13px system-ui, sans-serif; line-height: 1; }
  :global(.pa-pin.on) { width: 34px; height: 34px; }
  :global(.pa-moi-w) { background: none; border: 0; }
  :global(.pa-spin) { display: inline-block; width: 12px; height: 12px; border: 2px solid currentColor; border-right-color: transparent; border-radius: 50%; animation: pa-tourne .8s linear infinite; vertical-align: -2px; }
  @keyframes -global-pa-tourne { to { transform: rotate(360deg); } }
</style>
