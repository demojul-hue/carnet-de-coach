<script lang="ts">
  // Suivre un parcours (distance faite et restante, alerte à 50 m) et enregistrer sa sortie (distance, temps, D+, GPX).
  import { onMount } from 'svelte';
  import { nf0, nf1 } from '../../core/util';
  import { bilan } from '../../core/trace';
  import { fDuree } from '../../core/boucle';
  import { profil } from '../../core/relief';
  import { lireRelief } from '../cartes';
  import { P, arreterSuivi, demarrerEnreg, pauseEnreg, arreterEnreg, reprendreEnreg, activerBoussole, garder, nouvelId, type Trace } from './etat.svelte';
  import FicheTrace from './FicheTrace.svelte';
  import Profil from './Profil.svelte';

  let nom = $state(''); let fini: Trace | null = $state(null); let repris = $state(false); let maintenant = $state(Date.now());
  onMount(() => { reprendreEnreg().then((r) => (repris = r)); const t = setInterval(() => (maintenant = Date.now()), 1000); return () => clearInterval(t); });
  const b = $derived.by(() => { void maintenant; void P.enreg?.pts.length; return P.enreg ? bilan(P.enreg) : null; });
  const km = (m: number) => (m < 1000 ? `${nf0.format(m)} m` : `${nf1.format(m / 1000)} km`);
  const hms = (s: number) => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
  const allure = (s: number | null) => (s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}/km` : '—');
  async function terminer() {
    const e = await arreterEnreg(); if (!e || e.pts.length < 2) { fini = null; return; }
    const bb = bilan(e); const pts = e.pts.map((p) => [p.lon, p.lat] as [number, number]);
    // D+ : relief si disponible (plus fiable que l'altitude GPS), sinon altitude GPS
    const pr = await profil(lireRelief, pts.length > 2000 ? pts.filter((_, i) => i % Math.ceil(pts.length / 2000) === 0) : pts).catch(() => null);
    fini = { id: nouvelId(), nom: P.enregNom || `Sortie du ${new Date(e.debut).toLocaleDateString(document.documentElement.lang || 'fr', { day: 'numeric', month: 'long' })}`, pts, prof: pr ? { d: pr.d, h: pr.h } : null, km: bb.km, dplus: pr?.dplus ?? bb.dplus, dmoins: pr?.dmoins ?? bb.dmoins, sport: P.sport, source: 'enregistrement', date: e.debut, temps: bb.enMouvement };
    await garder(fini); P.affiche = fini;
  }
</script>

{#if P.suivi}
  {@const e = P.suivi.etat}
  <div class="sv-bloc" id="paSuivi">
    <div class="sv-tete"><b translate="no">{P.suivi.t.nom}</b><button type="button" class="btn ghost" id="paSuiviStop" onclick={arreterSuivi}>Arrêter le suivi</button></div>
    {#if e?.hors}<p class="sv-hors" role="alert" id="paHors"><span>{`Hors du parcours : ${nf0.format(e.ecart)} m`}</span> <span>Rejoins le tracé.</span></p>{:else if e?.arrive}<p class="sv-ok" role="status"><span>Arrivée !</span></p>{/if}
    <div class="sv-kv">
      <span><small>Fait</small><b id="paFait">{e ? km(e.fait) : '—'}</b></span>
      <span><small>Reste</small><b id="paReste">{e ? km(e.reste) : km(P.suivi.t.km * 1000)}</b></span>
      <span><small>Écart</small><b>{e ? `${nf0.format(e.ecart)} m` : '—'}</b></span>
    </div>
    {#if !e}<p class="small muted"><span>En attente de la position GPS…</span></p>{/if}
    {#if P.suivi.t.prof && P.suivi.t.prof.d.length > 1}<Profil d={P.suivi.t.prof.d} h={P.suivi.t.prof.h} ici={e?.fait ?? null} />{/if}
    <p class="small muted"><span>Le téléphone vibre et sonne si tu t’écartes de plus de 50 m.</span></p>
  </div>
{/if}

<div class="sv-bloc">
  {#if P.enreg && b}
    <div class="sv-tete"><b>{P.enreg.pause ? 'Enregistrement en pause' : 'Enregistrement en cours'}</b>{#if repris}<span class="small muted"><span>(repris)</span></span>{/if}</div>
    <div class="sv-kv">
      <span><small>Distance</small><b id="paEDist">{`${nf1.format(b.km)} km`}</b></span>
      <span><small>Temps</small><b>{hms((maintenant - P.enreg.debut) / 1000)}</b></span>
      <span><small>D+</small><b>{b.dplus != null ? `${nf0.format(b.dplus)} m` : '—'}</b></span>
      <span><small>Allure</small><b>{allure(b.allure)}</b></span>
    </div>
    <div class="sv-act">
      <button type="button" class="btn ghost" id="paEPause" onclick={() => pauseEnreg(!P.enreg!.pause)}>{P.enreg.pause ? 'Reprendre' : 'Pause'}</button>
      <button type="button" class="btn" id="paEStop" onclick={terminer}>Terminer et garder</button>
    </div>
  {:else}
    <b>Enregistrer ma sortie</b>
    <input class="sv-nom" bind:value={nom} placeholder="Nom (facultatif)" maxlength="60" aria-label="Nom de la sortie" />
    <div class="sv-act"><button type="button" class="btn" id="paEGo" onclick={() => { activerBoussole(); demarrerEnreg(nom.trim()); fini = null; }}>Démarrer l’enregistrement</button></div>
    {#if !P.suivi}<p class="small muted"><span>Pour suivre un parcours : ouvre-le dans « Mes parcours », « Explorer » ou « Itinéraire », puis touche « Suivre ».</span></p>{/if}
  {/if}
  <p class="small muted"><span>L’écran reste allumé pendant le suivi et l’enregistrement : une appli web ne reçoit plus la position écran verrouillé. Mets le téléphone en mode avion pour économiser la batterie (le GPS marche quand même).</span></p>
</div>
{#if fini}<div class="sv-bloc"><p class="ok-txt small" id="paEFini"><span>Sortie gardée dans « Mes parcours ».</span></p><FicheTrace t={fini} /></div>{/if}

<style>
  .sv-bloc { display: flex; flex-direction: column; gap: 8px; padding-bottom: 12px; margin-bottom: 12px; border-bottom: 1px solid var(--line); }
  .sv-tete { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; } .sv-tete .btn { min-height: 44px; }
  .sv-kv { display: grid; grid-template-columns: repeat(auto-fit, minmax(70px, 1fr)); gap: 6px; }
  .sv-kv span { display: flex; flex-direction: column; } .sv-kv small { color: var(--ink-2); font-size: 11.5px; } .sv-kv b { font-size: 20px; font-variant-numeric: tabular-nums; }
  .sv-hors { margin: 0; padding: 10px 12px; border-radius: 12px; background: var(--bad); color: #fff; font-weight: 700; }
  .sv-ok { margin: 0; padding: 10px 12px; border-radius: 12px; background: var(--grass); color: #fff; font-weight: 700; }
  .sv-act { display: flex; gap: 8px; flex-wrap: wrap; } .sv-act .btn { min-height: 48px; }
  .sv-nom { min-height: 44px; font: inherit; font-size: 16px; padding: 0 12px; border-radius: 12px; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); }
</style>
