<script lang="ts">
  import { chestCount, haveCount } from '../../lib/crafting';
  import { onActivate } from '../../lib/keys';
  import { model } from '../../lib/model.svelte';
  import { toggleExpanded, view } from '../../lib/view.svelte';
  import WikiLink from '../WikiLink.svelte';

  // key: set when the material can itself be made, so the chip expands to show how.
  let { tok, amt, key }: { tok: string; amt: number; key?: string } = $props();
  const have = $derived(haveCount(tok));
  const inChests = $derived(chestCount(tok));
  const tip = $derived((have - inChests) + ' carried' + (model.state.avail ? ' + ' + inChests + ' in nearby chests' : ''));
  const tone = $derived(have >= amt ? 'have' : have > 0 ? 'short' : '');

  function toggle(e: Event) { if (key && !(e.target as Element).closest('a.wiki')) toggleExpanded(key); }
</script>

{#if key}
  <span class={['mat', tone, 'expand']} title={tip} role="button" tabindex="0" aria-expanded={view.expanded.has(key)} onclick={toggle} onkeydown={onActivate(() => toggleExpanded(key))}>{view.expanded.has(key) ? '▾ ' : '▸ '}<WikiLink {tok} /> <span class="n">{have}/{amt}</span></span>
{:else}
  <span class={['mat', tone]} title={tip}><WikiLink {tok} /> <span class="n">{have}/{amt}</span></span>
{/if}
