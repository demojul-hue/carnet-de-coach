<script lang="ts">
  // Parcours, dans l'esprit des applis de cartes de sport : une grande carte avec tous les parcours tracés et numérotés,
  // une barre de recherche, les filtres et le tri derrière deux icônes, un carrousel de fiches en bas, et une vue liste.
  // Parcours balisés d'OpenStreetMap (Waymarked Trails) ; boucles sur mesure calculées par BRouter ; export GPX pour la
  // montre ; itinéraire jusqu'au départ. La position n'est envoyée qu'arrondie (1 km pour la recherche, 100 m pour une boucle).
  import L from 'leaflet';
  import { nf0, nf1 } from '../../core/util';
  import { srvBase, authH } from '../sync';
  import { profil } from '../../ui/sport';
  import { capDe, dureeEstimee, fDuree, gpxDe } from '../../core/boucle';
  import { leafletLayer } from 'protomaps-leaflet';
  import { effTheme } from '../../ui/theme';
  import { catalogue, installees, telecharger, supprimer, lecteur, regionPour, grapheZone, type Catalogue, type Installee, type Region } from '../cartes';
  import { itineraire as itinLocal, boucle as boucleLocale, decale, dist as distM, type LonLat } from '../../core/routage';

  type Sport = 'run' | 'bike' | 'hike';
  type Route = { id: number; name: string; route: string; network: string | null; km: number | null; from: number | null; span: number | null; roundtrip: boolean; group?: string | null; rank?: number; boucleSurMesure?: boolean };
  type Det = { id: number; km: number; dplus: number | null; dminus: number | null; alt: number[]; segs: [number, number][][]; diff: { effort: number; niveau: number } | null; from: number | null; boucle?: boolean; pts?: number[][]; local?: boolean; itin?: boolean };
  let sport: Sport = $state(profil() === 'cycliste' ? 'bike' : 'run');
  let rayon = $state(10);
  let lieu = $state('');
  let centre: { lat: number; lon: number; nom: string } | null = $state(null);
  let routes: Route[] = $state([]);
  let det: Record<number, Det> = $state({});
  let attente = $state(0);
  let charge = $state(false); let err = $state('');
  let choisi: number | null = $state(null);
  let vue: 'carte' | 'liste' = $state('carte');
  let panneau: null | 'filtres' | 'tri' | 'boucle' | 'cartes' | 'itin' = $state(null);
  let fiche: number | null = $state(null);
  // filtres
  let fDist = $state('tous'); let fDen = $state('tous'); let fDiff = $state(-1); let fBoucle = $state(false); let tri = $state('proche');
  // boucles sur mesure
  let boucles: Route[] = $state([]); let bKm = $state(profil() === 'cycliste' ? 40 : 10); let bN = $state(0); let bCharge = $state(false); let bErr = $state('');
  let gen = 0; let nBoucle = 0;
  const paceE = (() => { const A = (window as unknown as { __A?: { paces?: { E?: [number, number] } } }).__A; const e = A?.paces?.E; return e ? (e[0] + e[1]) / 2 : 360; })();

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
  const long = (r: Route) => !r.boucleSurMesure && (r.group === 'INT' || (r.span != null && r.span > 60) || ((det[r.id]?.km ?? r.km ?? 0) > 120));
  // détails de tous les parcours (pas seulement les premiers) : sinon les filtres écartent ceux qui n'en ont pas.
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
    if (!centre) return; const g = ++gen; charge = true; err = ''; choisi = null; fiche = null; routes = []; det = {}; vuesCadrees = false;
    try {
      const j = await get(`/routes?lat=${centre.lat}&lon=${centre.lon}&km=${rayon}&sport=${sport}`);
      if (g !== gen) return; const vu = new Set<number>(); routes = ((j.routes || []) as Route[]).filter((r) => r && !vu.has(r.id) && vu.add(r.id));
      if (!routes.length) err = 'Aucun parcours balisé dans cette zone : agrandis le rayon, change de sport ou crée une boucle sur mesure.';
      charge = false; details(routes, g);
    } catch (e) { if (g === gen) { err = (e as Error).message; routes = []; charge = false; } }
  }
  let ici: [number, number] | null = $state(null); // position exacte, gardée sur le téléphone (point bleu)
  function autourDeMoi() {
    err = ''; if (!navigator.geolocation) { err = 'Ton téléphone ne donne pas sa position : cherche un lieu.'; return; }
    charge = true;
    navigator.geolocation.getCurrentPosition((p) => { ici = [p.coords.latitude, p.coords.longitude]; centre = { lat: Math.round(p.coords.latitude * 100) / 100, lon: Math.round(p.coords.longitude * 100) / 100, nom: 'Autour de moi' }; lieu = ''; chercher(); },
      () => { charge = false; err = 'Position refusée ou indisponible : cherche un lieu à la place.'; }, { maximumAge: 600000, timeout: 15000 });
  }
  async function trouverLieu() {
    if (!lieu.trim()) return; charge = true; err = '';
    try { const g = await get(`/geocode?q=${encodeURIComponent(lieu.trim())}`, 15000); centre = { lat: g.lat, lon: g.lon, nom: String(g.name).split(',').slice(0, 2).join(',') }; ici = null; await chercher(); }
    catch (e) { err = (e as Error).message; charge = false; }
  }
  async function partager(nom: string, b: Blob) {
    const f = new File([b], (nom.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'parcours') + '.gpx', { type: 'application/gpx+xml' });
    const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
    if (nav.canShare && nav.canShare({ files: [f] })) { await navigator.share({ files: [f], title: nom }); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  async function gpx(r: Route) {
    try {
      if (r.boucleSurMesure) { const d = det[r.id]; await partager(r.name, new Blob([gpxDe(r.name, d.pts || d.segs[0])], { type: 'application/gpx+xml' })); return; }
      const res = await fetch(`${base()}/routes/${r.id}.gpx?sport=${sport}&name=${encodeURIComponent(r.name)}`, { headers: authH() }); if (!res.ok) throw new Error(await res.text());
      await partager(r.name, await res.blob());
    } catch (e) { if ((e as Error).name !== 'AbortError') err = (e as Error).message; }
  }
  // boucle sur mesure depuis ma position (arrondie à 100 m) ou le centre de la recherche
  async function creerBoucle(suivante = false) {
    const dep = ici ? [Math.round(ici[0] * 1000) / 1000, Math.round(ici[1] * 1000) / 1000] : centre ? [centre.lat, centre.lon] : null;
    if (!dep) { bErr = 'Touche « Autour de moi » ou cherche un lieu : la boucle part de là.'; return; }
    if (suivante) bN++; bCharge = true; bErr = '';
    try {
      // sans réseau (ou serveur en panne) : calcul sur le téléphone avec la carte hors ligne, si la région est installée
      const exact = ici ?? dep; let j: { km: number; dplus: number | null; pts: number[][]; alt?: number[]; diff: Det['diff']; local?: boolean };
      try { if (!navigator.onLine) throw new Error('hors ligne'); j = await get(`/routes/loop?lat=${dep[0]}&lon=${dep[1]}&km=${bKm}&sport=${sport}&cap=${capDe(bN)}`, 50000); }
      catch (e) { const l = await boucleHorsLigne([exact[1], exact[0]], bKm, capDe(bN)); if (!l) throw e; j = l; }
      const id = -(++nBoucle);
      const segs: [number, number][][] = [j.pts.map((p: number[]) => [p[0], p[1]])];
      det[id] = { id, km: j.km, dplus: j.dplus, dminus: j.dplus, alt: j.alt || [], segs, diff: j.diff, from: 0, boucle: true, pts: j.pts, local: j.local };
      const r: Route = { id, name: `Boucle de ${nf1.format(j.km)} km`, route: sport === 'bike' ? 'bicycle' : sport === 'hike' ? 'hiking' : 'running', network: null, km: j.km, from: 0, span: null, roundtrip: true, boucleSurMesure: true };
      boucles = [r, ...boucles].slice(0, 5); choisi = id; panneau = null; vue = 'carte'; fiche = null;
      if (!centre) centre = { lat: dep[0], lon: dep[1], nom: 'Autour de moi' };
    } catch (e) { bErr = (e as Error).message; } finally { bCharge = false; }
  }

  /* ------------------------------------------------ cartes hors ligne : téléchargement, affichage, calculs sur le téléphone */
  let cat: Catalogue | null = $state(null); let inst: Installee[] = $state([]); let enCours: Record<string, number> = $state({}); let cErr = $state('');
  let place: { usage: number; quota: number } | null = $state(null); const arrets: Record<string, AbortController> = {};
  const mo = (o: number) => (o >= 1e9 ? `${nf1.format(o / 1e9)} Go` : `${nf0.format(o / 1e6)} Mo`);
  async function majCartes() {
    inst = await installees().catch(() => []);
    const e = await navigator.storage?.estimate?.().catch(() => null); place = e && e.quota ? { usage: e.usage ?? 0, quota: e.quota } : null;
  }
  async function ouvrirCartes() { cErr = ''; await majCartes(); cat = await catalogue(); }
  async function charger(r: Region) {
    if (!cat) return; cErr = ''; const ctl = new AbortController(); arrets[r.id] = ctl; enCours[r.id] = 0;
    try { await telecharger(r, cat.donnees, (f, t) => { enCours[r.id] = f / t; }, ctl.signal); await majCartes(); await calquesLocaux(); afficher(r.bbox); }
    catch (e) { if (!ctl.signal.aborted) cErr = (e as Error).message; await majCartes(); }
    finally { delete enCours[r.id]; delete arrets[r.id]; }
  }
  /** Montre une région téléchargée : panneau fermé, vue carte, cadrage sur la région. */
  function afficher(b: [number, number, number, number]) {
    panneau = null; vue = 'carte'; fiche = null; choisi = null;
    requestAnimationFrame(() => { map?.invalidateSize(); map?.fitBounds([[b[1], b[0]], [b[3], b[2]]], { padding: [20, 20] }); mapEl?.scrollIntoView({ block: 'center', behavior: 'smooth' }); });
  }
  async function retirer(id: string) { arrets[id]?.abort(); await supprimer(id); await majCartes(); calquesLocaux(); }
  const etatDe = (id: string) => inst.find((m) => m.id === id);

  /** Zone de calcul autour de points (lon, lat), marge en mètres. */
  function zoneDe(pts: LonLat[], marge: number): [number, number, number, number] {
    const lo = pts.map((p) => p[0]), la = pts.map((p) => p[1]); const a = decale([Math.min(...lo), Math.min(...la)], marge * 1.42, 225), b = decale([Math.max(...lo), Math.max(...la)], marge * 1.42, 45);
    return [a[0], a[1], b[0], b[1]];
  }
  async function boucleHorsLigne(de: LonLat, km: number, cap: number) {
    const m = await regionPour(de); if (!m) return null;
    const g = await grapheZone(m, zoneDe([de], (km * 1000) / Math.PI + 800), sport).catch(() => { throw new Error('Boucle trop longue pour un calcul sur le téléphone : réduis la distance.'); });
    const t = boucleLocale(g, de, km, cap); if (!t) throw new Error('Pas de boucle trouvée sur les chemins de la carte hors ligne : change de direction ou de distance.');
    return { km: Math.round(t.km * 10) / 10, dplus: null, pts: t.pts.map((p) => [p[1], p[0]]), alt: [], diff: null, local: true };
  }
  // itinéraire : départ = ma position (ou le centre de la recherche), arrivée = point touché sur la carte
  let arrivee: [number, number] | null = $state(null); let iCharge = $state(false); let iErr = $state(''); let nItin = 0;
  async function calculerItin() {
    const dep = ici ?? (centre ? [centre.lat, centre.lon] as [number, number] : null);
    if (!dep) { iErr = 'Touche « Ma position » ou cherche un lieu : l’itinéraire part de là.'; return; }
    if (!arrivee) { iErr = 'Touche la carte pour placer l’arrivée.'; return; }
    iCharge = true; iErr = '';
    try {
      const a: LonLat = [dep[1], dep[0]], b: LonLat = [arrivee[1], arrivee[0]]; let j: { km: number; dplus: number | null; pts: number[][]; alt: number[]; diff: Det['diff']; local?: boolean } | null = null;
      const m = await regionPour(a, b);
      if (m) {
        const g = await grapheZone(m, zoneDe([a, b], Math.max(1500, distM(a, b) * 0.35)), sport).catch(() => { throw new Error('Trajet trop long pour un calcul sur le téléphone (une quarantaine de kilomètres au plus).'); });
        const t = itinLocal(g, a, b); if (!t) throw new Error('Pas de chemin trouvé entre ces deux points sur la carte hors ligne.');
        j = { km: Math.round(t.km * 10) / 10, dplus: null, pts: t.pts.map((p) => [p[1], p[0]]), alt: [], diff: null, local: true };
      } else if (navigator.onLine) {
        const r = (x: number) => Math.round(x * 1000) / 1000; // départ arrondi à 100 m avant l'envoi
        j = await get(`/routes/to?lat=${r(dep[0])}&lon=${r(dep[1])}&lat2=${arrivee[0].toFixed(5)}&lon2=${arrivee[1].toFixed(5)}&sport=${sport}`, 50000);
      } else throw new Error('Hors connexion : télécharge d’abord la carte de cette région (bouton « Cartes »).');
      const id = -(1000 + ++nItin);
      det[id] = { id, km: j!.km, dplus: j!.dplus, dminus: null, alt: j!.alt || [], segs: [j!.pts.map((p) => [p[0], p[1]] as [number, number])], diff: j!.diff, from: 0, pts: j!.pts, local: j!.local, itin: true };
      const r: Route = { id, name: `Itinéraire de ${nf1.format(j!.km)} km`, route: sport === 'bike' ? 'bicycle' : sport === 'hike' ? 'hiking' : 'running', network: null, km: j!.km, from: 0, span: null, roundtrip: false, boucleSurMesure: true };
      boucles = [r, ...boucles].slice(0, 5); choisi = id; panneau = null; vue = 'carte'; fiche = null; arrivee = null;
    } catch (e) { iErr = (e as Error).message; } finally { iCharge = false; }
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
  // boucles sur mesure d'abord (jamais filtrées), puis les parcours balisés
  const tous = $derived([...boucles, ...vus]);
  const filtresActifs = $derived(fDist !== 'tous' || fDen !== 'tous' || fDiff >= 0 || fBoucle);
  const nFiltres = $derived((fDist !== 'tous' ? 1 : 0) + (fDen !== 'tous' ? 1 : 0) + (fDiff >= 0 ? 1 : 0) + (fBoucle ? 1 : 0));
  const masques = $derived(routes.filter((r) => !(det[r.id] && det[r.id].km < 0.5)).length - vus.length);
  function sansFiltre() { fDist = 'tous'; fDen = 'tous'; fDiff = -1; fBoucle = false; }
  // itinéraire jusqu'au départ : Plans sur iPhone, Google Maps ailleurs (l'appli s'ouvre si elle est installée)
  const ios = typeof navigator !== 'undefined' && /iPhone|iPad|iPod/.test(navigator.userAgent);
  const versDepart = (d: Det) => { const st = d.segs[0]?.[0]; if (!st) return null; const q = `${st[0].toFixed(5)},${st[1].toFixed(5)}`; return ios ? `https://maps.apple.com/?daddr=${q}` : `https://www.google.com/maps/dir/?api=1&destination=${q}`; };
  const duree = (r: Route) => { const d = det[r.id]; const km = d?.km ?? r.km; return km != null && km < 1e5 ? fDuree(dureeEstimee(km, d?.dplus ?? null, sport, paceE)) : null; };
  // petite carte : tuiles OpenStreetMap sous le tracé, dans un même SVG (tout se met à l'échelle ensemble)
  function carte(d: Det) {
    const pts = d.segs.flat(); if (!pts.length) return null;
    const px = (p: [number, number], z: number) => { const n = 256 * 2 ** z; const la = Math.max(-85, Math.min(85, p[0])) * Math.PI / 180; return [((p[1] + 180) / 360) * n, ((1 - Math.log(Math.tan(la) + 1 / Math.cos(la)) / Math.PI) / 2) * n]; };
    let z = 16; let xy: number[][] = [];
    for (; z > 2; z--) { xy = pts.map((p) => px(p, z)); const xs = xy.map((q) => q[0]), ys = xy.map((q) => q[1]); if (Math.max(...xs) - Math.min(...xs) <= 520 && Math.max(...ys) - Math.min(...ys) <= 420) break; }
    if (z <= 2) xy = pts.map((p) => px(p, z));
    const xs = xy.map((q) => q[0]), ys = xy.map((q) => q[1]);
    let x0 = Math.min(...xs) - 30, x1 = Math.max(...xs) + 30, y0 = Math.min(...ys) - 30, y1 = Math.max(...ys) + 30;
    const W = Math.max(320, x1 - x0), H = Math.max(220, y1 - y0, W * 0.55); const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; x0 = cx - W / 2; y0 = cy - H / 2;
    const n = 2 ** z; const tuiles: { x: number; y: number; url: string }[] = [];
    for (let tx = Math.floor(x0 / 256); tx <= Math.floor((x0 + W) / 256); tx++) for (let ty = Math.max(0, Math.floor(y0 / 256)); ty <= Math.min(n - 1, Math.floor((y0 + H) / 256)); ty++)
      tuiles.push({ x: tx * 256 - x0, y: ty * 256 - y0, url: `https://tile.openstreetmap.org/${z}/${((tx % n) + n) % n}/${ty}.png` });
    let i = 0; const path = d.segs.map((seg) => 'M' + seg.map(() => { const q = xy[i++]; return `${(q[0] - x0).toFixed(1)},${(q[1] - y0).toFixed(1)}`; }).join('L')).join('');
    const fin = d.segs[d.segs.length - 1]; const e = px(fin[fin.length - 1], z);
    return { W, H, tuiles, path, sx: xy[0][0] - x0, sy: xy[0][1] - y0, ex: e[0] - x0, ey: e[1] - y0 };
  }
  // miniature du tracé seul (fiches du carrousel et de la liste)
  function mini(d: Det | undefined) {
    if (!d || !d.segs.length) return null; const pts = d.segs.flat(); const k = Math.cos((pts[0][0] * Math.PI) / 180);
    const xs = pts.map((p) => p[1] * k), ys = pts.map((p) => -p[0]); const x0 = Math.min(...xs), y0 = Math.min(...ys); const s = 80 / Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0, 1e-6);
    return d.segs.map((seg) => 'M' + seg.filter((_, j) => j % 2 === 0 || j === seg.length - 1).map((p) => `${((p[1] * k - x0) * s + 10).toFixed(1)},${((-p[0] - y0) * s + 10).toFixed(1)}`).join('L')).join('');
  }
  function profilAlt(alt: number[]) {
    if (alt.length < 2) return null; const lo = Math.min(...alt), hi = Math.max(...alt), h = Math.max(10, hi - lo);
    const pts = alt.map((a, i) => `${((i / (alt.length - 1)) * 300).toFixed(1)},${(56 - ((a - lo) / h) * 50).toFixed(1)}`).join(' ');
    return { pts, lo, hi };
  }
  const TYPE: Record<string, string> = { hiking: 'Randonnée', foot: 'Sentier', running: 'Course', fitness_trail: 'Parcours santé', bicycle: 'Vélo', mtb: 'VTT' };
  const NIV = ['Facile', 'Moyen', 'Difficile', 'Très difficile'];
  const NIVC = ['var(--grass)', 'var(--tartan)', 'var(--amber)', 'var(--bad)'];
  const COUL = ['#E4572E', '#2E86AB', '#7B2CBF', '#F18F01', '#2A9D8F', '#C1121F', '#3A86FF', '#8D6E63'];
  const coul = (id: number) => (id < 0 ? '#E4572E' : COUL[Math.abs(id) % COUL.length]);

  /* ------------------------------------------------ carte interactive (Leaflet, tuiles OpenStreetMap) */
  let mapEl: HTMLDivElement | undefined = $state();
  let carEl: HTMLDivElement | undefined = $state();
  let map: L.Map | null = null; let calque: L.LayerGroup | null = null;
  let vuesCadrees = false; let pret = $state(0); let cadre: number | null = null;
  $effect(() => {
    if (!mapEl || map) return;
    map = L.map(mapEl, { zoomControl: false, attributionControl: true }).setView([centre?.lat ?? 50.6, centre?.lon ?? 5.6], centre ? 12 : 7);
    map.attributionControl.setPrefix(false);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' })
      .on('tileerror', () => { osmKo = true; }).on('tileload', () => { osmKo = false; }).addTo(map);
    map.on('moveend', zoneVue);
    calque = L.layerGroup().addTo(map); pret = 1;
    map.on('click', (e: L.LeafletMouseEvent) => { if (panneau === 'itin') arrivee = [e.latlng.lat, e.latlng.lng]; });
    // dernière vue gardée sur le téléphone ; sinon, la première région téléchargée
    map.on('moveend', () => { try { const c = map!.getCenter(); localStorage.setItem('coach-pa-vue', JSON.stringify([c.lat, c.lng, map!.getZoom()])); } catch { /* stockage indisponible */ } });
    if (!centre) { let v: [number, number, number] | null = null; try { v = JSON.parse(localStorage.getItem('coach-pa-vue') || 'null'); } catch { /* rien */ }
      if (v) map.setView([v[0], v[1]], v[2]); else installees().then((l) => { const m = l.find((x) => x.complete); if (m && map && !centre) map.fitBounds([[m.bbox[1], m.bbox[0]], [m.bbox[3], m.bbox[2]]]); }).catch(() => {}); }
    calquesLocaux();
    const ro = new ResizeObserver(() => map?.invalidateSize()); ro.observe(mapEl);
    return () => { ro.disconnect(); map?.remove(); map = null; };
  });
  // cartes installées : dessinées sur le téléphone (vectorielles), par-dessus les tuiles en ligne
  let locaux: L.Layer[] = [];
  // sans réseau, hors des régions téléchargées, la carte est vide : on le dit et on propose d'aller sur une région installée
  let osmKo = $state(false); let enLigne = $state(navigator.onLine); let complets: Installee[] = $state([]); let horsZone = $state(false);
  addEventListener('online', () => (enLigne = true)); addEventListener('offline', () => (enLigne = false));
  function zoneVue() {
    if (!map) return; const c = map.getCenter();
    horsZone = complets.length > 0 && !complets.some((m) => c.lng >= m.bbox[0] && c.lng <= m.bbox[2] && c.lat >= m.bbox[1] && c.lat <= m.bbox[3]);
  }
  async function calquesLocaux() {
    if (!map) return; const l = await installees().catch(() => []); locaux.forEach((x) => map?.removeLayer(x)); locaux = [];
    complets = l.filter((x) => x.complete); zoneVue();
    for (const m of l.filter((x) => x.complete)) {
      const lay = leafletLayer({ url: await lecteur(m), flavor: effTheme(), lang: 'fr', attribution: 'Protomaps', maxDataZoom: m.maxzoom ?? 14 } as never) as unknown as L.Layer;
      lay.addTo(map!); locaux.push(lay);
    }
  }
  let mArr: L.Marker | null = null;
  $effect(() => { const a = arrivee; if (!map) return; mArr?.remove(); mArr = a ? L.marker(a, { icon: L.divIcon({ className: 'pa-pin-w', html: '<span class="pa-pin pa-arr"><b>⚑</b></span>', iconSize: [30, 38], iconAnchor: [15, 36] }), keyboard: false }).addTo(map) : null; });
  // tracés et numéros, redessinés quand la liste, les détails ou la sélection changent
  $effect(() => {
    const l = tous; const sel = choisi; const moi = ici; void det; void pret; const fin = !attente; if (!map || !calque) return;
    calque.clearLayers(); const bornes = L.latLngBounds([]);
    l.forEach((r, i) => {
      const d = det[r.id]; if (!d || !d.segs.length) return;
      const on = sel === r.id; const c = coul(r.id);
      for (const s of d.segs) {
        L.polyline(s, { color: '#fff', weight: on ? 9 : 6, opacity: sel == null || on ? 0.9 : 0.4, interactive: false }).addTo(calque!);
        const pl = L.polyline(s, { color: c, weight: on ? 5.5 : 3.5, opacity: sel == null || on ? 0.95 : 0.35 }).addTo(calque!);
        pl.on('click', () => voir(r.id, true));
        bornes.extend(L.latLngBounds(s));
      }
      L.marker(d.segs[0][0], { icon: L.divIcon({ className: 'pa-pin-w', html: `<span class="pa-pin${on ? ' on' : ''}" style="--c:${c}"><b>${i + 1}</b></span>`, iconSize: [30, 38], iconAnchor: [15, 36] }), zIndexOffset: on ? 1000 : 0, keyboard: false })
        .on('click', () => voir(r.id, true)).addTo(calque!);
    });
    if (moi) L.circleMarker(moi, { radius: 8, color: '#fff', weight: 3, fillColor: '#3A86FF', fillOpacity: 1, interactive: false }).addTo(calque);
    // cadrage sur le parcours choisi seulement quand le choix change (« Ma position » ne doit pas être annulé)
    if (sel != null && det[sel]) { if (sel !== cadre) map.fitBounds(L.latLngBounds(det[sel].segs.flat()), { paddingTopLeft: [40, 40], paddingBottomRight: [40, 190], maxZoom: 16 }); cadre = sel; }
    else if (!vuesCadrees && bornes.isValid() && fin) { map.fitBounds(bornes, { paddingTopLeft: [30, 30], paddingBottomRight: [30, 170] }); vuesCadrees = true; }
  });
  $effect(() => { const c = centre; if (map && c && !routes.length && !boucles.length) map.setView([c.lat, c.lon], 12); });
  $effect(() => { if (vue === 'carte') requestAnimationFrame(() => map?.invalidateSize()); });
  // sélection : la fiche du carrousel vient au centre ; le défilement qui en résulte ne change pas la sélection
  let calme = 0;
  function voir(id: number, defiler = false) { choisi = id; if (defiler) centrer(id, true); }
  function centrer(id: number, doux: boolean) {
    if (!carEl) return; const c = carEl.querySelector(`[data-car="${id}"]`) as HTMLElement | null; if (!c) return;
    calme = Date.now() + 900; carEl.scrollTo({ left: c.offsetLeft + c.offsetWidth / 2 - carEl.clientWidth / 2, behavior: doux ? 'smooth' : 'auto' });
  }
  $effect(() => { const id = choisi; void tous; if (id != null) requestAnimationFrame(() => centrer(id, false)); });
  // le carrousel qui défile choisit le parcours du milieu
  let tDef = 0;
  function defile() {
    clearTimeout(tDef); tDef = window.setTimeout(() => {
      if (!carEl || Date.now() < calme) return; const m = carEl.scrollLeft + carEl.clientWidth / 2; let best: number | null = null, d0 = Infinity;
      carEl.querySelectorAll<HTMLElement>('[data-car]').forEach((c) => { const x = c.offsetLeft + c.offsetWidth / 2; if (Math.abs(x - m) < d0) { d0 = Math.abs(x - m); best = +c.dataset.car!; } });
      if (best != null && best !== choisi) choisi = best;
    }, 160);
  }
  function maPosition() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((p) => { ici = [p.coords.latitude, p.coords.longitude]; map?.setView(ici, 14); }, () => { err = 'Position refusée ou indisponible.'; }, { maximumAge: 60000, timeout: 15000 });
  }
  const ficheR = $derived(fiche == null ? null : tous.find((r) => r.id === fiche) ?? null);
</script>

{#snippet detail(r: Route, avecCarte: boolean)}
  {@const d = det[r.id]}
  {#if d}
    {@const a = avecCarte ? carte(d) : null}{@const pr = profilAlt(d.alt)}{@const dep = versDepart(d)}
    {#if a}<svg class="pa-svg" viewBox="0 0 {a.W.toFixed(0)} {a.H.toFixed(0)}" role="img" aria-label="Carte du parcours"><rect width="100%" height="100%" class="pa-fond" />{#each a.tuiles as t (t.url)}<image href={t.url} x={t.x} y={t.y} width="256" height="256" class="pa-tuile" />{/each}<path class="pa-halo" d={a.path} /><path class="pa-trace" d={a.path} />{#if !d.boucle}<circle class="pa-fin" cx={a.ex} cy={a.ey} r="6" />{/if}<circle class="pa-dep" cx={a.sx} cy={a.sy} r="8" /><text class="pa-cp" x={a.W - 4} y={a.H - 5} text-anchor="end" translate="no">© OpenStreetMap</text></svg>
      <p class="small muted pa-leg"><span><i class="pa-dot dep"></i> <span>Départ</span></span>{#if !d.boucle} <span><i class="pa-dot fin"></i> <span>Arrivée</span></span>{/if}</p>{/if}
    {#if pr}<svg class="pa-alt" viewBox="0 0 300 60" role="img" aria-label="Profil d’altitude"><polyline points={`0,60 ${pr.pts} 300,60`} /><text x="2" y="10">{`${nf0.format(pr.hi)} m`}</text><text x="2" y="58">{`${nf0.format(pr.lo)} m`}</text></svg>{/if}
    <p class="small"><b>{`${nf1.format(d.km)} km`}</b>{#if d.dplus != null} · <span>{`D+ ${nf0.format(d.dplus)} m, D− ${nf0.format(d.dminus ?? 0)} m`}</span>{/if}{#if d.diff} · <span>{`${nf1.format(d.diff.effort)} km-effort`}</span>{/if}{#if duree(r)} · <span>{`environ ${duree(r)}`}</span>{/if}</p>
    {#if d.segs.length > 1}<p class="small muted"><span>Tracé en plusieurs morceaux dans OpenStreetMap : vérifie-le avant de partir.</span></p>{/if}
    {#if r.boucleSurMesure}<p class="small muted"><span>{d.itin ? 'Itinéraire calculé sur les chemins d’OpenStreetMap : vérifie qu’ils sont praticables (propriétés privées, chantiers, sentiers effacés).' : 'Boucle calculée sur les chemins d’OpenStreetMap : vérifie qu’ils sont praticables (propriétés privées, chantiers, sentiers effacés).'}</span>{#if d.local} <span>Calculé sur le téléphone avec la carte hors ligne : pas de dénivelé.</span>{/if}</p>{/if}
    <div class="pa-act">{#if dep}<a class="btn" data-depart href={dep} target="_blank" rel="noopener">Aller au départ</a>{/if}<button type="button" class={dep ? 'btn ghost' : 'btn'} id="paGpx" onclick={() => gpx(r)}>Exporter en GPX</button>{#if !r.boucleSurMesure}<a class="btn ghost" href={`https://www.openstreetmap.org/relation/${r.id}`} target="_blank" rel="noopener">Voir sur OpenStreetMap</a>{/if}</div>
  {:else if long(r)}<p class="small muted"><span>Grand itinéraire de plusieurs jours : exporte-le et découpe-le dans l’appli de ta montre.</span></p>
    <div class="pa-act"><button type="button" class="btn" id="paGpx" onclick={() => gpx(r)}>Exporter en GPX</button></div>
  {:else}<p class="small muted"><span class="pa-spin" aria-hidden="true"></span> <span>Calcul du tracé…</span></p>{/if}
  <details class="small"><summary>Envoyer sur ma montre</summary>
    <p><b>COROS</b> : <span>dans l’appli COROS, importe le fichier GPX dans tes parcours, puis synchronise la montre.</span></p>
    <p><b>Garmin</b> : <span>sur Garmin Connect (site web), importe le fichier GPX dans les parcours, puis envoie-le à ta montre.</span></p>
  </details>
{/snippet}

{#snippet stats(r: Route)}
  {@const d = det[r.id]}
  <span class="pa-kv">
    <span><small>Dist.</small><b>{kmDe(r) != null && kmDe(r)! < 1e5 ? `${nf1.format(kmDe(r)!)} km` : '—'}</b></span>
    <span><small>Déniv. +</small><b>{d && d.dplus != null ? `${nf0.format(d.dplus)} m` : '—'}</b></span>
    <span><small>Durée</small><b>{duree(r) ?? '—'}</b></span>
  </span>
{/snippet}

<div class="pa-top">
  <div class="pa-search">
    <svg viewBox="0 0 24 24" class="pa-ico" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>
    <input type="search" id="paLieu" bind:value={lieu} placeholder={centre ? (centre.nom === 'Autour de moi' ? 'Autour de moi' : `Autour de ${centre.nom}`) : 'Ville ou lieu (ex. Spa, Kathmandou)'} onkeydown={(e) => { if (e.key === 'Enter') trouverLieu(); }} enterkeyhint="search" />
    {#if lieu}<button type="button" class="pa-x" aria-label="Effacer" onclick={() => (lieu = '')}>×</button>{/if}
    <button type="button" class="pa-go" id="paCherche" onclick={trouverLieu} disabled={charge || !lieu.trim()}>Chercher</button>
  </div>
  <button type="button" class="pa-icon" id="paFiltresBtn" aria-label="Filtres" aria-expanded={panneau === 'filtres'} onclick={() => (panneau = panneau === 'filtres' ? null : 'filtres')}>
    <svg viewBox="0 0 24 24" class="pa-ico" aria-hidden="true"><path d="M4 5h16l-6 7.5V19l-4 1.5v-8z" /></svg>{#if nFiltres}<span class="pa-badge">{nFiltres}</span>{/if}</button>
  <button type="button" class="pa-icon" id="paTriBtn" aria-label="Trier" aria-expanded={panneau === 'tri'} onclick={() => (panneau = panneau === 'tri' ? null : 'tri')}>
    <svg viewBox="0 0 24 24" class="pa-ico" aria-hidden="true"><path d="M8 4v16M8 20l-4-4M8 20l4-4M16 20V4M16 4l-4 4M16 4l4 4" /></svg></button>
</div>
<div class="pa-seg" role="group" aria-label="Sport">
  {#each [['run', 'Course'], ['bike', 'Vélo'], ['hike', 'Randonnée']] as [v, l] (v)}<button type="button" data-psport={v} aria-pressed={sport === v} onclick={() => { sport = v as Sport; bKm = sport === 'bike' ? 40 : 10; if (centre) chercher(); }}>{l}</button>{/each}
  <button type="button" class="pa-moi" id="paMoi" onclick={autourDeMoi} disabled={charge}>Autour de moi</button>
</div>

{#if panneau === 'filtres'}
  <div class="card pa-filtres" id="paFiltres">
    <label class="pa-rayon"><span class="small muted">Rayon de recherche</span><select bind:value={rayon} onchange={() => { if (centre) chercher(); }}>{#each [5, 10, 20, 40] as r (r)}<option value={r}>{`${r} km`}</option>{/each}</select></label>
    <div class="pa-f"><span class="small muted">Distance</span><div class="pa-chips">{#each [['tous', 'Toutes'], ['5', '< 5 km'], ['10', '5–10 km'], ['20', '10–20 km'], ['40', '20–40 km'], ['plus', '> 40 km']] as [v, l] (v)}<button type="button" class="bchip" data-fdist={v} aria-pressed={fDist === v} onclick={() => (fDist = v)}>{l}</button>{/each}</div></div>
    <div class="pa-f"><span class="small muted">Dénivelé positif</span><div class="pa-chips">{#each [['tous', 'Tous'], ['plat', '< 150 m'], ['moyen', '150–500 m'], ['fort', '> 500 m']] as [v, l] (v)}<button type="button" class="bchip" data-fden={v} aria-pressed={fDen === v} onclick={() => (fDen = v)}>{l}</button>{/each}</div></div>
    <div class="pa-f"><span class="small muted">Difficulté</span><div class="pa-chips"><button type="button" class="bchip" data-fdiff="-1" aria-pressed={fDiff < 0} onclick={() => (fDiff = -1)}>Toutes</button>{#each NIV as l, i (l)}<button type="button" class="bchip" data-fdiff={i} aria-pressed={fDiff === i} onclick={() => (fDiff = i)}>{l}</button>{/each}</div></div>
    <div class="pa-f"><button type="button" class="bchip" data-fboucle aria-pressed={fBoucle} onclick={() => (fBoucle = !fBoucle)}><span class="pa-coche" aria-hidden="true">{fBoucle ? '✓' : ''}</span> <span>Boucles seulement</span></button></div>
    <p class="small muted"><span>Difficulté estimée en « kilomètres-effort » : distance + dénivelé positif ÷ 100 à pied, ÷ 45 à vélo (règle de terrain).</span> <span>Durée estimée : ton allure facile + 1 min par 10 m de montée en course, 4,5 km/h + 1 h par 600 m de montée en randonnée, 20 km/h à vélo (règles de terrain).</span></p>
    <div class="pa-act"><button type="button" class="btn ghost" onclick={sansFiltre}>Tout effacer</button><button type="button" class="btn" id="paFiltresOk" onclick={() => (panneau = null)}>{`Voir ${tous.length} parcours`}</button></div>
  </div>
{:else if panneau === 'tri'}
  <div class="card pa-filtres" id="paTri" role="radiogroup" aria-label="Trier par">
    {#each [['proche', 'Les plus proches'], ['distance', 'Les plus courts'], ['denivele', 'Le moins de dénivelé']] as [v, l] (v)}<button type="button" class="pa-opt" data-tri={v} role="radio" aria-checked={tri === v} onclick={() => { tri = v; panneau = null; }}>{l}</button>{/each}
  </div>
{:else if panneau === 'boucle'}
  <div class="card pa-filtres" id="paBoucle">
    <b>Créer une boucle sur mesure</b>
    <label><span class="small muted">{`Distance : ${bKm} km`}</span><input type="range" id="paBKm" min={sport === 'bike' ? 10 : 2} max={sport === 'bike' ? 150 : 42} step="1" bind:value={bKm} /></label>
    <p class="small muted"><span>{ici ? 'Départ : ta position, arrondie à 100 m avant l’envoi.' : centre ? `Départ : centre de « ${centre.nom} ». Touche « Autour de moi » pour partir de chez toi.` : 'Touche « Autour de moi » ou cherche un lieu : la boucle part de là.'}</span></p>
    <div class="pa-act"><button type="button" class="btn" id="paBGo" onclick={() => creerBoucle(false)} disabled={bCharge}>Calculer la boucle</button>{#if boucles.length}<button type="button" class="btn ghost" id="paBAutre" onclick={() => creerBoucle(true)} disabled={bCharge}>Autre direction</button>{/if}</div>
    {#if bCharge}<p class="small muted"><span class="pa-spin" aria-hidden="true"></span> <span>Calcul sur les chemins d’OpenStreetMap…</span></p>{/if}
    {#if bErr}<p class="err"><span>{bErr}</span></p>{/if}
    <p class="small muted"><span>Itinéraire calculé par BRouter sur les données OpenStreetMap ; distance visée à 12 % près.</span></p>
  </div>
{:else if panneau === 'itin'}
  <div class="card pa-filtres" id="paItin">
    <b>Itinéraire</b>
    <p class="small muted"><span>{ici ? 'Départ : ta position.' : centre ? `Départ : centre de « ${centre.nom} ». Touche le bouton de position pour partir d’où tu es.` : 'Touche le bouton de position ou cherche un lieu : l’itinéraire part de là.'}</span> <span>{arrivee ? 'Arrivée : le drapeau sur la carte.' : 'Touche la carte pour placer l’arrivée.'}</span></p>
    <div class="pa-act"><button type="button" class="btn" id="paIGo" onclick={calculerItin} disabled={iCharge || !arrivee}>Calculer</button>{#if arrivee}<button type="button" class="btn ghost" onclick={() => (arrivee = null)}>Effacer l’arrivée</button>{/if}</div>
    {#if iCharge}<p class="small muted"><span class="pa-spin" aria-hidden="true"></span> <span>Calcul de l’itinéraire…</span></p>{/if}
    {#if iErr}<p class="err" id="paIErr"><span>{iErr}</span></p>{/if}
    <p class="small muted"><span>Avec la carte de la région téléchargée, le calcul se fait sur le téléphone, même sans réseau (sans dénivelé). Sinon, en ligne, par BRouter.</span></p>
  </div>
{:else if panneau === 'cartes'}
  <div class="card pa-filtres" id="paCartes">
    <b>Cartes hors ligne</b>
    <p class="small muted"><span>Télécharge une région une fois : la carte s’affiche et les itinéraires et boucles se calculent sans réseau.</span> <span>« Afficher » ouvre la carte sur la région ; ensuite, elle se dessine d’elle-même partout dans cette région, avec ou sans réseau.</span>{#if place} <span>{`Place utilisée sur le téléphone : ${mo(place.usage)} sur ${mo(place.quota)}.`}</span>{/if}</p>
    {#if !cat}<p class="small muted"><span>Aucune carte disponible pour l’instant (hors connexion ?).</span></p>{/if}
    {#if cat}
      <ul class="pa-regions">
        {#each cat.regions as r (r.id)}
          {@const m = etatDe(r.id)}{@const p = enCours[r.id]}
          <li data-region={r.id}>
            <span class="pa-rnom"><b>{r.nom}</b><span class="small muted">{#if p != null}<span>{`Téléchargement : ${nf0.format(p * 100)} %`}</span>{:else if m?.complete}<span>{`Installée · ${mo(m.taille)}`}</span>{#if m.sha256 !== r.sha256} · <span>mise à jour disponible</span>{/if}{:else if m}<span>{`Interrompue · ${nf0.format((m.parts.length / r.parts.length) * 100)} %`}</span>{:else}<span>{mo(r.taille)}</span>{/if}</span>
              {#if p != null}<span class="pa-prog"><i style="width:{(p * 100).toFixed(1)}%"></i></span>{/if}</span>
            {#if p != null}<button type="button" class="btn ghost" onclick={() => arrets[r.id]?.abort()}>Pause</button>
            {:else if m?.complete && m.sha256 === r.sha256}<span class="pa-rbtn"><button type="button" class="btn" data-voir={r.id} onclick={() => afficher(r.bbox)}>Afficher</button><button type="button" class="btn ghost" data-suppr={r.id} onclick={() => retirer(r.id)} aria-label={`Supprimer ${r.nom}`}>Supprimer</button></span>
            {:else}<button type="button" class="btn" data-dl={r.id} onclick={() => charger(r)}>{m ? (m.complete ? 'Mettre à jour' : 'Reprendre') : 'Télécharger'}</button>{/if}
          </li>
        {/each}
        {#each inst.filter((m) => !cat!.regions.some((r) => r.id === m.id)) as m (m.id)}
          <li><span class="pa-rnom"><b>{m.nom}</b><span class="small muted"><span>{`Installée · ${mo(m.taille)} · plus proposée`}</span></span></span><span class="pa-rbtn"><button type="button" class="btn" onclick={() => afficher(m.bbox)}>Afficher</button><button type="button" class="btn ghost" onclick={() => retirer(m.id)}>Supprimer</button></span></li>
        {/each}
      </ul>
      <p class="small muted"><span>{`Données OpenStreetMap du ${cat.donnees.slice(6, 8)}/${cat.donnees.slice(4, 6)}/${cat.donnees.slice(0, 4)}`}</span> · <span>carte Protomaps</span></p>
    {/if}
    {#if cErr}<p class="err"><span>{cErr}</span></p>{/if}
  </div>
{/if}

{#if err}<p class="err"><span>{err}</span></p>{/if}
{#if charge}<p class="small muted pa-wait"><span class="pa-spin" aria-hidden="true"></span> <span>Recherche des parcours…</span></p>{/if}
{#if centre && (routes.length || boucles.length)}
  <p class="small muted pa-centre"><span translate="no">{centre.nom}</span> · <span>{`${tous.length} parcours`}</span>{#if attente} · <span class="pa-spin" aria-hidden="true"></span> <span>Calcul des distances et dénivelés…</span>{/if}</p>
  {#if filtresActifs && masques > 0}
    <div class="pa-masq"><p class="small"><span>{!vus.length ? (attente ? 'Aucun parcours ne correspond pour l’instant : les détails arrivent encore.' : 'Aucun parcours ne correspond à ces filtres.') : `${masques} parcours masqués par les filtres`}</span></p><button type="button" class="btn ghost" id="paSansFiltre" onclick={sansFiltre}>Retirer les filtres</button></div>
  {/if}
{/if}

<div class="pa-stage" class:cache={vue !== 'carte'}>
  <div class="pa-map" bind:this={mapEl} role="application" aria-label="Carte des parcours"></div>
  <div class="pa-fabs">
    <button type="button" class="pa-fab" id="paLocate" aria-label="Ma position" onclick={maPosition}><svg viewBox="0 0 24 24" class="pa-ico" aria-hidden="true"><path d="M20 4 4 11l7 2 2 7z" /></svg></button>
    <button type="button" class="pa-fab pa-fab-txt" id="paBoucleBtn" aria-expanded={panneau === 'boucle'} onclick={() => (panneau = panneau === 'boucle' ? null : 'boucle')}><svg viewBox="0 0 24 24" class="pa-ico" aria-hidden="true"><path d="M4 12a8 8 0 1 0 3-6.2M4 4v4h4" /></svg><span>Boucle</span></button>
    <button type="button" class="pa-fab pa-fab-txt" id="paItinBtn" aria-expanded={panneau === 'itin'} onclick={() => { panneau = panneau === 'itin' ? null : 'itin'; iErr = ''; }}><svg viewBox="0 0 24 24" class="pa-ico" aria-hidden="true"><path d="M6 19a2 2 0 1 0 0-.01M18 7a2 2 0 1 0 0-.01M6 17V9a3 3 0 0 1 3-3h6M18 9v6a3 3 0 0 1-3 3h-5" /></svg><span>Itinéraire</span></button>
  </div>
  <div class="pa-fabs pa-fabs-d">
    <button type="button" class="pa-fab pa-fab-txt" id="paCartesBtn" aria-expanded={panneau === 'cartes'} onclick={() => { panneau = panneau === 'cartes' ? null : 'cartes'; if (panneau === 'cartes') ouvrirCartes(); }}><svg viewBox="0 0 24 24" class="pa-ico" aria-hidden="true"><path d="M12 3v11m0 0-4-4m4 4 4-4M5 17v3h14v-3" /></svg><span>Cartes</span></button>
  </div>
  {#if horsZone && (!enLigne || osmKo) && panneau !== 'cartes'}
    <div class="pa-horszone" class:haut={tous.length > 0} role="status"><p><span>Pas de carte téléchargée ici.</span> <span>Tes cartes :</span></p>
      <div class="pa-act">{#each complets as m (m.id)}<button type="button" class="btn" data-voir-zone={m.id} onclick={() => afficher(m.bbox)}>{m.nom}</button>{/each}</div></div>
  {/if}
  {#if panneau === 'itin'}<p class="pa-hint" role="status"><span>{arrivee ? 'Arrivée placée : touche « Calculer » ou un autre point de la carte.' : 'Touche la carte pour placer l’arrivée.'}</span></p>{/if}
  {#if tous.length}
    <div class="pa-car" bind:this={carEl} onscroll={defile}>
      {#each tous as r, i (r.id)}
        {@const d = det[r.id]}{@const m = mini(d)}
        <button type="button" class="pa-card" class:on={choisi === r.id} data-car={r.id} onclick={() => { if (choisi === r.id) fiche = r.id; else voir(r.id, true); }}>
          <span class="pa-num" style="--c:{coul(r.id)}">{i + 1}</span>
          <svg class="pa-thumb" viewBox="0 0 100 100" aria-hidden="true">{#if m}<path d={m} style="stroke:{coul(r.id)}" />{:else}<circle cx="50" cy="50" r="6" />{/if}</svg>
          <span class="pa-cbody"><b translate="no">{r.name}</b>{@render stats(r)}
            <span class="pa-tags">{#if r.boucleSurMesure}<span class="pa-tag">Sur mesure</span>{/if}{#if r.roundtrip || d?.boucle}<span class="pa-tag">Boucle</span>{/if}{#if d?.diff}<span class="pa-niv" style="--c:{NIVC[d.diff.niveau]}"><span>{NIV[d.diff.niveau]}</span></span>{:else if long(r)}<span class="pa-tag">Grand itinéraire</span>{/if}</span></span>
        </button>
      {/each}
    </div>
  {/if}
</div>

{#if vue === 'liste'}
  {#if !tous.length && !charge}<div class="card"><p class="small muted"><span>Cherche un lieu ou touche « Autour de moi » pour voir les parcours.</span></p></div>{/if}
  <ul class="pa-list">
    {#each tous as r, i (r.id)}
      {@const d = det[r.id]}{@const m = mini(d)}
      <li class="card" class:on={choisi === r.id}>
        <button type="button" class="pa-item" data-route={r.id} onclick={() => (choisi = choisi === r.id ? null : r.id)}>
          <svg class="pa-thumb" viewBox="0 0 100 100" aria-hidden="true">{#if m}<path d={m} style="stroke:{coul(r.id)}" />{:else}<circle cx="50" cy="50" r="6" />{/if}</svg>
          <span class="pa-cbody"><b translate="no">{r.name}</b>
            <span class="small muted"><span>{TYPE[r.route] || r.route}</span>{#if kmDe(r) != null && kmDe(r)! < 1e5} · <span>{`${nf1.format(kmDe(r)!)} km`}</span>{/if}{#if d && d.dplus != null} · <span>{`D+ ${nf0.format(d.dplus)} m`}</span>{/if}{#if (d?.from ?? r.from) != null && !r.boucleSurMesure} · <span>{`à ${nf1.format((d?.from ?? r.from)!)} km`}</span>{/if}{#if r.roundtrip || d?.boucle} · <span>Boucle</span>{/if}</span>
            {#if d && d.diff}<span class="pa-niv" style="--c:{NIVC[d.diff.niveau]}"><span>{NIV[d.diff.niveau]}</span></span>{:else if long(r)}<span class="small muted"><span>Grand itinéraire</span></span>{:else}<span class="pa-niv pa-sk" aria-hidden="true"></span>{/if}</span>
          <span class="pa-num" style="--c:{coul(r.id)}">{i + 1}</span>
        </button>
        {#if choisi === r.id}<div class="pa-det">{@render detail(r, true)}</div>{/if}
      </li>
    {/each}
  </ul>
{/if}

<button type="button" class="pa-vue" id="paVue" onclick={() => { vue = vue === 'carte' ? 'liste' : 'carte'; fiche = null; }}>
  {#if vue === 'carte'}<svg viewBox="0 0 24 24" class="pa-ico" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" /></svg> <span>Vue liste</span>{:else}<svg viewBox="0 0 24 24" class="pa-ico" aria-hidden="true"><path d="m9 4-5 2v14l5-2 6 2 5-2V4l-5 2z M9 4v14M15 6v14" /></svg> <span>Vue carte</span>{/if}
</button>

{#if ficheR}
  <div class="pa-sheet-back" role="presentation" onclick={() => (fiche = null)}></div>
  <div class="pa-sheet card" role="dialog" aria-modal="true" aria-label={ficheR.name}>
    <button type="button" class="ac-x" aria-label="Fermer" onclick={() => (fiche = null)}>×</button>
    <h3 translate="no">{ficheR.name}</h3>
    {@render stats(ficheR)}
    {@render detail(ficheR, false)}
  </div>
{/if}

<p class="small muted pa-osm"><span>Données</span> <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© les contributeurs d’OpenStreetMap</a> · <span>parcours balisés Waymarked Trails, boucles BRouter, altitudes Open-Meteo (Copernicus)</span></p>

<style>
  .pa-top { display: grid; grid-template-columns: minmax(0, 1fr) 48px 48px; gap: 8px; align-items: center; margin-bottom: 8px; }
  .pa-search { display: flex; align-items: center; gap: 6px; min-height: 52px; padding: 0 6px 0 14px; border-radius: 999px; border: 1px solid var(--line-2); background: var(--panel); box-shadow: 0 2px 10px rgb(0 0 0 / .08); min-width: 0; color: var(--ink); }
  .pa-search input { flex: 1; min-width: 0; border: 0; background: none; font: inherit; font-size: 16px; color: var(--ink); min-height: 44px; outline: none; }
  .pa-search input::-webkit-search-cancel-button { display: none; }
  .pa-x { border: 0; background: none; font-size: 24px; color: var(--ink); width: 36px; min-height: 44px; cursor: pointer; flex: none; }
  .pa-go { flex: none; border: 0; border-radius: 999px; background: var(--ink); color: var(--paper); font: 600 13px var(--f-body); padding: 0 12px; min-height: 40px; cursor: pointer; }
  .pa-go:disabled { opacity: .35; }
  .pa-ico { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; flex: none; }
  .pa-icon { position: relative; width: 48px; height: 48px; border-radius: 50%; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); display: grid; place-items: center; cursor: pointer; touch-action: manipulation; padding: 0; }
  .pa-icon[aria-expanded='true'] { background: var(--ink); color: var(--paper); }
  .pa-badge { position: absolute; top: -4px; right: -4px; min-width: 20px; height: 20px; border-radius: 10px; background: var(--tartan); color: #fff; font: 700 11px var(--f-body); display: grid; place-items: center; }
  .pa-seg { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; }
  .pa-seg::-webkit-scrollbar { display: none; }
  .pa-seg button { flex: none; min-height: 44px; padding: 0 14px; border-radius: 999px; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); font: 600 14px var(--f-body); cursor: pointer; touch-action: manipulation; }
  .pa-seg button[aria-pressed='true'] { background: var(--ink); color: var(--paper); border-color: var(--ink); }
  .pa-seg .pa-moi { margin-left: auto; background: var(--tartan); color: #fff; border-color: var(--tartan); }
  .pa-filtres { display: flex; flex-direction: column; gap: 10px; margin-bottom: 10px; }
  .pa-filtres label { display: flex; flex-direction: column; gap: 4px; }
  .pa-rayon select { font: inherit; font-size: 16px; min-height: 44px; padding: 8px 12px; border: 1px solid var(--line-2); border-radius: 12px; background: var(--panel); color: var(--ink); width: 100%; }
  .pa-filtres input[type=range] { width: 100%; min-height: 44px; }
  .pa-f { display: flex; flex-direction: column; gap: 4px; align-items: flex-start; }
  .pa-chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .pa-opt { text-align: left; min-height: 48px; padding: 0 14px; border-radius: 12px; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); font: inherit; cursor: pointer; }
  .pa-opt[aria-checked='true'] { background: var(--ink); color: var(--paper); border-color: var(--ink); font-weight: 650; }
  .bchip { font: inherit; font-size: 14px; min-height: 44px; padding: 8px 14px; border-radius: 999px; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
  .bchip[aria-pressed='true'] { background: var(--ink); color: var(--paper); border-color: var(--ink); font-weight: 650; }
  .pa-coche { display: inline-grid; place-items: center; width: 18px; height: 18px; border-radius: 5px; border: 1.5px solid currentColor; font-size: 12px; line-height: 1; vertical-align: -3px; }
  .pa-masq { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; margin: 0 0 10px; padding: 10px 14px; border-radius: 12px; background: var(--panel-2); }

  .pa-stage { position: relative; height: min(68vh, 620px); min-height: 380px; border-radius: 18px; overflow: hidden; border: 1px solid var(--line); margin-bottom: 70px; isolation: isolate; }
  .pa-stage.cache { position: absolute; left: -9999px; top: 0; width: 320px; height: 320px; min-height: 0; margin: 0; visibility: hidden; }
  .pa-map { position: absolute; inset: 0; background: var(--panel-2); z-index: 0; }
  :global(.pa-pin-w) { background: none; border: 0; }
  :global(.pa-pin) { display: grid; place-items: center; width: 28px; height: 28px; border-radius: 50% 50% 50% 0; transform: rotate(-45deg); background: var(--c); border: 2px solid #fff; box-shadow: 0 2px 6px rgb(0 0 0 / .35); }
  :global(.pa-pin b) { transform: rotate(45deg); color: #fff; font: 700 13px system-ui, sans-serif; line-height: 1; }
  :global(.pa-pin.on) { width: 34px; height: 34px; }
  :global([data-theme='dark']) .pa-map :global(.leaflet-tile-pane) { filter: brightness(.75) contrast(1.1) saturate(.8); }
  @media (prefers-color-scheme: dark) { :global(:root:not([data-theme='light'])) .pa-map :global(.leaflet-tile-pane) { filter: brightness(.75) contrast(1.1) saturate(.8); } }
  .pa-fabs { position: absolute; left: 10px; top: 10px; z-index: 500; display: flex; flex-direction: column; gap: 8px; align-items: flex-start; }
  .pa-fab { width: 48px; height: 48px; border-radius: 14px; border: 0; background: var(--panel); color: var(--ink); display: grid; place-items: center; box-shadow: 0 2px 8px rgb(0 0 0 / .25); cursor: pointer; touch-action: manipulation; padding: 0; }
  .pa-fab-txt { width: auto; padding: 0 12px; display: flex; gap: 6px; font: 600 14px var(--f-body); }
  .pa-fab[aria-expanded='true'] { background: var(--ink); color: var(--paper); }
  .pa-car { position: absolute; left: 0; right: 0; bottom: 10px; z-index: 500; display: flex; gap: 10px; overflow-x: auto; scroll-snap-type: x mandatory; padding: 0 8%; scrollbar-width: none; }
  .pa-car::-webkit-scrollbar { display: none; }
  .pa-card { position: relative; flex: 0 0 84%; max-width: 360px; scroll-snap-align: center; display: grid; grid-template-columns: 72px minmax(0, 1fr); gap: 10px; align-items: center; text-align: left; padding: 10px; border-radius: 16px; border: 2px solid transparent; background: var(--panel); color: var(--ink); font: inherit; box-shadow: 0 4px 16px rgb(0 0 0 / .2); cursor: pointer; overflow: hidden; }
  .pa-card.on { border-color: var(--ink); }
  .pa-num { position: absolute; top: 0; right: 0; min-width: 30px; height: 30px; padding: 0 6px; border-bottom-left-radius: 12px; background: var(--c); color: #fff; font: 700 14px var(--f-body); display: grid; place-items: center; }
  .pa-thumb { width: 72px; height: 72px; border-radius: 10px; background: var(--panel-2); }
  .pa-thumb path { fill: none; stroke-width: 5; stroke-linecap: round; stroke-linejoin: round; }
  .pa-thumb circle { fill: var(--line-2); }
  .pa-cbody { display: flex; flex-direction: column; gap: 4px; min-width: 0; padding-right: 24px; }
  .pa-cbody > b { display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; line-height: 1.2; }
  .pa-kv { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px; }
  .pa-kv > span { display: flex; flex-direction: column; min-width: 0; }
  .pa-kv small { color: var(--ink-2); font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .pa-kv b { font: 650 14px var(--f-data); white-space: nowrap; }
  .pa-tags { display: flex; gap: 4px; flex-wrap: wrap; }
  .pa-tag { font-size: 11px; font-weight: 650; padding: 1px 8px; border-radius: 999px; background: var(--panel-2); color: var(--ink-2); }
  .pa-vue { position: fixed; left: 50%; transform: translateX(-50%); bottom: calc(86px + env(safe-area-inset-bottom)); z-index: 900; display: flex; align-items: center; gap: 8px; min-height: 48px; padding: 0 22px; border-radius: 999px; border: 0; background: var(--ink); color: var(--paper); font: 650 15px var(--f-body); box-shadow: 0 4px 14px rgb(0 0 0 / .3); cursor: pointer; white-space: nowrap; }
  .pa-sheet-back { position: fixed; inset: 0; background: rgb(0 0 0 / .35); z-index: 1000; }
  .pa-sheet { position: fixed; left: 0; right: 0; bottom: 0; z-index: 1001; max-height: 78vh; overflow-y: auto; border-radius: 20px 20px 0 0; padding: 18px 16px calc(20px + env(safe-area-inset-bottom)); display: flex; flex-direction: column; gap: 10px; margin: 0; }
  .pa-sheet h3 { margin: 0 44px 0 0; }
  .pa-list { list-style: none; margin: 0 0 70px; padding: 0; display: flex; flex-direction: column; gap: 10px; }
  .pa-list li { padding: 0; overflow: hidden; display: flex; flex-direction: column; gap: 8px; }
  .pa-list li.on { padding-bottom: 14px; }
  .pa-det { display: flex; flex-direction: column; gap: 8px; margin: 0 16px; }
  .pa-item { position: relative; display: grid; grid-template-columns: 60px minmax(0, 1fr); gap: 12px; align-items: center; padding: 12px 16px; min-height: 56px; border: 0; background: none; color: var(--ink); font: inherit; text-align: left; cursor: pointer; width: 100%; }
  .pa-item .pa-thumb { width: 60px; height: 60px; }
  .pa-niv { font-size: 12px; font-weight: 650; padding: 2px 10px; border-radius: 999px; color: var(--c); background: color-mix(in srgb, var(--c) 14%, transparent); align-self: flex-start; }
  .pa-sk { width: 64px; height: 18px; background: var(--line); animation: pa-pulse 1.2s ease-in-out infinite; }
  .pa-svg { width: 100%; height: auto; max-height: 320px; border-radius: 12px; display: block; }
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
  .pa-alt { width: 100%; height: 70px; }
  .pa-alt polyline { fill: color-mix(in srgb, var(--tartan) 18%, transparent); stroke: var(--tartan); stroke-width: 1.5; }
  .pa-alt text { font: 9px var(--f-data); fill: var(--ink-2); }
  .pa-act { display: flex; flex-wrap: wrap; gap: 8px; }
  .pa-regions { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
  .pa-regions li { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 10px 0; border-bottom: 1px solid var(--line); }
  .pa-regions li:last-child { border-bottom: 0; }
  .pa-regions .btn { min-height: 44px; flex: none; }
  .pa-rbtn { display: flex; gap: 6px; flex: none; flex-wrap: wrap; justify-content: flex-end; }
  .pa-rnom { flex: 1; min-width: 150px; display: flex; flex-direction: column; gap: 3px; }
  .pa-prog { display: block; height: 6px; border-radius: 3px; background: var(--line); overflow: hidden; }
  .pa-prog i { display: block; height: 100%; background: var(--tartan); transition: width .3s; }
  .pa-fabs-d { left: auto; right: 10px; align-items: flex-end; }
  .pa-horszone { position: absolute; left: 10px; right: 10px; bottom: 10px; z-index: 500; background: var(--panel); color: var(--ink); border-radius: 14px; padding: 10px 12px; box-shadow: 0 2px 10px rgb(0 0 0 / .3); display: flex; flex-direction: column; gap: 8px; }
  .pa-horszone.haut { bottom: 150px; }
  .pa-horszone p { margin: 0; font-size: 14px; }
  .pa-horszone .btn { min-height: 44px; }
  .pa-hint { position: absolute; left: 50%; top: 66px; transform: translateX(-50%); z-index: 500; margin: 0; max-width: calc(100% - 150px); background: var(--ink); color: var(--paper); border-radius: 12px; padding: 8px 12px; font-size: 13.5px; text-align: center; }
  :global(.pa-pin.pa-arr) { --c: #1b1b1b; }
  .pa-act a { text-decoration: none; }
  .pa-centre, .pa-osm, .pa-wait { margin: 8px 0; display: flex; align-items: center; flex-wrap: wrap; gap: 4px; }
  .pa-spin { display: inline-block; width: 14px; height: 14px; border-radius: 50%; border: 2px solid var(--line-2); border-top-color: var(--tartan); animation: pa-rot .8s linear infinite; vertical-align: middle; }
  @keyframes pa-rot { to { transform: rotate(360deg); } }
  @keyframes pa-pulse { 50% { opacity: .4; } }
  @media (prefers-reduced-motion: reduce) { .pa-spin, .pa-sk { animation: none; } }
  p { margin: 0; }
  @media (max-width: 400px) {
    .pa-card { flex-basis: 90%; grid-template-columns: 54px minmax(0, 1fr); gap: 8px; padding: 8px; }
    .pa-card .pa-thumb { width: 54px; height: 54px; }
    .pa-cbody { padding-right: 18px; }
    .pa-kv b { font-size: 13px; }
    .pa-car { padding: 0 5%; }
  }
</style>
