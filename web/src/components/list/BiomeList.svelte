<script lang="ts">
  import { biomeRows, emptyText } from '../../lib/lists';
  import { prefs, selectBiome } from '../../lib/view.svelte';
  import ListRow from './ListRow.svelte';

  const rows = $derived(biomeRows());
</script>

{#each rows as { g, left, total, ready, head } (g)}
  {#if head}<li class="group-h" role="presentation">{head}</li>{/if}
  <ListRow label={g} {ready} value={left ? left + ' left' : '✓'} frac={(total - left) / total} done={!left} sel={g === prefs.selBiome} onselect={() => selectBiome(g)} />
{:else}
  <li class="empty">{emptyText()}</li>
{/each}
