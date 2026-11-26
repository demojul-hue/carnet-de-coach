<script lang="ts">
  // Mon objectif, sans course : ma ligne du temps (une case par semaine) et le moyen d'en changer.
  import { OBJECTIFS, objectifDe } from '../../core/beginner';
  import { suivi } from '../../core/suivi';
  import { getProg, getSorties, planCourant, setProg } from './store';
  import Debuter from './Debuter.svelte';

  let { bare = false }: { bare?: boolean } = $props();
  const prog = getProg()!, plan = planCourant()!;
  const s = suivi(plan, getSorties(), Date.now());
  const etat = (i: number) => (s.index == null ? (s.fini ? 'passee' : 'avenir') : i < s.index ? 'passee' : i === s.index ? 'now' : 'avenir');
  let choisir: 'course' | 'forme' | null = $state(null);
  let menu = $state(false);
  // un chemin en lacet, six cases par rangée : le coureur est sur la semaine en cours, le drapeau à l'arrivée
  const COLS = 6, rows = Math.ceil(plan.semaines.length / COLS);
  const pos = (i: number) => { const r = Math.floor(i / COLS), k = i % COLS; return { r, c: r % 2 ? COLS - 1 - k : k }; };
  const cases = plan.semaines.map((w) => ({ i: w.i, etat: etat(w.i), allegee: w.type === 'allegee', test: w.seances.some((x) => x.test), ...pos(w.i) }));
  const me = s.index != null ? pos(s.index) : null, fl = pos(plan.semaines.length - 1);
</script>

<section class="db">
  {#if !bare}
    <div class="tabhead"><span class="eyebrow">Ta préparation</span><h2>Objectifs</h2></div>
    <div class="obj-bar"><button type="button" class="btn" id="goalOpen" aria-expanded={menu} onclick={() => { menu = !menu; }}>Changer d’objectif</button></div>
  {:else}
    <!-- avec une montre, cet objectif sans course est facultatif : on peut le retirer et revenir au plan vers une course -->
    <div class="obj-bar"><button type="button" class="btn ghost" aria-expanded={menu} onclick={() => { menu = !menu; }}>Changer d’objectif</button>
      <button type="button" class="btn ghost" id="progRetire" onclick={() => { setProg(null); document.dispatchEvent(new CustomEvent('debutant:retire')); }}>Supprimer cet objectif</button></div>
  {/if}
  {#if menu}<div class="db-grp two obj-choice">
    <button type="button" class="db-tile" id="dbChoixCourse" onclick={() => { menu = false; choisir = 'course'; }}><b>Une course</b><span class="small muted">5 km, 10 km, autre distance</span></button>
    <button type="button" class="db-tile" id="dbChoixForme" onclick={() => { menu = false; choisir = 'forme'; }}><b>Remise en forme</b><span class="small muted">Courir 30 min, reprendre</span></button>
  </div>{/if}
  <div class="card db-obj">
    <p class="db-t"><span>{objectifDe(prog).titre}</span></p>
    <div class="road" style="--rows:{rows}" role="img" aria-label="Ton chemin jusqu’à l’objectif, une case par semaine">
      <div class="road-sc">
        {#each cases as c (c.i)}<i class="rd {c.etat}" class:allegee={c.allegee} class:test={c.test} style="--c:{c.c};--r:{c.r}"></i>{/each}
        {#if me}<b class="rd-me" style="--c:{me.c};--r:{me.r}"></b>{/if}
        <b class="rd-flag" style="--c:{fl.c};--r:{fl.r}"><u></u></b>
      </div>
    </div>
    <p class="small muted"><span>{s.fini ? 'Ton plan est terminé : bravo !' : s.avant ? 'Ton plan commence bientôt.' : `Semaine ${s.index! + 1} sur ${s.nSemaines}`}</span></p>
  </div>
  {#if choisir}<Debuter {prog} type={choisir} close={() => { choisir = null; }} save={(p) => { choisir = null; setProg(p); if (bare) document.dispatchEvent(new CustomEvent('debutant:redessine')); }} />{/if}
</section>
