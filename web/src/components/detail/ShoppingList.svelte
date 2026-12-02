<script lang="ts">
  import { craftable, craftMats, haveCount } from '../../lib/crafting';
  import { model, name, type ReqItem } from '../../lib/model.svelte';
  import { prefs, toggleFlag } from '../../lib/view.svelte';
  import type { Mat } from '../../lib/types';
  import Button from '../Button.svelte';
  import MatChip from './MatChip.svelte';
  import SectionHead from './SectionHead.svelte';

  // Total materials for every remaining craft/build requirement (first recipe of each).
  let { todo }: { todo: ReqItem[] } = $props();
  const totals = $derived.by(() => {
    const { catalog, idx } = model;
    const need: Record<string, number> = {};
    let count = 0;
    for (const { r } of todo) {
      const tok = r[5] || r[1];
      let mats: Mat[] | undefined;
      if (r[0] === 'craft') {
        const rc = (catalog.recipes[tok] || []).find(craftable);
        if (rc) mats = rc.oneOf ? craftMats(rc).slice(0, 1) : craftMats(rc);
        else if (idx.cookBy[tok]) mats = [[idx.cookBy[tok][0].from, 1, 0]];
      } else if (r[0] === 'piece') mats = (idx.piecesBy[r[1]] || [])[0]?.mats;
      if (!mats) continue;
      count++;
      for (const [m, amt] of mats) if (amt > 0) need[m] = (need[m] || 0) + amt;
    }
    const entries = Object.entries(need).sort((x, y) => name(x[0]).localeCompare(name(y[0])));
    return { count, entries, short: entries.filter(([tok, amt]) => haveCount(tok) < amt).length };
  });
</script>

{#if totals.count}
  <SectionHead title="Materials for everything left" count="{totals.count} items · {totals.entries.length} materials, {totals.short} short"><Button onclick={() => toggleFlag('shopOpen')}>{prefs.shopOpen ? 'Hide' : 'Show'}</Button></SectionHead>
  {#if prefs.shopOpen}<div class="shopping">{#each totals.entries as [tok, amt] (tok)}<MatChip {tok} {amt} />{/each}</div>{/if}
{/if}
