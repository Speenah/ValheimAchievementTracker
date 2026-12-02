<script lang="ts">
  import { chestCount, haveCount } from '../../lib/crafting';
  import { model, name } from '../../lib/model.svelte';
  import { toggleExpanded, view } from '../../lib/view.svelte';
  import WikiLink from '../WikiLink.svelte';

  // key: set when the material can itself be made, so the chip expands to show how.
  let { tok, amt, key }: { tok: string; amt: number; key?: string } = $props();
  const have = $derived(haveCount(tok));
  const inChests = $derived(chestCount(tok));
  const tip = $derived((have - inChests) + ' carried' + (model.state.avail ? ' + ' + inChests + ' in nearby chests' : ''));
  const tone = $derived(have >= amt ? 'have' : have > 0 ? 'short' : '');

  function toggle(e: Event) { if (key && !(e.target as Element).closest('a.wiki, button')) toggleExpanded(key); }
</script>

{#if key}
  <!-- Clicking anywhere on the chip is a mouse shortcut; the caret button is the accessible control. -->
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <span class={['mat', tone, 'expand']} title={tip} onclick={toggle}><button class="mat-exp" aria-expanded={view.expanded.has(key)} aria-label="How to make {name(tok)}" onclick={() => toggleExpanded(key)}>{view.expanded.has(key) ? '▾' : '▸'}</button> <WikiLink {tok} /> <span class="n">{have}/{amt}</span></span>
{:else}
  <span class={['mat', tone]} title={tip}><WikiLink {tok} /> <span class="n">{have}/{amt}</span></span>
{/if}
