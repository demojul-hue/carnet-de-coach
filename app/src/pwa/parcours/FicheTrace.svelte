<script lang="ts">
  // Fiche d'un parcours (tracé, boucle, importé, enregistré ou balisé) : chiffres, profil, et ce qu'on peut en faire.
  import { nf0, nf1 } from '../../core/util';
  import { cite } from '../../core/sources';
  import { dureeEstimee, fDuree } from '../../core/boucle';
  import { ecrireGpx } from '../../core/gpx';
  import Profil from './Profil.svelte';
  import { P, garder, oublier, demarrerSuivi, nouvelId, type Trace } from './etat.svelte';

  let { t, fermer, enBiblio = false, extra }: { t: Trace; fermer?: () => void; enBiblio?: boolean; extra?: import('svelte').Snippet } = $props();
  let nom = $state(''); let garde = $state(false); let edite = $state(false);
  $effect(() => { if (!edite) nom = t.nom; garde = P.biblio.some((b) => b.id === t.id); });
  const paceE = (() => { const A = (window as unknown as { __A?: { paces?: { E?: [number, number] } } }).__A; const e = A?.paces?.E; return e ? (e[0] + e[1]) / 2 : 360; })();
  const duree = $derived(t.temps ? fDuree(Math.round(t.temps / 60)) : fDuree(dureeEstimee(t.km, t.dplus, t.sport, paceE)));
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const depart = $derived(t.pts[0] ? (ios ? `https://maps.apple.com/?daddr=${t.pts[0][1].toFixed(5)},${t.pts[0][0].toFixed(5)}` : `https://www.google.com/maps/dir/?api=1&destination=${t.pts[0][1].toFixed(5)},${t.pts[0][0].toFixed(5)}`) : null);
  const SRC: Record<Trace['source'], string> = { itineraire: 'Itinéraire tracé', boucle: 'Boucle sur mesure', enregistrement: 'Sortie enregistrée', import: 'GPX importé', balise: 'Parcours balisé' };
  async function sauver() { const c = { ...t, nom: nom.trim() || t.nom, id: t.id || nouvelId() }; await garder(c); garde = true; edite = false; if (P.affiche?.id === t.id) P.affiche = c; }
  async function gpx() {
    const f = new File([ecrireGpx(t.nom, t.pts.map((p) => ({ lon: p[0], lat: p[1] })), t.points || [])], (t.nom.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'parcours') + '.gpx', { type: 'application/gpx+xml' });
    const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
    try { if (nav.canShare && nav.canShare({ files: [f] })) { await navigator.share({ files: [f], title: t.nom }); return; } } catch (e) { if ((e as Error).name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
</script>

<div class="ft" data-trace={t.id}>
  <div class="ft-tete">
    {#if edite}<input class="ft-nom" bind:value={nom} maxlength="60" aria-label="Nom du parcours" onkeydown={(e) => { if (e.key === 'Enter') sauver(); }} />
    {:else}<b class="ft-titre" translate="no">{t.nom}</b>{/if}
    {#if fermer}<button type="button" class="ft-x" aria-label="Fermer" onclick={fermer}>×</button>{/if}
  </div>
  <p class="small muted"><span>{SRC[t.source]}</span>{#if t.local} · <span>calculé sur le téléphone</span>{/if}</p>
  <div class="ft-kv">
    <span><small>Distance</small><b>{`${nf1.format(t.km)} km`}</b></span>
    <span><small>D+</small><b>{t.dplus != null ? `${nf0.format(t.dplus)} m` : '—'}</b></span>
    <span><small>D−</small><b>{t.dmoins != null ? `${nf0.format(t.dmoins)} m` : '—'}</b></span>
    <span><small>{t.temps ? 'Durée' : 'Durée estimée'}</small><b>{duree}</b></span>
  </div>
  {#if t.prof && t.prof.d.length > 1}<Profil d={t.prof.d} h={t.prof.h} ici={P.suivi?.t.id === t.id ? P.suivi.etat?.fait ?? null : null} />{:else if t.dplus == null}<p class="small muted"><span>Pas de relief pour ce parcours : télécharge la zone (rubrique « Cartes ») pour avoir le profil sans réseau.</span></p>{/if}
  {@render extra?.()}
  <div class="ft-act">
    <button type="button" class="btn" data-suivre onclick={() => { demarrerSuivi(t); P.rubrique = 'suivre'; }}>Suivre</button>
    {#if !edite}<button type="button" class="btn ghost" data-garder onclick={() => (edite = true)}>{garde ? 'Renommer' : 'Garder dans Mes parcours'}</button>{/if}
    <button type="button" class="btn ghost" data-gpx onclick={gpx}>GPX pour la montre</button>
    {#if depart}<a class="btn ghost" href={depart} target="_blank" rel="noopener">Aller au départ</a>{/if}
    {#if enBiblio && garde}<button type="button" class="btn ghost" data-oublier onclick={async () => { await oublier(t.id); if (P.affiche?.id === t.id) P.affiche = null; fermer?.(); }}>Supprimer</button>{/if}
  </div>
  {#if edite}<div class="ft-act"><button type="button" class="btn" data-confirmer onclick={sauver}>{garde ? 'Renommer' : 'Enregistrer sous ce nom'}</button><button type="button" class="btn ghost" onclick={() => { edite = false; nom = t.nom; }}>Annuler</button></div>{/if}
  {#if t.source !== 'enregistrement'}<p class="small muted"><span>Calculé sur les chemins d’OpenStreetMap : vérifie sur place qu’ils sont praticables (propriétés privées, chantiers, sentiers effacés).</span></p>{/if}
  {#if t.prof && t.source !== 'enregistrement'}<p class="small muted"><span>Dénivelé estimé sur un modèle de relief lissé : il peut différer de celui d’autres applis ou de la montre.</span> {@html cite('reliefDem')}</p>{/if}
</div>

<style>
  .ft { display: flex; flex-direction: column; gap: 8px; }
  .ft-tete { display: flex; align-items: center; gap: 8px; } .ft-titre { flex: 1; min-width: 0; font-size: 17px; overflow-wrap: anywhere; }
  .ft-nom { flex: 1; min-width: 0; min-height: 44px; font: inherit; font-size: 16px; padding: 0 10px; border-radius: 10px; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); }
  .ft-x { width: 44px; height: 44px; border: 0; background: none; color: var(--ink); font-size: 26px; flex: none; }
  .ft-kv { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
  .ft-kv span { display: flex; flex-direction: column; } .ft-kv small { color: var(--ink-2); font-size: 11.5px; } .ft-kv b { font-size: 15px; }
  .ft-act { display: flex; flex-wrap: wrap; gap: 8px; } .ft-act .btn { min-height: 44px; display: inline-flex; align-items: center; text-decoration: none; }
</style>
