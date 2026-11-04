<script lang="ts" module>
  import type { LonLat } from '../../core/routage';
  export interface Api { fit: (pts: LonLat[] | [number, number, number, number], max?: number) => void; centre: (lon: number, lat: number, z?: number) => void; bornes: () => [number, number, number, number] | null; zoom: () => number; centreCarte: () => LonLat | null }
</script>

<script lang="ts">
  // Carte de l'onglet Parcours, en 3D (MapLibre) : carte vectorielle Protomaps (cartes téléchargées d'abord, réseau sinon),
  // ombrage, relief en 3D (bouton 3D, inclinaison à deux doigts, rotation). Par-dessus : parcours balisés, parcours affiché,
  // itinéraire en cours (points déplaçables), trace enregistrée, position et cap, aperçu de la zone à télécharger.
  import { onDestroy } from 'svelte';
  import type { Map as MLMap, Marker, GeoJSONSource } from 'maplibre-gl';
  import { effTheme } from '../../ui/theme';
  import { cartes, oublieCartes, type Carte } from '../cartes';
  import { chargerMoteur, style, ml } from './moteur';
  import { P } from './etat.svelte';

  type Balise = { id: number; segs: [number, number][][]; c: string; n: number };
  let { balises = [], choisi = null, onChoisir, onClic, api = $bindable(), relief = true, en3d = false, horsZone = $bindable(false), basPx = 120, erreur = $bindable('') }:
    { balises?: Balise[]; choisi?: number | null; onChoisir?: (id: number) => void; onClic?: (p: LonLat) => void; api?: Api; relief?: boolean; en3d?: boolean; horsZone?: boolean; basPx?: number; erreur?: string } = $props();

  let el: HTMLDivElement | undefined = $state();
  let map: MLMap | null = null; let pret = $state(0);
  let suitMoi = $state(true);
  let enLigne = $state(navigator.onLine); let installees: Carte[] = $state([]);
  const on = () => (enLigne = true), off = () => (enLigne = false); addEventListener('online', on); addEventListener('offline', off);
  onDestroy(() => { removeEventListener('online', on); removeEventListener('offline', off); map?.remove(); map = null; });
  /** Décalage du point centré : au milieu de la partie de carte visible au-dessus de la feuille. */
  const decal = (): [number, number] => [0, -Math.min(basPx, (el?.clientHeight || 600) * 0.6) / 2 + 30];
  const VIDE: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
  const theme = effTheme();

  $effect(() => {
    if (!el || map) return;
    let v: number[] | null = null; try { v = JSON.parse(localStorage.getItem('coach-pa-vue') || 'null'); } catch { /* rien */ }
    chargerMoteur().then((M) => {
      if (!el || map) return;
      map = new M.Map({ container: el, style: style(theme === 'dark'), center: v ? [v[1], v[0]] : [5.6, 50.6], zoom: v ? v[2] : 8, pitch: v?.[3] ?? 0, bearing: v?.[4] ?? 0, maxPitch: 75, attributionControl: { compact: true }, fadeDuration: 0,
        locale: { 'Map.Title': 'Carte', 'Marker.Title': 'Repère', 'NavigationControl.ResetBearing': 'Tourner la carte en la faisant glisser, toucher pour revenir au nord', 'NavigationControl.ZoomIn': 'Zoomer', 'NavigationControl.ZoomOut': 'Dézoomer', 'AttributionControl.ToggleAttribution': 'Sources de la carte', 'AttributionControl.MapFeedback': 'Signaler une erreur de carte', 'Popup.Close': 'Fermer' } });
      (window as unknown as { __carte?: MLMap }).__carte = map; // pour le parcours e2e
      map.addControl(new M.NavigationControl({ showZoom: false, visualizePitch: true }), 'top-right');
      map.on('error', (e) => { const m = String((e as { error?: Error }).error?.message || ''); console.warn('carte :', m); if (/webgl/i.test(m)) erreur = 'Ton téléphone n’arrive pas à dessiner la carte (WebGL indisponible).'; });
      map.on('load', () => {
        const m = map!;
        for (const id of ['balises', 'affiche', 'trace', 'enreg', 'zone']) m.addSource(id, { type: 'geojson', data: VIDE });
        const ligne = (id: string, couleur: unknown, w: number) => {
          m.addLayer({ id: `${id}-bord`, type: 'line', source: id, layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#fff', 'line-width': w + 4, 'line-opacity': 0.9 } });
          m.addLayer({ id, type: 'line', source: id, layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': couleur as never, 'line-width': w } });
        };
        ligne('balises', ['get', 'c'], 3.5);
        m.setPaintProperty('balises', 'line-opacity', ['case', ['boolean', ['get', 'sel'], false], 1, ['boolean', ['get', 'autre'], false], 0.35, 0.95]);
        ligne('affiche', '#E4572E', 5); ligne('trace', '#2E86AB', 5); ligne('enreg', '#D62246', 4);
        m.addLayer({ id: 'zone', type: 'line', source: 'zone', paint: { 'line-color': '#F18F01', 'line-width': 2.5, 'line-dasharray': [3, 2] } });
        m.on('click', (e) => {
          const f = m.queryRenderedFeatures(e.point, { layers: ['balises'] })[0];
          if (f && f.properties?.id != null) { onChoisir?.(+f.properties.id); return; }
          onClic?.([e.lngLat.lng, e.lngLat.lat]);
        });
        pret = 1;
      });
      map.on('moveend', () => { try { const c = map!.getCenter(); localStorage.setItem('coach-pa-vue', JSON.stringify([+c.lat.toFixed(5), +c.lng.toFixed(5), +map!.getZoom().toFixed(2), Math.round(map!.getPitch()), Math.round(map!.getBearing())])); } catch { /* stockage indisponible */ } zone(); });
      map.on('dragstart', () => { if (P.suivi || P.enreg) suitMoi = false; });
      // (pas d'option « padding » sur easeTo : elle resterait collée à la carte et fausserait les cadrages suivants)
      // la feuille du bas cache une partie de la carte ; on garde toujours au moins 160 px de carte visible (sinon le moteur refuse de cadrer)
      const pad = () => { const h = el?.clientHeight || 600, w = el?.clientWidth || 360; return { top: 60, left: Math.min(24, w / 8), right: Math.min(60, w / 6), bottom: Math.max(16, Math.min(basPx + 24, h - 60 - 160)) }; };
      api = {
        fit: (p, max = 16) => {
          if (!map) return; let b: [[number, number], [number, number]];
          if (p.length === 4 && typeof p[0] === 'number') { const q = p as [number, number, number, number]; b = [[q[0], q[1]], [q[2], q[3]]]; }
          else { const l = p as LonLat[]; if (!l.length) return; const xs = l.map((q) => q[0]), ys = l.map((q) => q[1]); b = [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]]; }
          map.setPadding({ top: 0, bottom: 0, left: 0, right: 0 });
          // loin de la vue actuelle : saut direct (une animation longue peut être interrompue par un geste ou ne pas aboutir)
          const vu = map.getBounds(); const cx = (b[0][0] + b[1][0]) / 2, cy = (b[0][1] + b[1][1]) / 2;
          map.fitBounds(b, { padding: pad(), maxZoom: max, duration: vu.contains([cx, cy]) ? 600 : 0 });
        },
        centre: (lon, lat, z) => map?.easeTo({ center: [lon, lat], zoom: z ?? Math.max(map.getZoom(), 14), duration: 600, offset: decal() }),
        bornes: () => { if (!map) return null; const b = map.getBounds(); return [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]; },
        zoom: () => map?.getZoom() ?? 0,
        centreCarte: () => { if (!map) return null; const c = map.getCenter(); return [c.lng, c.lat]; },
      };
    }).catch((e) => (erreur = (e as Error).message));
  });

  // 3D : relief en volume et carte inclinée ; 2D : vue de dessus (l'ombrage reste)
  $effect(() => {
    const d = en3d; if (!map || !pret) return;
    // (l'arrivée du relief peut interrompre l'animation : on vérifie l'inclinaison après coup)
    if (d) { map.setTerrain({ source: 'relief', exaggeration: 1.4 }); if (map.getPitch() < 20) { map.easeTo({ pitch: 60, duration: 700 }); setTimeout(() => { if (en3d && map && map.getPitch() < 20) map.setPitch(60); }, 1000); } }
    else { map.setTerrain(null); if (map.getPitch() > 0) map.easeTo({ pitch: 0, bearing: 0, duration: 500 }); }
  });
  $effect(() => { const r = relief; if (map && pret && map.getLayer('ombrage')) map.setLayoutProperty('ombrage', 'visibility', r ? 'visible' : 'none'); });
  // une carte installée ou supprimée, ou le réseau qui revient : tuiles rechargées
  async function fonds() {
    oublieCartes(); installees = (await cartes().catch(() => [] as Carte[])).filter((c) => c.complete); zone();
    (map?.getSource('protomaps') as { setTiles?: (t: string[]) => void } | undefined)?.setTiles?.([`tempo://{z}/{x}/{y}?v=${P.cartesV}-${enLigne ? 1 : 0}`]);
  }
  $effect(() => { void P.cartesV; void enLigne; if (pret) fonds(); });
  // hors ligne, aucune carte téléchargée dans la vue : la carte le dit (une carte qui touche la vue suffit)
  function zone() { if (!map) return; const v = map.getBounds(); horsZone = !(enLigne && navigator.onLine) && !installees.some((m) => m.bbox[0] <= v.getEast() && m.bbox[2] >= v.getWest() && m.bbox[1] <= v.getNorth() && m.bbox[3] >= v.getSouth()); }

  const geo = (id: string, f: GeoJSON.Feature[]) => (map?.getSource(id) as GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features: f });
  const ligneF = (pts: LonLat[], props: Record<string, unknown> = {}): GeoJSON.Feature => ({ type: 'Feature', properties: props, geometry: { type: 'LineString', coordinates: pts } });
  // repères (départ, étapes, numéros) : éléments HTML posés sur la carte
  const marques = new Map<string, Marker>();
  function marque(cle: string, p: LonLat, html: string, opts: { cls?: string; c?: string; drag?: (q: LonLat) => void; clic?: () => void } = {}) {
    if (!map) return; let m = marques.get(cle);
    if (!m) {
      const e = document.createElement('div'); e.className = 'pa-pin-w'; m = new (ml().Marker)({ element: e, anchor: 'bottom', draggable: !!opts.drag }).setLngLat(p).addTo(map); marques.set(cle, m);
      if (opts.drag) { const mm = m; mm.on('dragend', () => { const q = mm.getLngLat(); opts.drag!([q.lng, q.lat]); }); }
      if (opts.clic) e.addEventListener('click', (ev) => { ev.stopPropagation(); opts.clic!(); });
    }
    m.setLngLat(p); m.getElement().innerHTML = `<span class="pa-pin ${opts.cls || ''}"${opts.c ? ` style="--c:${opts.c}"` : ''}>${html}</span>`;
  }
  function nettoie(prefixe: string, gardes: Set<string>) { for (const [k, m] of marques) if (k.startsWith(prefixe) && !gardes.has(k)) { m.remove(); marques.delete(k); } }

  $effect(() => {
    const l = balises, sel = choisi; if (!pret) return;
    geo('balises', l.flatMap((r) => r.segs.map((s) => ligneF(s.map((q) => [q[1], q[0]] as LonLat), { id: r.id, c: r.c, sel: sel === r.id, autre: sel != null && sel !== r.id }))));
    const g = new Set<string>(); for (const r of l) if (r.segs[0]?.[0]) { const k = `b${r.id}`; g.add(k); marque(k, [r.segs[0][0][1], r.segs[0][0][0]], `<b>${r.n}</b>`, { cls: sel === r.id ? 'on' : '', c: r.c, clic: () => onChoisir?.(r.id) }); }
    nettoie('b', g);
  });
  $effect(() => {
    const a = P.affiche, t = P.trace, pts = P.points; if (!pret) return;
    geo('affiche', a && a !== t ? [ligneF(a.pts)] : []); geo('trace', t ? [ligneF(t.pts)] : []);
    const g = new Set<string>();
    if (a && a !== t && a.pts.length) { g.add('a0'); marque('a0', a.pts[0], '<b>▶</b>', { cls: 'pa-dep' }); if (a.pts.length > 1) { g.add('a1'); marque('a1', a.pts[a.pts.length - 1], '<b>⚑</b>', { cls: 'pa-arr' }); } }
    pts.forEach((p, i) => { const k = `p${i}`; g.add(k); marque(k, p, `<b>${i === 0 ? '▶' : i === pts.length - 1 ? '⚑' : i + 1}</b>`, { cls: i === 0 ? 'pa-dep' : 'pa-pt', drag: (q) => { const n = P.points.slice(); n[i] = q; P.points = n; } }); });
    nettoie('a', g); nettoie('p', g);
  });
  $effect(() => { const n = P.enreg?.pts.length ?? 0; const e = P.enreg; if (!pret) return; geo('enreg', e && n > 1 ? [ligneF(e.pts.map((q) => [q.lon, q.lat] as LonLat))] : []); });
  $effect(() => { const z = P.zonePrev; if (!pret) return; geo('zone', z ? [ligneF([[z[0], z[1]], [z[2], z[1]], [z[2], z[3]], [z[0], z[3]], [z[0], z[1]]])] : []); });
  // position et cap
  let moi: Marker | null = null;
  $effect(() => {
    const p = P.ici, c = P.cap; if (!pret || !map) return;
    if (!p) { moi?.remove(); moi = null; return; }
    if (!moi) { const e = document.createElement('div'); e.className = 'pa-moi-w'; moi = new (ml().Marker)({ element: e, rotationAlignment: 'map', pitchAlignment: 'map' }).setLngLat([p.lon, p.lat]).addTo(map); }
    moi.setLngLat([p.lon, p.lat]); moi.getElement().innerHTML = `${c != null ? '<svg class="pa-cone" viewBox="-23 -23 46 46"><path d="M0 -22 L9 -8 L-9 -8Z" fill="#3A86FF" opacity=".85"/></svg>' : ''}<span class="pa-moi"></span>`; if (c != null) moi.setRotation(c);
    if ((P.suivi || P.enreg) && suitMoi) map.easeTo({ center: [p.lon, p.lat], duration: 500, offset: decal() });
  });
</script>

<div class="pa-carte" class:sombre={theme === 'dark'} bind:this={el} role="application" aria-label="Carte"></div>
{#if (P.suivi || P.enreg) && !suitMoi}<button type="button" class="pa-recentrer" onclick={() => { suitMoi = true; if (P.ici) map?.easeTo({ center: [P.ici.lon, P.ici.lat] }); }}>Recentrer</button>{/if}

<style>
  .pa-carte { position: absolute; inset: 0; background: var(--panel-2); }
  .pa-recentrer { position: absolute; left: 50%; transform: translateX(-50%); top: 70px; z-index: 600; min-height: 44px; padding: 0 18px; border-radius: 999px; border: 0; background: var(--ink); color: var(--paper); font: 600 14px var(--f-body); box-shadow: 0 2px 10px rgb(0 0 0 / .3); }
  :global(.pa-moi) { position: absolute; left: 50%; top: 50%; width: 22px; height: 22px; margin: -11px 0 0 -11px; border-radius: 50%; background: #3A86FF; border: 3px solid #fff; box-shadow: 0 1px 6px rgb(0 0 0 / .4); box-sizing: border-box; }
  :global(.pa-moi-w) { width: 46px; height: 46px; position: relative; pointer-events: none; }
  :global(.pa-cone) { position: absolute; inset: 0; width: 46px; height: 46px; }
  :global(.pa-pin.pa-dep) { --c: #2A9D8F; } :global(.pa-pin.pa-arr) { --c: #1b1b1b; } :global(.pa-pin.pa-pt) { --c: #2E86AB; }
  :global(.pa-pin-w) { cursor: pointer; }
  :global(.pa-carte .maplibregl-ctrl-top-right) { top: 8px; right: 8px; }
  :global(.pa-carte .maplibregl-ctrl-group) { background: var(--panel); border-radius: 14px; box-shadow: 0 2px 8px rgb(0 0 0 / .25); }
  :global(.pa-carte .maplibregl-ctrl-group button) { width: 44px; height: 44px; }
  :global([data-theme='dark'] .pa-carte .maplibregl-ctrl-icon), :global(.pa-carte.sombre .maplibregl-ctrl-icon) { filter: invert(1); }
</style>
