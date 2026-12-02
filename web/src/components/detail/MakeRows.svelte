<script lang="ts">
  import { fmt } from '../../lib/format';
  import { name, type Route } from '../../lib/model.svelte';
  import { makeRows } from '../../lib/sources';
  import MatRow from './MatRow.svelte';

  // forCraft: the card counts crafting, so say which ways of making it don't count for you.
  // empty: shown when nothing makes the item.
  let { tok, path, depth = 0, forCraft = false, route, empty }:
    { tok: string; path: string; depth?: number; forCraft?: boolean; route?: Route; empty?: string } = $props();
  const rows = $derived(makeRows(tok, path, depth, route));
</script>

{#each rows as row (row.path)}
  <MatRow mats={row.mats} path={row.path} {depth}>
    {#if row.kind === 'recipe'}<span class="station">{row.station ? name(row.station) : 'Inventory (no station)'}</span>{#if row.station && row.level > 1}<span class="lvl">level {row.level}</span>{/if}{#if row.amount > 1}<span class="muted">makes {row.amount}</span>{/if}<span class="arrow">←</span>{#if row.oneOf}<span class="muted">any one of</span>{/if}
    {:else if row.kind === 'cook'}<span class="station">{name(row.station)}</span><span class="lvl">{fmt(row.secs)} s{row.fuel ? ', needs fuel' : ''}</span><span class="arrow">←</span>
    {:else if row.kind === 'ferment'}<span class="station">{name(row.station)}</span><span class="lvl">makes {row.produced}</span><span class="arrow">←</span>
    {:else}<span class="station">{name(row.station)}</span><span class="arrow">←</span>{/if}
  </MatRow>
  {#if forCraft && depth === 0 && row.kind === 'cook'}<div class="note">Credit goes to whoever owns the station. Take the item off a station you placed, or one showing “you own it” under Nearby stations.</div>{/if}
  {#if forCraft && depth === 0 && row.kind === 'ferment'}<div class="note">Fermenter output does not count as crafting.</div>{/if}
{:else}
  {#if empty}<div class="muted">{empty}</div>{/if}
{/each}
