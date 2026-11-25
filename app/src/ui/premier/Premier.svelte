<script lang="ts">
  // Premier lancement (maquettes « Accueil 1 à 6 », style Piste) : le coach fait connaissance en six questions, montre
  // le plan qui se construit (les vrais chiffres), puis propose le plan. Calculs : core/premier.ts.
  import { onMount } from 'svelte';
  import { DISTANCES, TEMPS_DEFAUT, niveauDeclare, semaines, phraseSemaines, estimation, type Dist, type Fin } from '../../core/premier';
  import { fT, fP, nf1, store } from '../../core/util';
  import { distanceLibre, libelleDistance } from '../../core/distances';

  let { fin, today = Date.now() }: { fin: (r: Fin) => void; today?: number } = $props();

  const p0 = (store.get('coach-profile') || {}) as Record<string, string>;
  let etape = $state(0);
  let prenom = $state(p0.pName || ''), age = $state(+(p0.pAge || 0) || 35), sexe: 'M' | 'F' = $state(p0.pSex === 'F' ? 'F' : 'M');
  let sorties = $state(3), km = $state(25);
  let debutant = $state(false), dN: Dist = $state(10000), t = $state(TEMPS_DEFAUT[10000]);
  let dO: number | null = $state(21097.5);
  let autre = $state(false), kmLibre = $state('15'); // objectif sur une distance libre (15 km, 20 km…)
  const dLibre = $derived(distanceLibre(kmLibre));
  const dateMin = new Date(today + 21 * 86400000).toISOString().slice(0, 10);
  let date = $state(new Date(today + 16 * 7 * 86400000).toISOString().slice(0, 10));
  let montre: Fin['montre'] = $state('coros');
  let fait = $state(0); // étapes cochées pendant la construction

  const vdot = $derived(debutant ? null : niveauDeclare(dN, t));
  const nSem = $derived(semaines(date, today));
  const est = $derived(vdot && dO ? estimation(vdot, dO) : null);
  const NOM0: Record<number, string> = { 5000: '5 km', 10000: '10 km', 21097.5: 'Semi', 42195: 'Marathon' };
  const nom = (d: number) => NOM0[d] ?? libelleDistance(d);
  const med = (d: number) => MED0[d] ?? (d < 7500 ? 'bronze' : d < 15000 ? 'argent' : 'or');
  const kmTxt = (d: number) => KM0[d] ?? String(Math.round(d / 100) / 10).replace('.', ',');
  const MED0: Record<number, string> = { 5000: 'bronze', 10000: 'argent', 21097.5: 'or', 42195: 'or' };
  const KM0: Record<number, string> = { 5000: '5', 10000: '10', 21097.5: '21,1', 42195: '42,2' };
  const choisirN = (d: Dist) => { dN = d; t = TEMPS_DEFAUT[d]; };
  const pas = (s: number) => { t = Math.max(60, t + s); };
  const suite = () => { etape += 1; if (etape === 5) construire(); };
  const retour = () => { if (etape > 0 && etape < 5) etape -= 1; };
  function construire() {
    fait = 0;
    const tic = () => { fait += 1; if (fait < 5) setTimeout(tic, 520); else setTimeout(() => (etape = 6), 650); };
    setTimeout(tic, 450);
  }
  const terminer = () => fin({ prenom: prenom.trim(), age, sexe, sorties, km, niveau: vdot ? { d: dN, t } : null, objectif: dO ? { d: dO, date } : null, montre: debutant ? 'aucune' : montre });
  const okProfil = $derived(prenom.trim().length > 0 && age >= 14 && age <= 90);
  let boite: HTMLElement;
  onMount(() => { document.documentElement.style.overflow = 'hidden'; boite?.querySelector<HTMLElement>('input,button')?.focus(); return () => { document.documentElement.style.overflow = ''; }; });
</script>

{#snippet medaille(d: number, grand = false)}
  <svg class="pl-med" class:pl-grand={grand} data-m={med(d)} width={grand ? 220 : 76} height={grand ? 128 : 44} viewBox="0 0 76 44" aria-hidden="true">
    <rect x="2" y="2" width="72" height="40" rx="20" class="pl-med-f"></rect>
    {#if d === 42195}<rect x="8" y="8" width="60" height="28" rx="14" fill="none" class="pl-med-i"></rect>{/if}
    <text x="38" y="28" text-anchor="middle">{kmTxt(d)}</text>
  </svg>
{/snippet}

<div class="pl" role="dialog" aria-modal="true" aria-label="Bienvenue dans Tempo" bind:this={boite}>
  <div class="pl-haut">
    {#if etape > 0 && etape < 5}<button type="button" class="pl-ret" aria-label="Retour" onclick={retour}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"></path></svg></button>{:else}<span class="pl-ret-v"></span>{/if}
    <div class="pl-prog" aria-label="Étape {Math.min(etape + 1, 6)} sur 6">{#each [0, 1, 2, 3, 4, 5] as i (i)}<span class:on={i <= etape}></span>{/each}</div>
  </div>

  {#if etape === 0}
    <div class="pl-c">
      <span class="pl-titre"><span>Salut,</span><br><span>je suis ton coach.</span></span>
      <p class="pl-sous">Six questions, deux minutes. Ensuite, ton plan est prêt.</p>
      <label class="pl-lbl" for="plPrenom">Ton prénom</label>
      <input id="plPrenom" class="pl-in" bind:value={prenom} autocomplete="given-name" maxlength="40">
      <div class="pl-2">
        <div><span class="pl-lbl">Âge</span>
          <div class="pl-pas"><button type="button" aria-label="Moins" onclick={() => (age = Math.max(14, age - 1))}>−</button><b class="pl-mono" id="plAge">{age}</b><button type="button" aria-label="Plus" onclick={() => (age = Math.min(90, age + 1))}>+</button></div></div>
        <div><span class="pl-lbl">Sexe</span>
          <div class="pl-seg" role="group" aria-label="Sexe"><button type="button" aria-pressed={sexe === 'F'} onclick={() => (sexe = 'F')}>Femme</button><button type="button" aria-pressed={sexe === 'M'} onclick={() => (sexe = 'M')}>Homme</button></div></div>
      </div>
      <p class="pl-note"><span>Sert à estimer tes zones cardiaques. Reste sur ton téléphone.</span></p>
    </div>
    <button type="button" class="pl-go" id="plSuite" disabled={!okProfil} onclick={suite}>Continuer</button>
  {:else if etape === 1}
    <div class="pl-c">
      <span class="pl-titre"><span>Tu cours</span><br><span>combien ?</span></span>
      <div class="pl-carte"><div class="pl-ligne"><span class="pl-lbl">Sorties par semaine</span><b class="pl-gros pl-mono">{sorties}</b></div>
        <input type="range" class="pl-range" min="0" max="7" step="1" bind:value={sorties} aria-label="Sorties par semaine" style="--p:{(sorties / 7) * 100}%"></div>
      <div class="pl-carte"><div class="pl-ligne"><span class="pl-lbl">Kilomètres par semaine</span><b class="pl-gros pl-mono">{km}<small> km</small></b></div>
        <input type="range" class="pl-range" min="0" max="120" step="5" bind:value={km} aria-label="Kilomètres par semaine" style="--p:{(km / 120) * 100}%"></div>
      <p class="pl-note"><span>Ta montre corrigera ces chiffres dès la première synchro.</span></p>
    </div>
    <button type="button" class="pl-go" id="plSuite" onclick={suite}>Continuer</button>
  {:else if etape === 2}
    <div class="pl-c">
      <span class="pl-titre"><span>Une course</span><br><span>aujourd’hui ?</span></span>
      <p class="pl-sous">Ton temps, à peu près. On affine chaque semaine.</p>
      <div class="pl-4" role="group" aria-label="Distance">{#each DISTANCES as d (d)}<button type="button" class="pl-mono" aria-pressed={dN === d} onclick={() => choisirN(d)}>{nom(d)}</button>{/each}</div>
      <div class="pl-carte pl-temps">
        <div class="pl-chrono">
          <button type="button" aria-label="Moins une minute" onclick={() => pas(-60)}>−</button>
          <b class="pl-mono" id="plTemps">{fT(t)}</b>
          <button type="button" aria-label="Plus une minute" onclick={() => pas(60)}>+</button>
        </div>
        <div class="pl-fin"><button type="button" onclick={() => pas(-10)}>−10 s</button><button type="button" onclick={() => pas(10)}>+10 s</button></div>
        <span class="pl-lbl">{#if vdot}<span>Ton niveau</span> <b class="pl-mono pl-vdot" translate="no">VDOT {nf1.format(vdot)}</b>{:else}<span>Temps peu plausible pour cette distance</span>{/if}</span>
      </div>
    </div>
    <div class="pl-bas">
      <button type="button" class="pl-go" id="plSuite" disabled={!vdot} onclick={() => { debutant = false; suite(); }}>Continuer</button>
      <button type="button" class="pl-lien" id="plDebute" onclick={() => { debutant = true; suite(); }}>Je ne sais pas, je débute</button>
    </div>
  {:else if etape === 3}
    <div class="pl-c">
      <span class="pl-titre"><span>Ton</span><br><span>objectif ?</span></span>
      <div class="pl-medailles">{#each DISTANCES as d (d)}<button type="button" aria-pressed={!autre && dO === d} data-d={d} onclick={() => { autre = false; dO = d; }}>{@render medaille(d)}<span>{nom(d)}</span></button>{/each}</div>
      <div class="pl-libre" class:on={autre}>
        <button type="button" class="pl-autre" id="plAutre" aria-pressed={autre} onclick={() => { autre = true; dO = dLibre; }}>Autre distance</button>
        {#if autre}<label class="pl-km"><input id="plKm" class="pl-in pl-mono" inputmode="decimal" bind:value={kmLibre} oninput={() => (dO = distanceLibre(kmLibre))} aria-label="Distance en km"><span>km</span></label>{/if}
      </div>
      <button type="button" class="pl-autre" aria-pressed={!autre && dO === null} onclick={() => { autre = false; dO = null; }}>Juste progresser, sans course</button>
      {#if dO}
        <label class="pl-lbl" for="plDate">Le jour J</label>
        <input id="plDate" class="pl-in" type="date" min={dateMin} bind:value={date}>
        <p class="pl-sous"><b class="pl-mono pl-vert">{nSem}</b> <span>semaines pour te préparer.</span> <span>{phraseSemaines(nSem, dO)}</span></p>
      {/if}
    </div>
    <button type="button" class="pl-go" id="plSuite" disabled={(autre && !dLibre) || (!!dO && nSem < 3)} onclick={suite}>Continuer</button>
  {:else if etape === 4}
    <div class="pl-c">
      <span class="pl-titre"><span>Ta</span><br><span>montre ?</span></span>
      <p class="pl-sous">Tes sorties arrivent toutes seules et le plan s’ajuste chaque jour.</p>
      <div class="pl-montres" role="radiogroup" aria-label="Ta montre">
        {#if !debutant}
          <button type="button" role="radio" aria-checked={montre === 'coros'} onclick={() => (montre = 'coros')}><b translate="no">COROS</b><span>Connexion en un appui</span></button>
          <button type="button" role="radio" aria-checked={montre === 'garmin'} onclick={() => (montre = 'garmin')}><b translate="no">Garmin</b><span>Avec ta clé Garmin personnelle</span></button>
        {/if}
        <button type="button" role="radio" aria-checked={debutant || montre === 'aucune'} onclick={() => (montre = 'aucune')}><b>Pas de montre</b><span>Tu notes tes sorties à la main</span></button>
      </div>
    </div>
    <button type="button" class="pl-go" id="plSuite" onclick={suite}>Construire mon plan</button>
  {:else if etape === 5}
    <div class="pl-c pl-constr">
      <div class="pl-barre"><span style="width:{fait * 20}%"></span></div>
      <span class="pl-titre"><span>Je construis</span><br><span>ton plan</span></span>
      <ol class="pl-etapes">
        <li data-ok={fait > 0}><span class="pl-pt"></span><span>Ton niveau</span><b class="pl-mono">{vdot ? `VDOT ${nf1.format(vdot)}` : '—'}</b></li>
        <li data-ok={fait > 1}><span class="pl-pt"></span><span>Ta charge actuelle</span><b class="pl-mono">{km} km</b></li>
        <li data-ok={fait > 2}><span class="pl-pt"></span><span>Montée en charge progressive</span></li>
        <li data-ok={fait > 3}><span class="pl-pt"></span><span>Semaines d’allègement</span></li>
        <li data-ok={fait > 4}><span class="pl-pt"></span><span>Tes allures d’entraînement</span><b class="pl-mono">{est ? `${fP(est.seuil)}/km` : ''}</b></li>
      </ol>
      <span class="pl-lbl pl-centre">Méthode Daniels · charge et fraîcheur</span>
    </div>
  {:else}
    <div class="pl-c pl-fin-c">
      <span class="pl-lbl pl-or">Ton plan est prêt</span>
      {#if dO}
        {@render medaille(dO, true)}
        <span class="pl-titre pl-centre"><span>{nom(dO)}</span> · <span translate="no">{new Date(date + 'T12:00:00').toLocaleDateString(document.documentElement.lang || 'fr', { day: 'numeric', month: 'long' })}</span></span>
        {#if est}<b class="pl-mono pl-cible" id="plCible">{fT(est.temps)}</b><span class="pl-sous pl-centre">Ton temps estimé aujourd’hui ; il baissera avec le plan.</span>{/if}
      {:else}
        <span class="pl-titre pl-centre"><span>Progresser</span></span>
      {/if}
      <div class="pl-3">
        <div><b class="pl-mono">{dO ? nSem : '—'}</b><span>semaines</span></div>
        <div><b class="pl-mono">{Math.max(2, Math.min(6, sorties || 3))}</b><span>séances / sem.</span></div>
        <div><b class="pl-mono">{km}</b><span>km / sem. au départ</span></div>
      </div>
    </div>
    <div class="pl-bas">
      <button type="button" class="pl-go pl-orange" id="plFin" onclick={terminer}>{debutant || montre === 'aucune' ? 'C’est parti' : 'Connecter ma montre'}</button>
      <button type="button" class="pl-lien" onclick={() => (etape = 3)}>Ajuster l’objectif</button>
    </div>
  {/if}
</div>

<style>
  .pl { position: fixed; inset: 0; z-index: 90; overflow-y: auto; display: flex; flex-direction: column; gap: 24px; box-sizing: border-box;
    padding: calc(20px + env(safe-area-inset-top, 0px)) max(20px, env(safe-area-inset-right, 0px)) calc(24px + env(safe-area-inset-bottom, 0px)) max(20px, env(safe-area-inset-left, 0px));
    background: radial-gradient(90% 45% at 50% 0%, #1E120A 0%, var(--paper) 60%), var(--paper); color: var(--ink); font-family: var(--f-body); }
  .pl > * { width: 100%; max-width: 460px; margin: 0 auto; }
  .pl-haut { display: flex; align-items: center; gap: 14px; }
  .pl-ret, .pl-ret-v { flex: none; width: 44px; height: 44px; border-radius: 50%; }
  .pl-ret { border: 0; background: var(--panel-2); color: var(--ink); display: grid; place-items: center; cursor: pointer; }
  .pl-prog { flex: 1; display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 4px; }
  .pl-prog span { height: 4px; border-radius: 2px; background: var(--line-2); transition: background 0.3s; }
  .pl-prog span.on { background: var(--action); }
  .pl-c { flex: 1; display: flex; flex-direction: column; gap: 14px; }
  .pl-titre { font-family: var(--f-cond); text-transform: uppercase; font-weight: 700; font-size: clamp(38px, 11vw, 48px); line-height: 0.93; }
  .pl-sous { margin: 0; font-size: 16px; line-height: 1.45; color: var(--ink-2); }
  .pl-note { margin: 0; font-size: 13px; color: var(--muted, var(--ink-2)); }
  .pl-lbl { font-family: var(--f-data); font-size: 11px; font-weight: 500; letter-spacing: 0.14em; text-transform: uppercase; color: var(--muted, var(--ink-2)); }
  .pl-mono { font-family: var(--f-data); font-variant-numeric: tabular-nums; }
  .pl-in { height: 60px; border-radius: 18px; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); padding: 0 18px; font: 500 19px var(--f-body); color-scheme: dark; }
  .pl-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .pl-2 > div { display: flex; flex-direction: column; gap: 8px; }
  .pl-pas { height: 60px; border-radius: 18px; background: var(--panel); border: 1px solid var(--line-2); display: flex; align-items: center; justify-content: space-between; padding: 0 6px; }
  .pl-pas b { font-size: 24px; }
  .pl-pas button, .pl-chrono button { width: 44px; height: 44px; border: 0; border-radius: 50%; background: var(--panel-2); color: var(--ink); font: 600 20px var(--f-body); cursor: pointer; }
  .pl-seg { height: 60px; border-radius: 18px; background: var(--panel); border: 1px solid var(--line-2); display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; padding: 6px; }
  .pl-seg button { border: 0; border-radius: 13px; background: transparent; color: var(--ink-2); font: 500 15px var(--f-body); cursor: pointer; }
  .pl-seg button[aria-pressed='true'] { background: var(--ink); color: var(--paper); font-weight: 600; }
  .pl-carte { border-radius: 24px; background: var(--panel); border: 1px solid var(--line); padding: 18px; display: flex; flex-direction: column; gap: 14px; }
  .pl-ligne { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; }
  .pl-gros { font-size: 44px; font-weight: 700; line-height: 1; }
  .pl-gros small { font-size: 17px; color: var(--muted, var(--ink-2)); }
  .pl-range { width: 100%; height: 44px; margin: 0; background: transparent; -webkit-appearance: none; appearance: none; cursor: pointer; }
  .pl-range::-webkit-slider-runnable-track { height: 6px; border-radius: 3px; background: linear-gradient(90deg, var(--action) var(--p), var(--line-2) var(--p)); }
  .pl-range::-moz-range-track { height: 6px; border-radius: 3px; background: linear-gradient(90deg, var(--action) var(--p), var(--line-2) var(--p)); }
  .pl-range::-webkit-slider-thumb { -webkit-appearance: none; width: 28px; height: 28px; margin-top: -11px; border-radius: 50%; background: var(--ink); box-shadow: 0 0 0 6px color-mix(in srgb, var(--action) 25%, transparent); }
  .pl-range::-moz-range-thumb { width: 28px; height: 28px; border: 0; border-radius: 50%; background: var(--ink); }
  .pl-4 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
  .pl-4 button { min-height: 52px; border-radius: 16px; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink-2); font-size: 14px; font-weight: 700; cursor: pointer; }
  .pl-4 button[aria-pressed='true'] { border-color: var(--action); background: color-mix(in srgb, var(--action) 14%, var(--panel)); color: var(--action-deep); }
  .pl-temps { align-items: center; }
  .pl-chrono { display: flex; align-items: center; gap: 12px; }
  .pl-chrono b { font-size: clamp(44px, 14vw, 60px); font-weight: 700; letter-spacing: -0.03em; min-width: 4ch; text-align: center; }
  .pl-fin { display: flex; gap: 8px; }
  .pl-fin button { min-height: 44px; padding: 0 16px; border-radius: 999px; border: 1px solid var(--line-2); background: transparent; color: var(--ink-2); font: 600 14px var(--f-data); cursor: pointer; }
  .pl-vdot { padding: 4px 10px; border-radius: 999px; background: var(--panel-2); color: var(--ink); letter-spacing: 0; font-size: 13px; }
  .pl-medailles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .pl-medailles button { min-height: 108px; border-radius: 22px; border: 1px solid var(--line); background: var(--panel); color: var(--ink); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; font: 600 14px var(--f-body); cursor: pointer; }
  .pl-medailles button[aria-pressed='true'] { border-color: #D4A644; box-shadow: 0 16px 40px -20px rgba(212, 166, 68, 0.8); color: #F0CF73; }
  .pl-med .pl-med-f { fill: #120E0A; stroke-width: 3.5; }
  .pl-med[data-m='bronze'] .pl-med-f { stroke: #C07A45; } .pl-med[data-m='argent'] .pl-med-f { stroke: #AEB4BE; } .pl-med[data-m='or'] .pl-med-f { stroke: #D4A644; }
  .pl-grand .pl-med-f { stroke-width: 2; filter: drop-shadow(0 0 10px rgba(212, 166, 68, 0.45)); }
  .pl-med .pl-med-i { stroke: #D4A644; stroke-opacity: 0.45; stroke-width: 1.5; }
  .pl-med text { fill: var(--ink); font: 700 16px var(--f-data); }
  .pl-med[data-m='or'] text { fill: #FFE7A3; }
  .pl-autre { min-height: 48px; border-radius: 16px; border: 1px dashed var(--line-2); background: transparent; color: var(--ink-2); font: 500 15px var(--f-body); cursor: pointer; }
  .pl-autre[aria-pressed='true'] { border-style: solid; border-color: var(--ink-2); color: var(--ink); }
  .pl-libre { display: flex; gap: 8px; align-items: stretch; }
  .pl-libre .pl-autre { flex: 1; }
  .pl-km { display: flex; align-items: center; gap: 6px; color: var(--ink-2); }
  .pl-km input { width: 92px; height: 48px; font-size: 18px; text-align: center; padding: 0 8px; }
  .pl-vert { color: var(--grass); font-size: 18px; }
  .pl-montres { display: flex; flex-direction: column; gap: 10px; }
  .pl-montres button { min-height: 72px; border-radius: 20px; border: 1px solid var(--line); background: var(--panel); color: var(--ink); display: flex; flex-direction: column; align-items: flex-start; justify-content: center; gap: 3px; padding: 0 18px; text-align: left; cursor: pointer; font-family: var(--f-body); }
  .pl-montres button b { font-size: 17px; }
  .pl-montres button span { font-size: 13px; color: var(--muted, var(--ink-2)); }
  .pl-montres button[aria-checked='true'] { border-color: var(--action); background: color-mix(in srgb, var(--action) 10%, var(--panel)); }
  .pl-constr { gap: 28px; justify-content: center; }
  .pl-barre { height: 4px; border-radius: 2px; background: var(--panel-2); overflow: hidden; }
  .pl-barre span { display: block; height: 100%; background: var(--action); box-shadow: 0 0 16px var(--action); transition: width 0.45s ease; }
  .pl-etapes { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 20px; }
  .pl-etapes li { display: flex; align-items: center; gap: 14px; font-size: 17px; color: #55585F; transition: color 0.3s; }
  .pl-etapes li > span:nth-child(2) { flex: 1; }
  .pl-etapes li b { font-size: 14px; color: var(--ink-2); }
  .pl-pt { flex: none; width: 28px; height: 28px; border-radius: 50%; border: 2px solid var(--line-2); box-sizing: border-box; transition: all 0.3s; }
  .pl-etapes li[data-ok='true'] { color: var(--ink-2); }
  .pl-etapes li[data-ok='true'] .pl-pt { border-color: var(--action); background: var(--action); box-shadow: inset 0 0 0 6px var(--action), 0 0 10px color-mix(in srgb, var(--action) 60%, transparent); }
  .pl-centre { text-align: center; align-self: center; }
  .pl-fin-c { align-items: center; justify-content: center; gap: 12px; }
  .pl-or { color: #F0CF73; }
  .pl-cible { font-size: clamp(48px, 15vw, 60px); font-weight: 700; letter-spacing: -0.03em; line-height: 1; }
  .pl-3 { width: 100%; margin-top: 10px; border-radius: 22px; background: var(--panel); border: 1px solid var(--line); display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); padding: 14px 4px; }
  .pl-3 div { display: flex; flex-direction: column; align-items: center; gap: 4px; text-align: center; }
  .pl-3 div + div { border-left: 1px solid var(--line); }
  .pl-3 b { font-size: 24px; font-weight: 700; }
  .pl-3 span { font-size: 12px; color: var(--muted, var(--ink-2)); }
  .pl-bas { display: flex; flex-direction: column; gap: 6px; }
  .pl-go { min-height: 60px; border: 0; border-radius: 999px; background: var(--ink); color: var(--paper); font: 700 21px var(--f-cond); text-transform: uppercase; letter-spacing: 0.08em; cursor: pointer; }
  .pl-go:disabled { opacity: 0.35; cursor: default; }
  .pl-go.pl-orange { background: var(--action); color: var(--action-ink); box-shadow: 0 12px 34px -10px color-mix(in srgb, var(--action) 80%, transparent); }
  .pl-go:focus-visible, .pl button:focus-visible, .pl-in:focus-visible { outline: 3px solid var(--tartan); outline-offset: 3px; }
  .pl-lien { min-height: 44px; border: 0; background: none; color: var(--ink-2); font: 500 15px var(--f-body); cursor: pointer; }
  @media (prefers-reduced-motion: reduce) { .pl-barre span, .pl-pt, .pl-etapes li, .pl-prog span { transition: none; } }
</style>
