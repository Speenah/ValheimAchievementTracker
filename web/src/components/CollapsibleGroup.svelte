<script lang="ts">
  import type { Snippet } from 'svelte';
  import { prefs, toggleCollapsed } from '../lib/view.svelte';

  // startsOpen: whether the group is open while its key is not in prefs.collapsed.
  // info goes inside the toggle button; actions (buttons, links) go beside it.
  let { key, title, count, sub = false, startsOpen = true, info, actions, children }:
    { key: string; title: string; count: number; sub?: boolean; startsOpen?: boolean; info?: Snippet; actions?: Snippet; children: Snippet } = $props();
  const open = $derived(prefs.collapsed.has(key) !== startsOpen);
</script>

<div class={['grp', sub && 'sub-grp']}>
  <div class="grp-h"><button class="grp-toggle" aria-expanded={open} onclick={() => toggleCollapsed(key)}><span class="caret">{open ? '▾' : '▸'}</span><span class="station">{title}</span><span class="ct">{count}</span>{@render info?.()}</button>{@render actions?.()}</div>
  {#if open}{@render children()}{/if}
</div>
