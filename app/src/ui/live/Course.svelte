<script lang="ts">
  // Course guidée à la voix, au téléphone (maquette « Séance en direct ») : chaque étape de la séance du jour (plan, ou
  // course-marche du débutant) avec son chrono ou sa distance (GPS), l'allure visée et l'allure du moment ; la voix annonce
  // l'étape, prévient à 1 minute et à 10 secondes, puis 3-2-1 en bips ; pause, étape suivante, bilan. Écran gardé allumé.
  // Calculs et phrases : core/guide.ts. Cadre commun : live/Cadre.svelte.
  import { onMount } from 'svelte';
  import Cadre from './Cadre.svelte';
  import { annonce, alerte, bilan, estime, allure, pasGps, type Pas, type Point } from '../../core/guide';
  import { dire, coupe, deverrouiller, bip, vibre, eveil, setMode, type Mode } from '../muscu/voix';
  import { lireReglages, ecrireReglages } from '../muscu/etat';

  let { titre, pas, debutant = false, ferme }: { titre: string; pas: Pas[]; debutant?: boolean; ferme: (r: { min: number; km: number | null } | null) => void } = $props();

  const regl = $state(lireReglages()); setMode(regl.voix);
  const acc = () => (window as unknown as { __liveAccel?: number }).__liveAccel || 1; // parcours e2e : le temps passe plus vite
  let phase: 'intro' | 'route' | 'fin' = $state('intro');
  let i = $state(0), pause = $state(false), quitter = $state(false);
  let debut = 0, debutEtape = 0, arret = 0, pauses = 0, pausesEtape = 0;
  let ecoule = $state(0), reste = $state(0), m = $state(0), mEtape = 0, gpsOk = $state(false), allureNow: number | null = $state(null);
  let faits = $state(0), resume = $state({ min: 0, km: null as number | null });
  let timer: ReturnType<typeof setInterval> | null = null, watch: number | null = null, dernier: Point | null = null;
  const trace: { t: number; m: number }[] = []; const dits = new Set<string>();

  const p = $derived(pas[i]); const suivant = $derived(pas[i + 1] ?? null);
  const parDist = $derived(!!p?.distM && gpsOk);
  const NOM: Record<string, string> = { echauffement: 'Échauffement', effort: 'Effort', recup: 'Récupération', retour: 'Retour au calme', course: 'Course', marche: 'Marche' };
  const COUL: Record<string, string> = { echauffement: 'var(--tartan)', effort: 'var(--action)', recup: 'var(--grass)', retour: 'var(--tartan)', course: 'var(--action)', marche: 'var(--grass)' };
  const segs = $derived(pas.map((x, j) => ({ e: (phase === 'fin' || j < i ? 'fait' : j === i && phase === 'route' ? 'cur' : 'a') as 'fait' | 'cur' | 'a', c: COUL[x.genre] })));
  const mmss = (s: number) => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600); const mm = Math.floor((s % 3600) / 60); return `${h ? h + ':' + String(mm).padStart(2, '0') : mm}:${String(s % 60).padStart(2, '0')}`; };
  const km = (x: number) => (Math.round(x / 10) / 100).toFixed(2).replace('.', ',');
  const total = $derived(pas.reduce((a, x) => a + estime(x), 0));

  function demarrer() {
    deverrouiller(); eveil(true); phase = 'route'; debut = debutEtape = Date.now(); pauses = pausesEtape = 0; i = 0; mEtape = 0;
    if (navigator.geolocation) watch = navigator.geolocation.watchPosition((g) => {
      const pt: Point = { lat: g.coords.latitude, lon: g.coords.longitude, t: g.timestamp || Date.now(), acc: g.coords.accuracy };
      const r = pasGps(dernier, pt); if (!r.garde) return; if (!pause) m += r.d; dernier = pt; gpsOk = true;
      trace.push({ t: pt.t, m }); while (trace.length > 2 && pt.t - trace[0].t > 30000) trace.shift();
      const a = trace[0], b = trace[trace.length - 1]; allureNow = b.m - a.m > 40 ? (b.t - a.t) / 1000 / ((b.m - a.m) / 1000) : null;
    }, () => {}, { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 });
    void dire([titre, ...annonce(pas[0])], { essentiel: true, coupe: true });
  }
  function etape(j: number) {
    if (j >= pas.length) return finir();
    faits = Math.max(faits, j); i = j; debutEtape = Date.now(); pausesEtape = 0; mEtape = m; dits.clear();
    bip(990, 0.25); vibre([180]); void dire(annonce(pas[j]), { essentiel: true, coupe: true });
  }
  function tic() {
    if (phase !== 'route' || pause || !p) return;
    const now = Date.now(); ecoule = ((now - debut - pauses) / 1000) * acc();
    const e = ((now - debutEtape - pausesEtape) / 1000) * acc();
    if (parDist) {
      const r = Math.round(p.distM! - (m - mEtape)); reste = r;
      const a = alerte(p, suivant, Math.round(r / 50) * 50, true); if (a && !dits.has('d' + Math.round(r / 50))) { dits.add('d' + Math.round(r / 50)); void dire(a); }
      if (r <= 0) etape(i + 1);
    } else {
      const d = p.dureeS ?? estime(p); const r = Math.ceil(d - e); reste = r;
      for (const s of [60, 10]) if (r <= s && r > s - 2 && !dits.has('t' + s)) { dits.add('t' + s); const a = alerte(p, suivant, s); if (a) void dire(a, { essentiel: s === 10 }); }
      for (const s of [3, 2, 1]) if (r === s && !dits.has('b' + s)) { dits.add('b' + s); bip(560, 0.1); }
      if (r <= 0) etape(i + 1);
    }
  }
  function basculePause() {
    if (pause) { const d = Date.now() - arret; pauses += d; pausesEtape += d; pause = false; void dire(['C’est reparti'], { essentiel: true, coupe: true }); }
    else { arret = Date.now(); pause = true; void dire(['Pause'], { essentiel: true, coupe: true }); }
  }
  function finir() {
    const sec = ((Date.now() - debut - pauses) / 1000) * acc(); faits = Math.max(faits, i + 1);
    resume = { min: Math.max(1, Math.round(sec / 60)), km: gpsOk && m > 100 ? Math.round(m / 10) / 100 : null };
    phase = 'fin'; arreteGps(); eveil(false); bip(990, 0.4); vibre([200, 100, 200]);
    void dire(bilan(pas, faits, sec, gpsOk ? m : null), { essentiel: true, coupe: true });
  }
  function arreteGps() { if (watch != null) navigator.geolocation.clearWatch(watch); watch = null; }
  function fermer(r: { min: number; km: number | null } | null = null) { coupe(); arreteGps(); eveil(false); ferme(r); }
  const MODES: Mode[] = ['complet', 'essentiel', 'bips'];
  function modeSuivant() { regl.voix = MODES[(MODES.indexOf(regl.voix) + 1) % 3]; setMode(regl.voix); ecrireReglages({ ...regl }); }
  const options = [
    { label: 'Terminer la séance', primaire: true, fait: () => { quitter = false; finir(); } },
    { label: 'Abandonner', fait: () => { quitter = false; fermer(); } },
    { label: 'Continuer', fait: () => { quitter = false; } },
  ];

  onMount(() => {
    timer = setInterval(tic, 200); document.body.classList.add('live-ouvert');
    const vis = () => { if (!document.hidden && phase === 'route') eveil(true); }; document.addEventListener('visibilitychange', vis);
    requestAnimationFrame(() => document.getElementById('lvGo')?.focus());
    return () => { if (timer) clearInterval(timer); arreteGps(); document.removeEventListener('visibilitychange', vis); document.body.classList.remove('live-ouvert'); };
  });
</script>

<Cadre pre="lv" {titre} sous={phase === 'route' ? `${i + 1}/${pas.length} · ${mmss(ecoule)}` : ''} segments={segs} mode={regl.voix} changeMode={modeSuivant}
  quitte={() => (phase === 'route' ? (quitter = true) : fermer())} {quitter} {options} aria="Course guidée">
  {#snippet corps()}
    {#if phase === 'intro'}
      <div class="lv-bloc">
        <p class="lv-eb">Course guidée</p>
        <h2>{titre}</h2>
        <p class="small muted"><span>{pas.length} étapes</span> · <span>environ {Math.round(total / 60)} min</span></p>
        <ol class="lv-liste">{#each pas as x, j (j)}<li><span class="lv-pt" style="--c:{COUL[x.genre]}"></span><b>{x.rep ? `${x.label} ${x.rep[0]}/${x.rep[1]}` : x.label}</b> <span class="small muted">{x.distM ? `${km(x.distM)} km` : mmss(x.dureeS ?? 0)}{#if x.allure} · {allure((x.allure[0] + x.allure[1]) / 2)}/km{/if}</span></li>{/each}</ol>
        <p class="small muted">La voix annonce chaque étape et prévient avant la suivante. Garde l’appli ouverte : l’écran reste allumé. {#if !debutant}Les étapes en distance suivent le GPS ; sans GPS, elles sont chronométrées.{/if}</p>
      </div>
    {:else if phase === 'route' && p}
      <div class="lv-bloc lv-route" style="--c:{COUL[p.genre]}">
        <p class="lv-eb">{NOM[p.genre]}{#if p.rep} · {p.rep[0]}/{p.rep[1]}{/if}</p>
        <h2 class="lv-titre">{p.label}</h2>
        <div class="lv-gros" aria-live="off">{parDist ? `${Math.max(0, reste)} m` : mmss(reste)}</div>
        <div class="lv-chiffres">
          {#if p.allure}<div><span class="lv-v">{allure((p.allure[0] + p.allure[1]) / 2)}</span><span class="small">allure visée /km</span></div>{/if}
          <div><span class="lv-v">{allureNow ? allure(allureNow) : '—'}</span><span class="small">ton allure /km</span></div>
          <div><span class="lv-v">{gpsOk ? km(m) : '—'}</span><span class="small">km</span></div>
        </div>
        {#if pause}<p class="lv-pause">En pause</p>{/if}
        {#if suivant}<p class="small muted"><span>Ensuite :</span> <b>{suivant.rep ? `${suivant.label} ${suivant.rep[0]}/${suivant.rep[1]}` : suivant.label}</b> · <span>{suivant.distM ? `${km(suivant.distM)} km` : mmss(suivant.dureeS ?? 0)}</span></p>{:else}<p class="small muted">Dernière étape</p>{/if}
      </div>
    {:else}
      <div class="lv-bloc">
        <p class="lv-eb">Séance terminée</p>
        <h2>Bravo !</h2>
        <div class="lv-chiffres">
          <div><span class="lv-v">{resume.min}</span><span class="small">minutes</span></div>
          <div><span class="lv-v">{resume.km != null ? String(resume.km).replace('.', ',') : '—'}</span><span class="small">km</span></div>
          <div><span class="lv-v">{Math.min(faits, pas.length)}/{pas.length}</span><span class="small">étapes</span></div>
        </div>
        <p class="small muted">{debutant ? 'Note ta sortie pour que ton plan avance.' : 'Ta montre enregistre la séance : elle arrive dans Tempo à la prochaine synchro.'}</p>
      </div>
    {/if}
  {/snippet}
  {#snippet bas()}
    {#if phase === 'intro'}
      <button type="button" class="btn lv-go" id="lvGo" onclick={demarrer}>C’est parti</button>
    {:else if phase === 'route'}
      <div class="lv-outils"><button type="button" class="btn ghost" id="lvSuivante" onclick={() => etape(i + 1)}>Étape suivante</button></div>
      <button type="button" class="btn lv-go" id="lvPause" onclick={basculePause}>{pause ? 'Reprendre' : 'Pause'}</button>
    {:else}
      {#if debutant}<button type="button" class="btn lv-go" id="lvNoter" onclick={() => fermer(resume)}>Noter ma sortie</button>{/if}
      <button type="button" class="btn lv-go" class:ghost={debutant} id="lvFin" onclick={() => fermer()}>Fermer</button>
    {/if}
  {/snippet}
</Cadre>

<style>
  .lv-bloc { display: flex; flex-direction: column; gap: 12px; max-width: 560px; margin: 0 auto; }
  .lv-bloc h2 { margin: 0; font-size: 28px; line-height: 1.1; overflow-wrap: anywhere; }
  .lv-eb { margin: 0; font-size: 12px; font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase; color: var(--c, var(--action)); }
  .lv-liste { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
  .lv-liste li { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .lv-pt { width: 10px; height: 10px; border-radius: 50%; background: var(--c); flex: none; }
  .lv-route { text-align: center; align-items: center; }
  .lv-titre { font-size: 24px !important; }
  .lv-gros { font-family: var(--f-data); font-weight: 700; font-size: clamp(64px, 24vw, 112px); line-height: 1; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; color: var(--ink); }
  .lv-chiffres { display: grid; grid-template-columns: repeat(auto-fit, minmax(96px, 1fr)); gap: 8px; width: 100%; }
  .lv-chiffres > div { display: flex; flex-direction: column; align-items: center; gap: 2px; background: var(--panel); border-radius: 16px; padding: 12px 6px; }
  .lv-v { font-family: var(--f-data); font-weight: 700; font-size: 26px; font-variant-numeric: tabular-nums; }
  .lv-pause { margin: 0; padding: 6px 14px; border-radius: 999px; background: var(--warn-bg); color: var(--amber); font-weight: 600; }
  .lv-go { align-self: stretch; min-height: 60px; font-size: 18px; }
  .lv-outils { display: flex; justify-content: center; gap: 8px; }
  .lv-outils .btn { min-height: 44px; }
</style>
