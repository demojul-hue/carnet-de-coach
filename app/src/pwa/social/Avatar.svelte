<script lang="ts">
  import { initials } from './api';
  let { m, cls = '' }: { m: { name: string; photo: string | null } | null | undefined; cls?: string } = $props();
</script>
{#if m && m.photo}<img class="ava {cls}" src={m.photo} alt="">{:else}<span class="ava ava-i {cls}" class:ava-empty={!m} translate="no">{m ? initials(m.name) : '—'}</span>{/if}
