<script lang="ts">
  // Séance guidée à la voix, en plein écran : la voix annonce l'exercice, la série, la charge et la consigne, compte les
  // répétitions si on veut, lance le repos (alertes à 30 s, 10 s, 3-2-1), ajuste la charge selon le ressenti, annonce les
  // records, fait le bilan. Saisie d'une série en un appui. L'état est gardé à chaque pas : une séance interrompue reprend.
  import { onMount, untrack } from 'svelte';
  import { EXO, type Exo } from '../../core/exosMuscu.ts';
  import { cible, ajuste, echauffement, disques, estRecord, tonnage, nbSeries, type Prescrit, type Programme, type SerieFaite, type SeanceFaite, type ExoFait } from '../../core/muscu.ts';
  import { intro, exercice, serie, reposTxt, apres, record, ALERTES, fin, kg } from '../../core/muscuVoix.ts';
  import { dire, coupe, deverrouiller, bip, vibre, eveil, setMode, voixDispo, type Mode } from './voix';
  import { type Ex, type EtatSeance, lireLog, ajouterLog, ecrireEnCours, lireChoix, ecrireChoix, lireReglages, ecrireReglages } from './etat';


  let { prog, idx, reprise = null, ferme }: { prog: Programme; idx: number; reprise?: EtatSeance | null; ferme: (fait: boolean) => void } = $props();
  const seance = $derived(prog.seances[idx]);
  const log = lireLog();
  const regl = $state(lireReglages()); setMode(regl.voix);

  const defaut = (e: Exo) => e.pdc ? 0 : e.barre ? 20 : e.eq.includes('M') ? 20 : e.eq.includes('P') ? 15 : e.eq.includes('H') ? 8 : 10;
  function presc(i: number, id = S.ex[i]?.id): Prescrit {
    const p = seance.exos[i]; const e = EXO[id] ?? p.exo; if (e.id === p.exo.id) return p;
    const reps: [number, number] = e.pdc && !p.exo.pdc ? (e.id === 'tractions' ? [4, 10] : [8, 20]) : p.reps;
    return { ...p, exo: e, reps };
  }
  function prepare(p: Prescrit): Ex {
    const c = cible(p, log, prog.decharge); const cal = c.w == null; const w = c.w ?? defaut(p.exo);
    return { id: p.exo.id, cle: p.cle, w, cal, reps: c.reps, ech: p.main && !cal ? echauffement(w, p.exo) : [], faites: [] };
  }
  const S: EtatSeance = $state(untrack(() => reprise) ?? untrack(() => ({ idx, sem: prog.semaine, t0: Date.now(), i: 0, k: 0, phase: 'intro', finRepos: 0, dureeRepos: 0, ex: seance.exos.map(prepare), recs: [], maj: Date.now() })));
  const sauve = () => { S.maj = Date.now(); ecrireEnCours({ ...$state.snapshot(S) }); };

  const ex = $derived(S.ex[S.i]);
  const p = $derived(presc(S.i));
  const nEch = $derived(ex ? ex.ech.length : 0);
  const estEch = $derived(S.k < nEch);
  const kTravail = $derived(S.k - nEch);
  const cibleW = $derived(estEch ? ex.ech[S.k].w : ex.w);
  const cibleReps = $derived(estEch ? ex.ech[S.k].reps : ex.reps);
  const plaques = $derived(p.exo.barre && cibleW >= 20 ? disques(cibleW) : null);

  let repsSaisie = $state(0), wSaisie = $state(0);
  let reste = $state(0), compte = $state(0), compteOn = $state(false), quitter = $state(false), remplacer = $state(false);
  let timer: ReturnType<typeof setInterval> | null = null, compteur: ReturnType<typeof setInterval> | null = null;
  const dits = new Set<number>();

  /* ---------------- annonces */
  const partsSerie = () => serie(estEch ? S.k : kTravail, estEch ? nEch : p.series, cibleReps, ex.cal && !ex.faites.some((f) => !f.ech) ? null : cibleW, p.exo, estEch);
  async function annonceExercice() { await dire(exercice(S.i, S.ex.length, { ...p, series: p.series }, regl.voix === 'essentiel' ? 'essentiel' : 'complet'), { essentiel: true }); await dire(partsSerie(), { essentiel: true }); }

  async function demarrer() {
    deverrouiller(); eveil(true); S.phase = 'serie'; sauve();
    await dire(intro(seance.nom, S.ex.length, seance.minutes, prog.semaine, prog.rir, prog.decharge));
    if (S.phase === 'serie' && S.i === 0 && S.k === 0) await annonceExercice();
  }

  /* ---------------- série */
  function serieFinie() {
    arreteCompte(); coupe(); repsSaisie = compte > 0 ? compte : cibleReps; compte = 0; wSaisie = cibleW;
    S.phase = 'saisie'; sauve();
  }
  function compter() {
    deverrouiller(); arreteCompte(); compteOn = true; compte = 0; let n = -3;
    void dire(['3, 2, 1, go'], { essentiel: true, coupe: true });
    compteur = setInterval(() => { n++; if (n <= 0) return; compte = n; void dire([String(n)], { essentiel: true, coupe: true }); bip(660, 0.05); if (n >= cibleReps) { arreteCompte(); setTimeout(serieFinie, 1200); } }, 3000); // tempo 2-0-1 : environ 3 s par répétition
  }
  function arreteCompte() { if (compteur) clearInterval(compteur); compteur = null; compteOn = false; }

  function valider(rir: number) {
    const f: SerieFaite = { w: Math.max(0, wSaisie), reps: Math.max(0, repsSaisie), rir, ...(estEch ? { ech: true } : {}) };
    const dejaTravail = ex.faites.filter((x) => !x.ech).length;
    // record : comparé à tout l'historique et aux séries déjà faites aujourd'hui
    const avant: SeanceFaite[] = [...log, { t: S.t0, type: seance.type, idx: S.idx, sem: S.sem, duree: 0, exos: [...(S.extra ?? []), ...S.ex.map((x) => ({ id: x.id, cle: x.cle, series: x.faites }))] }];
    const rec = estEch ? null : estRecord(avant, ex.id, f);
    ex.faites.push(f);
    const parts: string[] = [];
    if (!estEch) {
      const a = ajuste(p, ex.w, f, ex.reps, ex.cal && dejaTravail === 0);
      if (a.w !== ex.w || a.note === 'calcul') { ex.w = a.w; } parts.push(...apres(a.note, ex.w, p.exo, ex.faites.length));
      if (ex.cal && dejaTravail === 0) ex.cal = false;
      if (rec) { S.recs = [...S.recs.filter((r) => r.id !== ex.id), { id: ex.id, e1: rec }]; parts.push(...record(rec)); vibre([80, 60, 80]); }
    }
    suivant(parts);
  }
  function suivant(parts: string[] = []) {
    const total = nEch + p.series, etaitEch = estEch, sec = p.repos;
    if (S.k + 1 < total) { S.k++; return repos(S.k < nEch ? 45 : etaitEch ? 75 : sec, parts); }
    // exercice fini
    let j = S.i + 1; while (j < S.ex.length && S.ex[j].saute) j++;
    if (j >= S.ex.length) return terminer(parts);
    S.i = j; S.k = 0; repos(sec, parts);
  }
  function repos(sec: number, parts: string[]) {
    S.dureeRepos = sec; S.finRepos = Date.now() + sec * 1000; reste = sec; S.phase = 'repos'; dits.clear(); sauve();
    void dire([...parts, reposTxt(sec)], { essentiel: true, coupe: true });
  }
  function tic() {
    if (S.phase !== 'repos') return;
    const r = Math.max(0, Math.ceil((S.finRepos - Date.now()) / 1000)); reste = r;
    if (r === 30 && S.dureeRepos >= 50 && !dits.has(30)) { dits.add(30); void dire([ALERTES[30]]); }
    if (r === 10 && !dits.has(10)) { dits.add(10); void dire([ALERTES[10]], { essentiel: true }); vibre(120); }
    if (r <= 3 && r > 0 && !dits.has(r)) { dits.add(r); bip(520, 0.12); }
    if (r === 0) finRepos();
  }
  function finRepos() {
    S.phase = 'serie'; sauve(); bip(990, 0.3); vibre([200]);
    if (S.k === 0) void annonceExercice(); else void dire(['C’est reparti', ...partsSerie()], { essentiel: true, coupe: true });
  }
  const ajouteRepos = (s: number) => { S.finRepos = Math.max(Date.now(), S.finRepos + s * 1000); if (s > 0) dits.clear(); sauve(); tic(); };

  /* ---------------- exercices : passer, remplacer */
  function passerExo() {
    remplacer = false; arreteCompte(); ex.saute = !ex.faites.some((f) => !f.ech); S.k = nEch + p.series - 1; suivant(['Exercice passé']);
  }
  function remplacerPar(id: string) {
    const ch = lireChoix(); ch[ex.cle] = id; ecrireChoix(ch);
    if (ex.faites.length) S.extra = [...(S.extra ?? []), { id: ex.id, cle: ex.cle, series: ex.faites }]; // séries déjà faites : gardées
    S.ex[S.i] = prepare(presc(S.i, id)); S.k = 0; remplacer = false; S.phase = 'serie'; sauve(); void annonceExercice();
  }
  const alternatives = $derived(p ? seance.exos[S.i].alt.filter((id) => id !== ex.id && !S.ex.some((x) => x.id === id)).map((id) => EXO[id]) : []);

  /* ---------------- fin */
  function terminer(parts: string[] = []) {
    arreteCompte(); const duree = Math.round((Date.now() - S.t0) / 60000);
    const exos: ExoFait[] = [...(S.extra ?? []), ...S.ex.filter((x) => x.faites.length).map((x) => ({ id: x.id, cle: x.cle, series: x.faites }))];
    if (exos.length) ajouterLog({ t: S.t0, type: seance.type, idx: S.idx, sem: S.sem, duree, exos });
    const sf: SeanceFaite = { t: S.t0, type: seance.type, idx: S.idx, sem: S.sem, duree, exos };
    resume = { series: nbSeries(sf), tonnes: tonnage(sf) / 1000, duree, recs: S.recs.length };
    S.phase = 'fin'; ecrireEnCours(null); eveil(false);
    void dire([...parts, ...fin(resume.series, resume.tonnes, resume.recs, duree)], { essentiel: true, coupe: true });
  }
  let resume = $state({ series: 0, tonnes: 0, duree: 0, recs: 0 });
  function fermer() { coupe(); arreteCompte(); eveil(false); ferme(S.phase === 'fin'); }
  function abandonner() { ecrireEnCours(null); fermer(); }

  /* ---------------- réglages de la voix */
  const MODES: [Mode, string][] = [['complet', 'Voix complète'], ['essentiel', 'Voix essentielle'], ['bips', 'Bips seulement']];
  function modeSuivant() { const i = MODES.findIndex(([m]) => m === regl.voix); regl.voix = MODES[(i + 1) % MODES.length][0]; setMode(regl.voix); ecrireReglages({ ...regl }); }

  onMount(() => {
    timer = setInterval(tic, 250);
    const vis = () => { if (!document.hidden && S.phase !== 'intro' && S.phase !== 'fin') eveil(true); };
    document.addEventListener('visibilitychange', vis); document.body.classList.add('ms-ouvert');
    if (reprise && S.phase === 'repos') tic();
    requestAnimationFrame(() => document.querySelector<HTMLElement>('.ms-go')?.focus());
    return () => { if (timer) clearInterval(timer); arreteCompte(); document.removeEventListener('visibilitychange', vis); document.body.classList.remove('ms-ouvert'); };
  });
  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const pas = $derived(p.exo.inc || 2.5);
  const RESSENTI: [number, string, string][] = [[3, 'Facile', '3 ou plus en réserve'], [2, 'Bien', '2 en réserve'], [1, 'Dur', '1 en réserve'], [0, 'Échec', 'Plus une seule']];
  const enRes = (r: number) => r === 0 ? 'à l’échec' : r === 1 ? '1 en réserve' : `${r} en réserve`;
</script>

<div class="ms" role="dialog" aria-modal="true" aria-label="Séance guidée">
  <header class="ms-top">
    <button type="button" class="ms-ico" aria-label="Quitter la séance" onclick={() => (S.phase === 'intro' || S.phase === 'fin' ? fermer() : (quitter = true))}>✕</button>
    <div class="ms-titre"><b>{seance.nom}</b>{#if S.phase !== 'intro' && S.phase !== 'fin'}<span class="small">{S.i + 1}/{S.ex.length}</span>{/if}</div>
    {#if voixDispo()}<button type="button" class="ms-ico ms-voix" aria-label={MODES.find(([m]) => m === regl.voix)?.[1]} data-mode={regl.voix} onclick={modeSuivant}>{regl.voix === 'bips' ? '🔕' : regl.voix === 'essentiel' ? '🔉' : '🔊'}</button>{:else}<span></span>{/if}
  </header>
  <div class="ms-barre" aria-hidden="true"><i style="width:{S.phase === 'fin' ? 100 : (S.i / S.ex.length) * 100}%"></i></div>

  <main class="ms-corps">
    {#if S.phase === 'intro'}
      <div class="ms-bloc">
        <p class="ms-eyebrow">{prog.decharge ? 'Semaine de décharge' : `Semaine ${prog.semaine + 1} sur 5`}</p>
        <h2>{seance.nom}</h2>
        <p class="small muted"><span>{S.ex.length} exercices</span> · <span>environ {seance.minutes} min</span> · <span>{enRes(prog.rir)}</span></p>
        <ol class="ms-liste">{#each S.ex as x, j (x.cle)}<li><b>{presc(j).exo.nom}</b> <span class="small muted">{presc(j).series} × {presc(j).reps[0] === presc(j).reps[1] ? presc(j).reps[0] : `${presc(j).reps[0]}–${presc(j).reps[1]}`}</span>{#if !x.cal && x.w > 0}<span class="small"> · {kg(x.w)} kg</span>{/if}</li>{/each}</ol>
        {#if !voixDispo()}<p class="small muted">Ton navigateur ne sait pas parler : la séance se suit à l’écran, avec les bips.</p>{/if}
        <p class="small muted">Commence par 5 minutes de cardio léger. La voix t’annonce chaque série, lance le repos et ajuste la charge selon ton ressenti.</p>
      </div>
    {:else if S.phase === 'serie' || S.phase === 'saisie'}
      <div class="ms-bloc">
        <p class="ms-eyebrow">{estEch ? 'Échauffement' : kTravail === p.series - 1 && p.series > 1 ? 'Dernière série' : `Série ${kTravail + 1} sur ${p.series}`}</p>
        <h2 class="ms-exo">{p.exo.nom}</h2>
        <div class="ms-pts" aria-hidden="true">{#each Array(p.series) as _, j}<i class:fait={!estEch && j < kTravail} class:cur={!estEch && j === kTravail}></i>{/each}</div>
        {#if S.phase === 'serie'}
          <div class="ms-cible">
            <div><span class="ms-gros">{cibleReps}</span><span class="small">répétitions</span></div>
            {#if !p.exo.pdc || cibleW > 0}<div><span class="ms-gros">{kg(cibleW)}</span><span class="small">{p.exo.parMain ? 'kg par main' : p.exo.pdc ? 'kg de lest' : 'kg'}</span></div>{:else}<div><span class="ms-gros">PDC</span><span class="small">poids du corps</span></div>{/if}
          </div>
          {#if !estEch && p.exo.inc > 0}
            <div class="ms-ajuste" role="group" aria-label="Charge">
              <button type="button" class="ms-pm" aria-label="Moins lourd" onclick={() => { ex.w = Math.max(0, Math.round((ex.w - pas) * 100) / 100); sauve(); }}>−</button>
              <span class="small">{ex.cal && !ex.faites.some((f) => !f.ech) ? 'Choisis ta charge : environ 12 répétitions possibles' : 'Ajuster la charge'}</span>
              <button type="button" class="ms-pm" aria-label="Plus lourd" onclick={() => { ex.w = Math.round((ex.w + pas) * 100) / 100; sauve(); }}>+</button>
            </div>
          {/if}
          {#if plaques && plaques.length}<p class="small muted ms-plaques"><span>Par côté de la barre de 20 kg :</span> <b>{plaques.map(kg).join(' + ')}</b></p>{/if}
          {#if !estEch}<p class="ms-cue">{p.exo.cue}</p><p class="small muted"><span>Vise</span> <span>{enRes(p.rir)}</span></p>{/if}
          {#if compteOn}<p class="ms-compte" aria-live="polite">{compte || '…'}</p>{/if}
        {:else}
          <div class="ms-saisie">
            <div class="ms-st"><span class="small">Répétitions faites</span>
              <div class="ms-ajuste"><button type="button" class="ms-pm" aria-label="Une de moins" onclick={() => (repsSaisie = Math.max(0, repsSaisie - 1))}>−</button><span class="ms-gros" id="msReps">{repsSaisie}</span><button type="button" class="ms-pm" aria-label="Une de plus" onclick={() => repsSaisie++}>+</button></div></div>
            {#if p.exo.inc > 0}<div class="ms-st"><span class="small">{p.exo.parMain ? 'Charge par main (kg)' : 'Charge (kg)'}</span>
              <div class="ms-ajuste"><button type="button" class="ms-pm" aria-label="Moins lourd" onclick={() => (wSaisie = Math.max(0, Math.round((wSaisie - pas) * 100) / 100))}>−</button><span class="ms-gros">{kg(wSaisie)}</span><button type="button" class="ms-pm" aria-label="Plus lourd" onclick={() => (wSaisie = Math.round((wSaisie + pas) * 100) / 100)}>+</button></div></div>{/if}
            {#if estEch}
              <button type="button" class="btn ms-go" onclick={() => valider(5)}>Échauffement fait</button>
            {:else}
              <p class="ms-q">Comment c’était ?</p>
              <div class="ms-ressenti">{#each RESSENTI as [v, l, s] (v)}<button type="button" class="ms-r" data-rir={v} onclick={() => valider(v)}><b>{l}</b><span>{s}</span></button>{/each}</div>
            {/if}
          </div>
        {/if}
      </div>
    {:else if S.phase === 'repos'}
      <div class="ms-bloc ms-repos">
        <p class="ms-eyebrow">Repos</p>
        <div class="ms-anneau" style="--p:{S.dureeRepos ? reste / S.dureeRepos : 0}"><span class="ms-temps" aria-live="off">{mmss(reste)}</span></div>
        <div class="ms-ajuste"><button type="button" class="btn ghost" onclick={() => ajouteRepos(-15)}>−15 s</button><button type="button" class="btn ghost" onclick={() => ajouteRepos(30)}>+30 s</button></div>
        <p class="small muted"><span>Ensuite :</span> <b>{S.k === 0 ? p.exo.nom : estEch ? 'Échauffement' : `Série ${kTravail + 1} sur ${p.series}`}</b> · <span>{cibleReps} × {p.exo.pdc && !cibleW ? 'PDC' : `${kg(cibleW)} kg`}</span></p>
      </div>
    {:else}
      <div class="ms-bloc">
        <p class="ms-eyebrow">Séance terminée</p>
        <h2>Bravo !</h2>
        <div class="ms-bilan">
          <div><span class="ms-gros">{resume.series}</span><span class="small">séries</span></div>
          <div><span class="ms-gros">{resume.duree}</span><span class="small">minutes</span></div>
          <div><span class="ms-gros">{kg(Math.round(resume.tonnes * 10) / 10)}</span><span class="small">tonnes</span></div>
          <div><span class="ms-gros">{resume.recs}</span><span class="small">records</span></div>
        </div>
        {#each S.recs as r (r.id)}<p class="small"><span class="chip ok">Record</span> <b>{EXO[r.id]?.nom}</b> · <span>1RM estimé {kg(Math.round(r.e1 * 2) / 2)} kg</span></p>{/each}
        <p class="small muted">Prends des protéines dans les deux heures (environ 0,3 g par kilo) et dors bien : c’est là que le muscle se construit.</p>
      </div>
    {/if}
  </main>

  <footer class="ms-bas">
    {#if S.phase === 'intro'}
      <button type="button" class="btn ms-go" id="msGo" onclick={demarrer}>Démarrer la séance</button>
    {:else if S.phase === 'serie'}
      {#if !estEch}<div class="ms-outils">
        <button type="button" class="btn ghost" onclick={() => (remplacer = !remplacer)} aria-expanded={remplacer}>Remplacer</button>
        <button type="button" class="btn ghost" onclick={passerExo}>Passer</button>
        {#if voixDispo()}<button type="button" class="btn ghost" onclick={() => (compteOn ? arreteCompte() : compter())}>{compteOn ? 'Arrêter le compte' : 'Compter mes reps'}</button>{/if}
      </div>{/if}
      {#if remplacer}<div class="ms-alt">{#each alternatives as a (a.id)}<button type="button" class="btn ghost" onclick={() => remplacerPar(a.id)}>{a.nom}</button>{:else}<p class="small muted">Pas d’autre exercice possible avec ton matériel.</p>{/each}</div>{/if}
      <button type="button" class="btn ms-go" id="msFini" onclick={serieFinie}>Série finie</button>
    {:else if S.phase === 'repos'}
      <button type="button" class="btn ms-go" id="msPasse" onclick={() => { S.finRepos = Date.now(); tic(); }}>Passer le repos</button>
    {:else if S.phase === 'fin'}
      <button type="button" class="btn ms-go" id="msFin" onclick={fermer}>Fermer</button>
    {/if}
  </footer>

  {#if quitter}
    <div class="ms-quit" role="alertdialog" aria-modal="true" aria-label="Quitter la séance">
      <p><b>Quitter la séance ?</b></p>
      <button type="button" class="btn" onclick={() => { quitter = false; terminer(); }}>Terminer et enregistrer</button>
      <button type="button" class="btn ghost" onclick={() => { quitter = false; fermer(); }}>Reprendre plus tard</button>
      <button type="button" class="btn ghost" onclick={abandonner}>Abandonner sans enregistrer</button>
      <button type="button" class="btn ghost" onclick={() => (quitter = false)}>Continuer</button>
    </div>
  {/if}
</div>

<style>
  .ms { position: fixed; inset: 0; z-index: 90; display: flex; flex-direction: column; background: var(--paper); color: var(--ink); padding: env(safe-area-inset-top) 0 env(safe-area-inset-bottom); }
  :global(body.ms-ouvert) { overflow: hidden; }
  .ms-top { display: grid; grid-template-columns: 48px 1fr 48px; align-items: center; padding: 6px 8px; }
  .ms-titre { display: flex; flex-direction: column; align-items: center; min-width: 0; text-align: center; }
  .ms-titre b { font-size: 16px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; }
  .ms-ico { width: 44px; height: 44px; border-radius: 50%; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); font-size: 18px; cursor: pointer; }
  .ms-barre { height: 4px; background: var(--panel-2); margin: 0 16px; border-radius: 2px; overflow: hidden; }
  .ms-barre i { display: block; height: 100%; background: var(--tartan); transition: width .3s; }
  .ms-corps { flex: 1; overflow-y: auto; padding: 16px; }
  .ms-bloc { display: flex; flex-direction: column; gap: 12px; max-width: 560px; margin: 0 auto; }
  .ms-bloc h2 { margin: 0; font-size: 26px; line-height: 1.15; overflow-wrap: anywhere; }
  .ms-eyebrow { margin: 0; font-weight: 700; font-size: 13.5px; color: var(--tartan); text-transform: uppercase; letter-spacing: .04em; }
  .ms-liste { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 6px; }
  .ms-pts { display: flex; gap: 6px; } .ms-pts i { width: 22px; height: 6px; border-radius: 3px; background: var(--line-2); } .ms-pts i.fait { background: var(--grass); } .ms-pts i.cur { background: var(--tartan); }
  .ms-cible, .ms-bilan { display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); gap: 10px; }
  .ms-cible > div, .ms-bilan > div, .ms-st { display: flex; flex-direction: column; align-items: center; background: var(--panel); border: 1px solid var(--line); border-radius: 16px; padding: 12px 8px; gap: 2px; }
  .ms-gros { font-family: var(--f-data); font-weight: 800; font-size: 40px; line-height: 1; font-variant-numeric: tabular-nums; }
  .ms-ajuste { display: flex; align-items: center; justify-content: center; gap: 12px; text-align: center; }
  .ms-ajuste .small { flex: 1; min-width: 0; }
  .ms-pm { width: 48px; height: 48px; flex: none; border-radius: 50%; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); font-size: 24px; font-weight: 700; cursor: pointer; }
  .ms-cue { margin: 0; font-size: 15.5px; background: var(--tint); border-radius: 12px; padding: 10px 12px; }
  .ms-compte { margin: 0; text-align: center; font-family: var(--f-data); font-weight: 800; font-size: 72px; color: var(--tartan); }
  .ms-saisie { display: flex; flex-direction: column; gap: 12px; }
  .ms-q { margin: 4px 0 0; font-weight: 700; }
  .ms-ressenti { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .ms-r { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; min-height: 64px; padding: 10px 12px; border-radius: 14px; border: 1px solid var(--line-2); background: var(--panel); color: var(--ink); font: inherit; text-align: left; cursor: pointer; }
  .ms-r span { font-size: 12.5px; color: var(--ink-2); }
  .ms-r[data-rir='3'] { border-color: var(--grass); } .ms-r[data-rir='0'] { border-color: var(--bad); }
  .ms-repos { align-items: center; text-align: center; }
  .ms-anneau { --p: 1; width: min(62vw, 240px); aspect-ratio: 1; border-radius: 50%; display: grid; place-items: center; background: conic-gradient(var(--tartan) calc(var(--p) * 360deg), var(--panel-2) 0); position: relative; }
  .ms-anneau::before { content: ''; position: absolute; inset: 12px; border-radius: 50%; background: var(--paper); }
  .ms-temps { position: relative; font-family: var(--f-data); font-weight: 800; font-size: 52px; font-variant-numeric: tabular-nums; }
  .ms-bas { padding: 10px 16px 14px; display: flex; flex-direction: column; gap: 10px; max-width: 592px; width: 100%; margin: 0 auto; box-sizing: border-box; }
  .ms-go { align-self: stretch; min-height: 56px; font-size: 17px; }
  .ms-outils, .ms-alt { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
  .ms-outils .btn, .ms-alt .btn { min-height: 44px; }
  .ms-quit { position: absolute; inset: auto 0 0 0; background: var(--panel); border-top: 1px solid var(--line); border-radius: 20px 20px 0 0; padding: 18px 16px calc(18px + env(safe-area-inset-bottom)); display: flex; flex-direction: column; gap: 10px; box-shadow: 0 -10px 40px rgba(0,0,0,.25); }
  .ms-quit .btn { align-self: stretch; min-height: 48px; }
</style>
