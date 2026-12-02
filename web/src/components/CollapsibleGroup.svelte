<script lang="ts">
  import type { Snippet } from 'svelte';
  import { prefs, toggleCollapsed } from '../lib/view.svelte';

  // startsOpen: whether the group is open while its key is not in prefs.collapsed.
  let { key, title, count, sub = false, startsOpen = true, extra, children }:
    { key: string; title: string; count: number; sub?: boolean; startsOpen?: boolean; extra?: Snippet; children: Snippet } = $props();
  const open = $derived(prefs.collapsed.has(key) !== startsOpen);
</script>

<div class={['grp', sub && 'sub-grp']}>
  <button class="grp-h" onclick={() => toggleCollapsed(key)}><span class="caret">{open ? '▾' : '▸'}</span><span class="station">{title}</span><span class="ct">{count}</span>{@render extra?.()}</button>
  {#if open}{@render children()}{/if}
</div>
