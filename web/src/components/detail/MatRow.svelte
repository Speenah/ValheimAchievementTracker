<script lang="ts">
  import type { Snippet } from 'svelte';
  import { canMake } from '../../lib/crafting';
  import { view } from '../../lib/view.svelte';
  import type { Mat } from '../../lib/types';
  import MakeRows from './MakeRows.svelte';
  import MatChip from './MatChip.svelte';

  // A row of material chips after `children` (station, level, …). Expanded chips open their own recipes below the row.
  let { mats, path, depth = 0, children }: { mats: Mat[]; path: string; depth?: number; children?: Snippet } = $props();
  // Upgrade-only materials (amount 0) aren't needed for the first craft.
  const chips = $derived(mats.map(([tok, amt], k) => ({ tok, amt, key: path + '.' + k })).filter((m) => m.amt > 0)
    .map((m) => ({ ...m, exp: depth < 4 && canMake(m.tok) })));
</script>

<div class="src-row">{@render children?.()}{#each chips as m (m.key)}<MatChip tok={m.tok} amt={m.amt} key={m.exp ? m.key : undefined} />{/each}</div>
{#each chips.filter((m) => m.exp && view.expanded.has(m.key)) as m (m.key)}<div class="sub"><MakeRows tok={m.tok} path={m.key} depth={depth + 1} /></div>{/each}
