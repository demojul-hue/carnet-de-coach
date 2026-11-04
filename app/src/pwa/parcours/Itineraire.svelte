<script lang="ts">
  // Itinéraire : par points touchés sur la carte (départ = ma position si je veux), recalculé à chaque point ; ou boucle
  // sur mesure. Sur le téléphone quand la zone est téléchargée, sinon en ligne (BRouter). Profil, durée, Suivre, GPX.
  import { untrack } from 'svelte';
  import { nf1 } from '../../core/util';
  import { capDe } from '../../core/boucle';
  import { P, maPosition, nouvelId, type Trace } from './etat.svelte';
  import { parPoints, boucleDe, type Calc } from './calcul';
  import FicheTrace from './FicheTrace.svelte';
  import type { Api } from './Carte.svelte';

  let { api }: { api?: Api } = $props();
  let bKm = $state(10); let bN = $state(0); let err = $state(''); let calcul = $state(false);
  let n = 0;
  const vers = (c: Calc, nom: string, source: Trace['source']): Trace => ({ id: nouvelId(), nom, pts: c.pts, prof: c.prof, km: c.km, dplus: c.dplus, dmoins: c.dmoins, sport: P.sport, source, date: Date.now(), local: c.local });
  // recalcul dès que les points changent (ajout, déplacement, suppression)
  $effect(() => {
    const pts = P.points.slice(); const sport = P.sport; if (P.modeItin !== 'points') return;
    if (pts.length < 2) { untrack(() => { P.trace = null; err = ''; }); return; }
    const k = ++n; untrack(() => { calcul = true; err = ''; });
    parPoints(pts, sport).then((c) => { if (k !== n) return; P.trace = vers(c, `Itinéraire de ${nf1.format(c.km)} km`, 'itineraire'); })
      .catch((e) => { if (k === n) err = (e as Error).message; }).finally(() => { if (k === n) calcul = false; });
  });
  async function depuisMoi() { err = ''; try { const p = await maPosition(); P.points = [[p.lon, p.lat], ...P.points]; api?.centre(p.lon, p.lat, 15); } catch (e) { err = (e as Error).message; } }
  function retourDepart() { if (P.points.length >= 2) P.points = [...P.points, P.points[0]]; }
  async function faireBoucle(autre = false) {
    err = ''; let dep = P.ici ? [P.ici.lon, P.ici.lat] as [number, number] : api?.centreCarte() ?? null;
    if (!P.ici) { try { const p = await maPosition(); dep = [p.lon, p.lat]; } catch { /* centre de la carte */ } }
    if (!dep) { err = 'Touche « Ma position » ou déplace la carte : la boucle part du centre.'; return; }
    if (autre) bN++; calcul = true;
    try { const c = await boucleDe(dep, bKm, capDe(bN), P.sport); P.trace = vers(c, `Boucle de ${nf1.format(c.km)} km`, 'boucle'); P.points = []; api?.fit(c.pts); }
    catch (e) { err = (e as Error).message; } finally { calcul = false; }
  }
  $effect(() => { if (P.modeItin === 'boucle') untrack(() => { P.points = []; }); });
</script>

<div class="it-modes" role="group" aria-label="Type d’itinéraire">
  <button type="button" aria-pressed={P.modeItin === 'points'} data-imode="points" onclick={() => { P.modeItin = 'points'; P.trace = null; }}>Par points</button>
  <button type="button" aria-pressed={P.modeItin === 'boucle'} data-imode="boucle" onclick={() => { P.modeItin = 'boucle'; P.trace = null; }}>Boucle</button>
</div>

{#if P.modeItin === 'points'}
  <p class="small muted" id="paIAide"><span>{P.points.length === 0 ? 'Touche la carte pour placer le départ, puis chaque étape et l’arrivée. Tu peux faire glisser un point.' : P.points.length === 1 ? 'Départ placé : touche la carte pour l’étape suivante.' : `${P.points.length} points · touche la carte pour continuer.`}</span></p>
  <div class="it-act">
    {#if !P.points.length}<button type="button" class="btn ghost" id="paIMoi" onclick={depuisMoi}>Partir de ma position</button>{/if}
    {#if P.points.length}<button type="button" class="btn ghost" id="paIAnnuler" onclick={() => (P.points = P.points.slice(0, -1))}>Retirer le dernier point</button>{/if}
    {#if P.points.length >= 2}<button type="button" class="btn ghost" id="paIRetour" onclick={retourDepart}>Revenir au départ</button>{/if}
    {#if P.points.length}<button type="button" class="btn ghost" id="paIEffacer" onclick={() => { P.points = []; P.trace = null; }}>Tout effacer</button>{/if}
  </div>
{:else}
  <label class="it-km"><span class="small muted">{`Distance : ${bKm} km`}</span><input type="range" id="paBKm" min={P.sport === 'bike' ? 10 : 2} max={P.sport === 'bike' ? 150 : 42} step="1" bind:value={bKm} /></label>
  <p class="small muted"><span>Départ : ta position, ou le centre de la carte si elle n’est pas disponible.</span></p>
  <div class="it-act"><button type="button" class="btn" id="paBGo" onclick={() => faireBoucle(false)} disabled={calcul}>Calculer la boucle</button>{#if P.trace?.source === 'boucle'}<button type="button" class="btn ghost" id="paBAutre" onclick={() => faireBoucle(true)} disabled={calcul}>Autre direction</button>{/if}</div>
{/if}
{#if calcul}<p class="small muted"><span class="pa-spin" aria-hidden="true"></span> <span>Calcul sur les chemins…</span></p>{/if}
{#if err}<p class="err" id="paIErr"><span>{err}</span></p>{/if}
{#if P.trace}<div class="it-res"><FicheTrace t={P.trace} /></div>{/if}
<p class="small muted"><span>Avec la carte de la zone téléchargée, le calcul se fait sur le téléphone, même sans réseau ; sinon en ligne, par BRouter.</span></p>

<style>
  .it-modes { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 8px; }
  .it-modes button { min-height: 44px; border-radius: 12px; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); font: 600 14px var(--f-body); }
  .it-modes button[aria-pressed='true'] { background: var(--ink); color: var(--paper); border-color: var(--ink); }
  .it-act { display: flex; flex-wrap: wrap; gap: 8px; } .it-act .btn { min-height: 44px; }
  .it-km { display: flex; flex-direction: column; gap: 4px; } .it-km input { width: 100%; min-height: 44px; }
  .it-res { margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--line); }
</style>
