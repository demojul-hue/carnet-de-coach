<script lang="ts" module>
  export interface Place { name: string; photo: string | null; val: string }
</script>
<script lang="ts">
  // Podium à trois marches : 2e, 1er, 3e de gauche à droite.
  // Chaque marche porte le même bonhomme en allumettes que la page Aujourd'hui : tête = photo ou initiale, corps plus rempli sur la plus haute marche.
  import Avatar from './Avatar.svelte';
  import { corpsSvg } from '../../ui/accueil/corps';
  let { list }: { list: (Place | undefined)[] } = $props();
  const uid = Math.random().toString(36).slice(2, 7);
  const NIVEAU = [0, 1, 0.75, 0.55];
  const fig = (m: Place, place: number) => corpsSvg(`pod${uid}${place}`, NIVEAU[place], [], { photo: m.photo, nom: m.name, humeur: place === 1 ? 'pret' : 'doucement', bpm: 60 });
  const slots = $derived([[list[1], 2], [list[0], 1], [list[2], 3]] as [Place | undefined, number][]);
</script>
<div class="podium" role="img" aria-label="Podium">
  {#each slots as [m, place] (place)}
    <div class="pod p{place}">
      {#if m}<div class="pod-fig" aria-hidden="true">{@html fig(m, place)}</div><b translate="no">{m.name}</b><span class="pod-pct">{m.val}</span>
      {:else}<Avatar m={null} cls="pod-ava" /><b class="muted">—</b><span class="pod-pct">&nbsp;</span>{/if}
      <div class="step"><i>{place}</i></div>
    </div>
  {/each}
</div>
