<script lang="ts">
  import { model, type ReqItem } from '../../lib/model.svelte';
  import { NOT_CRAFTABLE_OPEN, craftableSplit, levelsOf, splitRoutes, type CardAch, type Which } from '../../lib/reqGroups';
  import { prefs } from '../../lib/view.svelte';
  import CollapsibleGroup from '../CollapsibleGroup.svelte';
  import Cards from './Cards.svelte';
  import ReqGroups from './ReqGroups.svelte';

  let { a, list, which }: { a: CardAch; list: ReqItem[]; which: Which } = $props();
  // Only craft/build items move to Not craftable; kills, pickups etc. stay listed.
  const split = $derived(prefs.hideUncraftable && which === 'todo' && model.state.avail ? craftableSplit(list) : null);
</script>

{#if split}
  {#if !split.shown.length}
    <div class="muted">Nothing craftable with what you and nearby chests have.</div>
  {:else if prefs.groupBy === 'none' || split.shown.length < 2}
    <Cards {a} xs={split.shown} />
  {:else}
    <ReqGroups {a} list={split.shown} levels={levelsOf()} keyPrefix={which} />
  {/if}
  {#if split.notCraftable.length}
    <CollapsibleGroup key={NOT_CRAFTABLE_OPEN} title="Not craftable" count={split.notCraftable.length} startsOpen={false}><Cards {a} xs={split.notCraftable} /></CollapsibleGroup>
  {/if}
{:else if prefs.groupBy === 'none' || list.length < 2}
  <Cards {a} xs={list} />
{:else}
  <ReqGroups {a} list={splitRoutes(list)} levels={levelsOf()} keyPrefix={which} />
{/if}
