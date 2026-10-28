<script lang="ts" module>
  export interface Place { name: string; photo: string | null; val: string }
</script>
<script lang="ts">
  // Podium à trois marches : 2e, 1er, 3e de gauche à droite.
  import Avatar from './Avatar.svelte';
  let { list }: { list: (Place | undefined)[] } = $props();
  const slots = $derived([[list[1], 2], [list[0], 1], [list[2], 3]] as [Place | undefined, number][]);
</script>
<div class="podium" role="img" aria-label="Podium">
  {#each slots as [m, place] (place)}
    <div class="pod p{place}">
      {#if m}<Avatar {m} cls="pod-ava" /><b translate="no">{m.name}</b><span class="pod-pct">{m.val}</span>
      {:else}<Avatar m={null} cls="pod-ava" /><b class="muted">—</b><span class="pod-pct">&nbsp;</span>{/if}
      <div class="step"><i>{place}</i></div>
    </div>
  {/each}
</div>
