<script lang="ts">
  import { achRows, emptyText } from '../../lib/lists';
  import { prefs, selectAch } from '../../lib/view.svelte';
  import ListRow from './ListRow.svelte';

  const rows = $derived(achRows());
</script>

{#each rows as { a, p, pin, head, ready } (a.id)}
  {#if head}<li class="group-h" role="presentation">{head}</li>{/if}
  <ListRow label={a.name} {pin} {ready} value={p.unlocked ? '✓' : p.label} frac={p.frac} done={p.unlocked} sel={a.id === prefs.selected} onselect={() => selectAch(a.id)} />
{:else}
  <li class="empty">{emptyText()}</li>
{/each}
