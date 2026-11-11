<script lang="ts">
  // Panorama des sommets, façon PeakFinder : depuis ta position (ou le centre de la carte, ou un sommet), la ligne d'horizon
  // et les crêtes calculées sur le relief, les sommets nommés (visibles, ou cachés derrière une crête), la course du soleil
  // du jour. Le panorama suit tout seul l'orientation du téléphone : on le pointe vers une montagne, son nom s'affiche
  // (« Tu regardes »). Sans capteur (ordinateur), on le tourne du doigt. En mode caméra, les noms se posent sur l'image.
  // Hors ligne dans une zone téléchargée (relief et carte), en ligne partout. Calculs : core/panorama.ts.
  import { onMount, untrack } from 'svelte';
  import { horizon, vise, vise1, visee, viseeQuat, echelleVerticale, hauteurVisee, lisseCap, echantillonneur, tuilesRelief, tuilesSommets, sommetsDe, dedoublonne, courseSoleil, soleil, CARDINAUX, YEUX, type Horizon, type Vu, type Sommet, type LL } from '../../core/panorama';
  import { lireRelief, tuileVectorielle } from '../cartes';
  import { P, maPosition } from './etat.svelte';
  import type { Grille } from '../../core/relief';

  let { depart = null, centre = null, voirSurCarte, ferme }: { depart?: LL | null; centre?: LL | null; voirSurCarte: (lon: number, lat: number) => void; ferme: () => void } = $props();

  let origine: 'moi' | 'carte' | 'sommet' = $state(untrack(() => depart) ? 'sommet' : 'moi');
  let obs: LL | null = $state(untrack(() => depart));
  let nomObs = $state('');
  let alt = $state(0), rayon = $state(60000);
  let etat = $state(''), erreur = $state(''), incomplet = $state(false);
  let hz: Horizon | null = $state.raw(null);
  let vus: Vu[] = $state.raw([]);
  let vue = $state(0), k = $state(9), caches = $state(false), mode: 'pano' | 'camera' = $state('pano');
  let decal = $state(0), fov = $state(55);
  // orientation du téléphone : cap et hauteur visés par la caméra (core/panorama.ts : visee)
  let auto = $state(false), manuel = false, capteur: { cap: number; haut: number } | null = null, imprecis = $state(false), relatif = $state(false), absolu = false;
  let capteurQ: { stop: () => void } | null = null;
  let orientation: 'attente' | 'ok' | 'demander' | 'absente' = $state('attente');
  let regarde: Vu | null = $state.raw(null);
  let choix: Vu | null = $state(null), liste = $state(false);
  let canvas: HTMLCanvasElement, boite: HTMLDivElement, video: HTMLVideoElement;
  let W = 0, Hh = 0, flux: MediaStream | null = null, calcul = 0;

  const wrap = (a: number) => ((a % 360) + 540) % 360 - 180;
  const dir = (az: number) => CARDINAUX.reduce((b, c) => (Math.abs(wrap(c[0] - az)) < Math.abs(wrap(b[0] - az)) ? c : b))[1];
  async function parLots<T, U>(xs: T[], n: number, f: (x: T) => Promise<U>, prog: (i: number) => void): Promise<U[]> {
    const out: U[] = new Array(xs.length); let i = 0, fait = 0;
    await Promise.all(Array.from({ length: n }, async () => { while (i < xs.length) { const j = i++; out[j] = await f(xs[j]); prog(++fait); } }));
    return out;
  }

  async function calculer() {
    const id = ++calcul; erreur = ''; choix = null; hz = null; vus = []; incomplet = false;
    try {
      if (origine === 'moi') { etat = 'Position…'; const p = P.ici && Date.now() - P.ici.t < 120e3 ? P.ici : await maPosition(); obs = [p.lon, p.lat]; nomObs = 'Ta position'; }
      else if (origine === 'carte') { if (!centre) throw new Error('Centre de la carte inconnu.'); obs = centre; nomObs = 'Centre de la carte'; }
      if (!obs) throw new Error('Point de vue inconnu.');
      const o = obs;
      // relief
      const tr = tuilesRelief(o, rayon); const grilles = new Map<string, Grille | null>();
      const gs = await parLots(tr, 8, ([z, x, y]) => lireRelief(z, x, y), (i) => { if (id === calcul) etat = `Relief : ${i}/${tr.length}`; });
      if (id !== calcul) return;
      tr.forEach(([z, x, y], i) => grilles.set(`${z}/${x}/${y}`, gs[i]));
      const manque = gs.filter((g) => !g).length; incomplet = manque > tr.length * 0.3;
      if (manque === tr.length) throw new Error(navigator.onLine ? 'Relief introuvable pour ce point de vue.' : 'Pas de relief ici hors ligne : télécharge la zone dans Cartes, ou reconnecte-toi.');
      const h = echantillonneur(grilles); const sol = h(o[0], o[1], 0);
      alt = (sol ?? P.ici?.alt ?? 0) + YEUX;
      etat = 'Ligne d’horizon…'; await new Promise((r) => setTimeout(r, 30)); if (id !== calcul) return;
      hz = horizon(h, o, alt, rayon, 0.5);
      // sommets nommés
      const ts = tuilesSommets(o, rayon);
      const lots = await parLots(ts, 8, async ([z, x, y]) => { const d = await tuileVectorielle(z, x, y).catch(() => null); return d ? sommetsDe(d, z, x, y) : []; }, (i) => { if (id === calcul) etat = `Sommets : ${i}/${ts.length}`; });
      if (id !== calcul) return;
      const essai = (window as unknown as { __sommetsEssai?: Sommet[] }).__sommetsEssai ?? []; // parcours e2e (la carte d'essai n'a pas de sommets)
      vus = vise(h, o, alt, dedoublonne([...lots.flat(), ...essai]), rayon);
      etat = '';
    } catch (e) { if (id === calcul) { erreur = (e as Error).message; etat = ''; } }
  }

  /* ---------------------------------------------------------------- dessin */
  let cibles: { x: number; y: number; v: Vu }[] = [];
  function dessine() {
    if (!canvas) return; const dpr = devicePixelRatio || 1; const ctx = canvas.getContext('2d'); if (!ctx) return;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(Hh * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(Hh * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, Hh);
    const cam = mode === 'camera'; const kk = cam ? W / fov : k; const ex = cam ? 1 : 1.7;
    // panorama : l'échelle verticale s'adapte pour que tout le relief visible tienne (très hauts sommets proches compris) ;
    // caméra : 1 degré = 1 degré, l'horizon descend quand on lève le téléphone
    let base = Hh / 2 + (capteur?.haut ?? 0) * kk, pxv = kk * ex;
    if (!cam && hz) {
      let mn = 0, mx = 0; const demi = W / 2 / kk;
      for (let d = -demi; d <= demi; d += hz.pas) { const a = hz.angles[Math.round(((((vue + d) % 360) + 360) % 360) / hz.pas) % hz.n]; if (a > -89) { mn = Math.min(mn, a); mx = Math.max(mx, a); } }
      ({ pxv, base } = echelleVerticale(mn, mx, kk, Hh));
    } else if (!cam) base = Hh * 0.74;
    const y = (a: number) => base - a * pxv; const x = (az: number) => W / 2 + wrap(az - vue) * kk;
    if (!cam) { const g = ctx.createLinearGradient(0, 0, 0, base); g.addColorStop(0, '#8DB8E2'); g.addColorStop(1, '#E6F0F8'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, Hh); }
    if (hz) {
      const n = hz.plans.length;
      for (let p = n - 1; p >= 0; p--) {
        const t = n > 1 ? p / (n - 1) : 1; // 0 = proche, 1 = loin
        ctx.beginPath(); let premier = true;
        for (let px = 0; px <= W + 2; px += 2) {
          const az = vue + (px - W / 2) / kk; const i = Math.round((((az % 360) + 360) % 360) / hz.pas) % hz.n; const a = hz.plans[p][i];
          const yy = Number.isFinite(a) && a > -89 ? y(a) : Hh; if (premier) { ctx.moveTo(px, yy); premier = false; } else ctx.lineTo(px, yy);
        }
        if (cam) { ctx.strokeStyle = p === n - 1 ? 'rgba(255,255,255,.95)' : `rgba(255,255,255,${0.25 + 0.35 * t})`; ctx.lineWidth = p === n - 1 ? 2.2 : 1; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 3; ctx.stroke(); ctx.shadowBlur = 0; }
        else { ctx.lineTo(W + 2, Hh); ctx.lineTo(0, Hh); ctx.closePath(); const c = (a: number, b: number) => Math.round(a + (b - a) * t); ctx.fillStyle = `rgb(${c(47, 196)},${c(61, 212)},${c(84, 230)})`; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 0.8; ctx.stroke(); }
      }
    }
    // soleil du jour
    if (obs) {
      const t0 = Math.floor(Date.now() / 86400000) * 86400000; const c = courseSoleil(t0, obs[1], obs[0]);
      ctx.setLineDash([4, 4]); ctx.strokeStyle = cam ? 'rgba(255,200,80,.9)' : 'rgba(230,140,20,.85)'; ctx.lineWidth = 1.5; ctx.beginPath(); let prev: number | null = null;
      for (const s of c) { const xx = x(s.az); if (prev != null && Math.abs(xx - prev) > W / 2) ctx.moveTo(xx, y(s.el)); else if (prev == null) ctx.moveTo(xx, y(s.el)); else ctx.lineTo(xx, y(s.el)); prev = xx; }
      ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = cam ? '#FFD27A' : '#B86A00'; ctx.font = '600 11px system-ui, sans-serif'; ctx.textAlign = 'center';
      for (const s of c) { const hr = new Date(s.t); if (hr.getMinutes() < 20 && hr.getHours() % 2 === 0 && s.el > 0) ctx.fillText(`${hr.getHours()} h`, x(s.az), y(s.el) - 6); }
      const now = soleil(Date.now(), obs[1], obs[0]); if (now.el > -2) { ctx.beginPath(); ctx.arc(x(now.az), y(now.el), 7, 0, 2 * Math.PI); ctx.fillStyle = '#FFB300'; ctx.fill(); }
    }
    // sommets : le plus haut d'abord, pas deux étiquettes l'une sur l'autre
    cibles = []; const places: number[] = []; const haut = Math.max(70, Hh * 0.18);
    ctx.textAlign = 'left';
    for (const v of vus) {
      if (!v.visible && !caches) continue; const xx = x(v.az); if (xx < -20 || xx > W + 20) continue;
      if (places.some((p) => Math.abs(p - xx) < 15)) continue; places.push(xx);
      const yy = y(v.ang); ctx.font = `${v.visible ? '600' : 'italic 500'} 12px system-ui, sans-serif`;
      const txt = `${v.nom}  ${Math.round(v.h)} m`; const y0 = Math.max(30 + ctx.measureText(txt).width * 0.85, Math.min(yy - 18, haut + 10)); // le nom penché tient sous l'échelle
      ctx.strokeStyle = cam ? 'rgba(255,255,255,.8)' : v.visible ? 'rgba(16,35,63,.7)' : 'rgba(16,35,63,.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx, y0); ctx.stroke();
      ctx.beginPath(); ctx.arc(xx, yy, 2.5, 0, 2 * Math.PI); ctx.fillStyle = cam ? '#fff' : '#10233F'; ctx.fill();
      ctx.save(); ctx.translate(xx + 3, y0 - 2); ctx.rotate(-Math.PI / 3.2);
      if (cam) { ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 3; }
      const vis = regarde === v; if (vis) ctx.font = '700 14px system-ui, sans-serif';
      ctx.fillStyle = vis ? (cam ? '#FFB37A' : '#B33A00') : cam ? '#fff' : v.visible ? '#10233F' : 'rgba(16,35,63,.55)';
      ctx.fillText(txt, 0, 0); ctx.restore();
      cibles.push({ x: xx, y: y0, v });
    }
    // échelle des directions
    ctx.fillStyle = cam ? 'rgba(0,0,0,.35)' : 'rgba(255,255,255,.55)'; ctx.fillRect(0, 0, W, 24);
    ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'center'; const pas = kk > 14 ? 5 : 10;
    for (let a = Math.floor((vue - W / 2 / kk) / pas) * pas; a <= vue + W / 2 / kk; a += pas) {
      const xx = x(a), na = ((a % 360) + 360) % 360; const c = CARDINAUX.find(([d]) => d === na);
      ctx.fillStyle = cam ? '#fff' : '#10233F'; ctx.fillRect(xx, 18, 1, 6);
      if (c) ctx.fillText(c[1], xx, 14); else if (na % 30 === 0) { ctx.globalAlpha = 0.7; ctx.fillText(`${na}°`, xx, 14); ctx.globalAlpha = 1; }
    }
    ctx.fillStyle = '#FC4C02'; ctx.fillRect(W / 2 - 1, 0, 2, 26);
  }

  /* ---------------------------------------------------------------- gestes */
  let tire: { x: number; v: number; d: number; bouge: boolean } | null = null;
  function bas(e: PointerEvent) { tire = { x: e.clientX, v: (mode === 'camera' || relatif) && auto ? decal : vue, d: 0, bouge: false }; canvas.setPointerCapture(e.pointerId); }
  function bouge(e: PointerEvent) {
    if (!tire) return; const dx = e.clientX - tire.x; if (Math.abs(dx) > 4) tire.bouge = true; if (!tire.bouge) return;
    const kk = mode === 'camera' ? W / fov : k;
    if (mode === 'camera' && auto) decal = tire.v - dx / kk; // en caméra : petit réglage si la boussole est décalée
    else if (auto && relatif) decal = tire.v - dx / kk; // boussole absente : on cale le nord à la main, une fois
    else { if (auto) { auto = false; manuel = true; } vue = (tire.v - dx / kk + 360) % 360; }
  }
  function haut(e: PointerEvent) {
    if (tire && !tire.bouge) { const r = canvas.getBoundingClientRect(); const px = e.clientX - r.left, py = e.clientY - r.top;
      const c = cibles.filter((c) => Math.abs(c.x - px) < 24 && py < c.y + 30).sort((a, b) => Math.abs(a.x - px) - Math.abs(b.x - px))[0]; choix = c ? c.v : null; }
    tire = null;
  }
  const zoom = (f: number) => (k = Math.max(3, Math.min(60, k * f)));
  function vers(v: Vu) { auto = false; manuel = true; vue = v.az; choix = v; liste = false; }

  const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const MSG_REFUS = iphone ? 'Orientation refusée : ferme le panorama, rouvre-le et accepte « Mouvement et orientation ».'
    : 'Capteurs bloqués : dans Chrome, menu ⋮ › Paramètres › Paramètres des sites › Capteurs de mouvement, autorise ce site. Sinon, fais glisser pour tourner.';
  /** Demande l'accès aux capteurs (sur un appui) puis attend une mesure ; Android : essaie aussi le capteur d'orientation absolue. */
  async function demander() {
    const D = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent;
    let refus = false; try { if (D?.requestPermission) refus = (await D.requestPermission()) !== 'granted'; } catch { /* déjà accordée ou indisponible */ }
    essaieCapteur(); orientation = 'attente'; manuel = false; erreur = '';
    // certains navigateurs disent « refusé » mais envoient quand même les mesures : on attend avant de conclure
    setTimeout(() => { if (!capteur) { orientation = 'absente'; if (refus || D?.requestPermission) erreur = MSG_REFUS; } }, 2000);
  }
  async function basculeAuto() { if (auto) { auto = false; manuel = true; return; } decal = 0; manuel = false; if (capteur) auto = true; else await demander(); }
  function mesure(m: { cap: number; haut: number }) {
    capteur = capteur ? { cap: lisseCap(capteur.cap, m.cap, 0.25), haut: capteur.haut * 0.75 + m.haut * 0.25 } : m;
    if (orientation !== 'ok') { orientation = 'ok'; erreur = ''; if (!manuel) auto = true; }
  }
  // Android : « deviceorientationabsolute » (alpha par rapport au nord), sinon le capteur AbsoluteOrientationSensor ;
  // iPhone : webkitCompassHeading. Sans boussole (orientation seulement relative), le panorama suit quand même le
  // téléphone : on cale le nord une fois en faisant glisser l'image.
  let dernierRel: { cap: number; haut: number } | null = null;
  const capte = (e: DeviceOrientationEvent & { webkitCompassHeading?: number; webkitCompassAccuracy?: number }) => {
    if (e.beta == null || e.gamma == null) return;
    if (typeof e.webkitCompassHeading === 'number' && !isNaN(e.webkitCompassHeading)) { absolu = true; relatif = false; imprecis = (e.webkitCompassAccuracy ?? 0) > 25; return mesure({ cap: e.webkitCompassHeading, haut: hauteurVisee(e.beta, e.gamma) }); }
    if ((e.absolute || e.type === 'deviceorientationabsolute') && e.alpha != null) { absolu = true; relatif = false; return mesure(visee(e.alpha, e.beta, e.gamma)); }
    if (e.alpha != null) { dernierRel = visee(e.alpha, e.beta, e.gamma); if (relatif) mesure(dernierRel); }
  };
  function essaieCapteur() {
    const S = (window as unknown as { AbsoluteOrientationSensor?: new (o: object) => { quaternion?: number[]; start: () => void; stop: () => void; addEventListener: (t: string, f: () => void) => void } }).AbsoluteOrientationSensor;
    if (!S || capteurQ || absolu) return;
    try { const c = new S({ frequency: 30 }); c.addEventListener('reading', () => { if (c.quaternion && c.quaternion.length === 4) { absolu = true; relatif = false; mesure(viseeQuat(c.quaternion as [number, number, number, number])); } }); c.addEventListener('error', () => {}); c.start(); capteurQ = c; } catch { /* capteur indisponible */ }
  }
  async function basculeCamera() {
    if (mode === 'camera') { mode = 'pano'; flux?.getTracks().forEach((t) => t.stop()); flux = null; return; }
    try { flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }); video.srcObject = flux; await video.play().catch(() => {}); mode = 'camera'; decal = 0; manuel = false; if (capteur) auto = true; else await demander(); }
    catch { erreur = 'Caméra indisponible : autorise-la pour Tempo dans les réglages du téléphone.'; }
  }

  onMount(() => {
    const ro = new ResizeObserver(() => { W = boite.clientWidth; Hh = boite.clientHeight; }); ro.observe(boite); W = boite.clientWidth; Hh = boite.clientHeight;
    addEventListener('deviceorientationabsolute', capte as EventListener, true); addEventListener('deviceorientation', capte as EventListener, true);
    const D = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => unknown } }).DeviceOrientationEvent;
    setTimeout(() => { if (!capteur) essaieCapteur(); }, 1200);
    setTimeout(() => {
      if (capteur) return;
      if (dernierRel) { relatif = true; mesure(dernierRel); return; } // pas de boussole : orientation relative, nord calé à la main
      orientation = D?.requestPermission ? 'demander' : 'absente';
    }, 2200);
    let raf = 0; const boucle = () => {
      if (auto && capteur) vue = lisseCap(vue, capteur.cap + decal, 0.35);
      // sommet visé : le plus proche du centre (à 30 px près), annoncé sous le panorama
      const kk = mode === 'camera' ? W / fov : k; const r = auto ? vise1(vus, vue, Math.max(1.5, 30 / kk), caches) : null; if (r !== regarde) regarde = r;
      dessine(); raf = requestAnimationFrame(boucle);
    }; raf = requestAnimationFrame(boucle);
    document.body.classList.add('pk-ouvert'); void calculer();
    requestAnimationFrame(() => document.querySelector<HTMLElement>('.pk-top .pk-ico')?.focus());
    return () => { cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('deviceorientationabsolute', capte as EventListener, true); removeEventListener('deviceorientation', capte as EventListener, true); flux?.getTracks().forEach((t) => t.stop()); try { capteurQ?.stop(); } catch { /* déjà arrêté */ } document.body.classList.remove('pk-ouvert'); calcul++; };
  });
  const visibles = $derived(vus.filter((v) => v.visible));
  const km = (d: number) => (d < 10000 ? (d / 1000).toFixed(1) : Math.round(d / 1000).toString()).replace('.', ',');
  function depuisSommet(v: Vu) { obs = [v.lon, v.lat]; origine = 'sommet'; nomObs = v.nom; void calculer(); }
</script>

<div class="pk" role="dialog" aria-modal="true" aria-label="Sommets autour de toi" class:cam={mode === 'camera'}>
  <header class="pk-top">
    <button type="button" class="pk-ico" aria-label="Fermer le panorama" onclick={ferme}>✕</button>
    <div class="pk-titre"><b>Sommets</b><span class="small"><span>{nomObs || '…'}</span>{#if hz}{' · '}<span>{Math.round(alt)} m</span>{/if}{' · '}<span>cap {Math.round(vue)}° {dir(vue)}</span></span></div>
    <button type="button" class="pk-ico" aria-label="Liste des sommets visibles" aria-expanded={liste} onclick={() => (liste = !liste)}>☰</button>
  </header>
  <div class="pk-opts">
    <div class="seg" role="group" aria-label="Point de vue">
      <button type="button" aria-pressed={origine === 'moi'} onclick={() => { origine = 'moi'; void calculer(); }}>Ma position</button>
      <button type="button" aria-pressed={origine === 'carte'} disabled={!centre} onclick={() => { origine = 'carte'; void calculer(); }}>Centre de la carte</button>
    </div>
    <div class="seg" role="group" aria-label="Portée">{#each [30000, 60000, 120000] as r (r)}<button type="button" aria-pressed={rayon === r} onclick={() => { rayon = r; void calculer(); }}>{r / 1000} km</button>{/each}</div>
  </div>

  <div class="pk-vue" bind:this={boite}>
    <video bind:this={video} class="pk-video" playsinline muted hidden={mode !== 'camera'}></video>
    <canvas bind:this={canvas} class="pk-canvas" style="width:100%;height:100%" onpointerdown={bas} onpointermove={bouge} onpointerup={haut} onpointercancel={() => (tire = null)} aria-label="Panorama : pointe le téléphone vers une montagne, ou fais glisser pour tourner ; touche un nom pour le détail"></canvas>
    {#if orientation === 'demander' && !auto}<button type="button" class="btn pk-activer" onclick={basculeAuto}>Activer l’orientation du téléphone</button>{/if}
    {#if etat}<p class="pk-etat" aria-live="polite">{etat}</p>{/if}
    {#if erreur}<p class="pk-err" role="alert">{erreur}</p>{/if}
    <div class="pk-zoom"><button type="button" class="pk-ico" aria-label="Zoomer" onclick={() => zoom(1.4)} disabled={mode === 'camera'}>+</button><button type="button" class="pk-ico" aria-label="Dézoomer" onclick={() => zoom(1 / 1.4)} disabled={mode === 'camera'}>−</button></div>
    {#if liste}
      <div class="pk-liste">
        <p class="small"><b>{visibles.length}</b> <span>{visibles.length > 1 ? 'sommets visibles' : 'sommet visible'}</span>{#if vus.length > visibles.length} · <span>{vus.length - visibles.length} cachés par le relief</span>{/if}</p>
        <ul>{#each visibles.slice(0, 60) as v (v.nom + v.lon)}<li><button type="button" onclick={() => vers(v)}><b>{v.nom}</b><span class="small muted">{Math.round(v.h)} m · {km(v.d)} km · {dir(v.az)}</span></button></li>{:else}<li class="small muted">{etat ? 'Calcul en cours…' : 'Aucun sommet nommé en vue.'}</li>{/each}</ul>
      </div>
    {/if}
  </div>

  {#if regarde && !choix}
    <button type="button" class="pk-regarde" aria-live="polite" onclick={() => (choix = regarde)}>
      <span class="small">Tu regardes</span><b>{regarde.nom}</b><span class="small"><span>{Math.round(regarde.h)} m</span> · <span>{km(regarde.d)} km</span></span>
    </button>
  {/if}
  {#if choix}
    <div class="pk-fiche" aria-live="polite">
      <p><b>{choix.nom}</b> · <span>{Math.round(choix.h)} m</span></p>
      <p class="small"><span>{km(choix.d)} km</span> · <span>direction {Math.round(choix.az)}° {dir(choix.az)}</span> · <span>{choix.visible ? 'visible d’ici' : 'caché par le relief'}</span></p>
      <div class="pk-row">
        <button type="button" class="btn ghost" onclick={() => voirSurCarte(choix!.lon, choix!.lat)}>Voir sur la carte</button>
        <button type="button" class="btn ghost" onclick={() => depuisSommet(choix!)}>Panorama depuis ce sommet</button>
      </div>
    </div>
  {/if}

  <footer class="pk-bas">
    {#if orientation !== 'absente'}<button type="button" class="btn ghost" aria-pressed={auto} id="pkAuto" onclick={basculeAuto}>Suivre le téléphone</button>{/if}
    <button type="button" class="btn ghost" aria-pressed={mode === 'camera'} id="pkCamera" onclick={basculeCamera}>Caméra</button>
    <button type="button" class="btn ghost" aria-pressed={caches} onclick={() => (caches = !caches)}>Cachés</button>
  </footer>
  {#if relatif && auto}<p class="pk-aide small">Pas de boussole : tourne-toi vers un sommet que tu connais et fais glisser l’image pour le caler. Le panorama suit ensuite ton téléphone.</p>{/if}
  {#if imprecis}<p class="pk-aide small">Boussole imprécise : dessine un 8 dans l’air avec le téléphone.</p>{/if}
  {#if mode === 'camera'}<p class="pk-aide small">Les noms suivent ton téléphone. S’ils sont décalés de quelques degrés, fais glisser l’image une fois pour corriger.</p>{:else if orientation === 'absente'}<p class="pk-aide small">Pas de boussole sur cet appareil : fais glisser pour tourner.</p>{:else if auto}<p class="pk-aide small">Pointe ton téléphone vers une montagne : son nom s’affiche.</p>{/if}
  {#if incomplet}<p class="pk-aide small">Relief incomplet hors ligne : seule la zone téléchargée est dessinée.</p>{/if}
  <p class="pk-src small">Relief : Terrain Tiles · sommets © OpenStreetMap · courbure et réfraction comprises</p>
</div>

<style>
  .pk { position: fixed; inset: 0; z-index: 95; display: flex; flex-direction: column; background: var(--paper); color: var(--ink); padding: env(safe-area-inset-top) 0 env(safe-area-inset-bottom); }
  :global(body.pk-ouvert) { overflow: hidden; }
  .pk-top { display: grid; grid-template-columns: 48px 1fr 48px; align-items: center; padding: 6px 8px; gap: 4px; }
  .pk-titre { display: flex; flex-direction: column; align-items: center; text-align: center; min-width: 0; }
  .pk-titre .small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; }
  .pk-ico { width: 44px; height: 44px; border-radius: 50%; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); font-size: 18px; cursor: pointer; }
  .pk-opts { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; padding: 0 12px 8px; }
  .pk-opts .seg button { min-height: 44px; }
  .pk-vue { position: relative; flex: 1; min-height: 200px; overflow: hidden; background: #0b1220; }
  .pk-video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .pk-canvas { position: absolute; inset: 0; touch-action: none; cursor: grab; }
  .pk-etat, .pk-err { position: absolute; left: 50%; top: 40%; transform: translateX(-50%); margin: 0; padding: 8px 14px; border-radius: 12px; background: rgba(16,35,63,.85); color: #fff; font-weight: 600; max-width: 86%; text-align: center; }
  .pk-err { background: rgba(160,30,30,.9); }
  .pk-zoom { position: absolute; right: 10px; bottom: 10px; display: flex; flex-direction: column; gap: 8px; }
  .pk-liste { position: absolute; left: 8px; right: 8px; top: 30px; max-height: 60%; overflow-y: auto; background: var(--panel); border: 1px solid var(--line); border-radius: 14px; padding: 8px 12px; box-shadow: 0 8px 30px rgba(0,0,0,.25); }
  .pk-liste ul { list-style: none; margin: 0; padding: 0; }
  .pk-liste li button { display: flex; justify-content: space-between; gap: 10px; width: 100%; min-height: 44px; align-items: center; background: none; border: 0; border-bottom: 1px solid var(--line); color: var(--ink); font: inherit; text-align: left; cursor: pointer; }
  .pk-activer { position: absolute; left: 50%; bottom: 16px; transform: translateX(-50%); min-height: 48px; white-space: nowrap; }
  .pk-regarde { margin: 10px 16px 0; min-height: 56px; display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; padding: 8px 14px; border-radius: 14px; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); font: inherit; text-align: left; cursor: pointer; }
  .pk-regarde b { font-size: 18px; }
  .pk-fiche { padding: 10px 16px 0; display: flex; flex-direction: column; gap: 4px; }
  .pk-fiche p { margin: 0; }
  .pk-row, .pk-bas { display: flex; flex-wrap: wrap; gap: 8px; }
  .pk-row .btn, .pk-bas .btn { min-height: 44px; }
  .pk-bas { justify-content: center; padding: 10px 12px 4px; }
  .pk-bas .btn[aria-pressed='true'] { background: var(--tint); border-color: var(--tartan); }
  .pk-aide, .pk-src { margin: 0; padding: 2px 16px; text-align: center; color: var(--ink-2); }
  .pk-src { font-size: 11px; padding-bottom: 6px; }
</style>
