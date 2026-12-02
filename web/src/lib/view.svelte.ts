import { SvelteSet } from 'svelte/reactivity';

// What the viewer picked. Prefs persist in localStorage under 'at.<key>'; the rest lasts until a reload.

function load<T>(k: string, d: T): T { try { const v = localStorage.getItem('at.' + k); return v == null ? d : JSON.parse(v) as T; } catch { return d; } }
export function save(k: string, v: unknown) { try { localStorage.setItem('at.' + k, JSON.stringify(v)); } catch { /* storage blocked: prefs last until a reload */ } }

export type Filter = 'todo' | 'pinned' | 'done' | 'all' | 'hidden';
export type GroupBy = 'station' | 'category' | 'none';

export const prefs = $state({
  selected: load<string | null>('sel', null),
  filter: load<Filter>('filter', 'todo'),
  pinned: new SvelteSet(load<string[]>('pinned', [])),
  // Left out of every list except the Hidden filter.
  hidden: new SvelteSet(load<string[]>('hidden', [])),
  shopOpen: load('shopOpen', false),
  groupBy: load<GroupBy>('groupBy', 'station'),
  groupSort: load<'count' | 'name'>('groupSort', 'count'),
  collapsed: new SvelteSet(load<string[]>('collapsed', [])),
  // Craft/build items you lack materials for move to a Not craftable section.
  hideUncraftable: load('hideUncraftable', false),
  // Category sub-sections inside station groups.
  nestCat: load('nestCat', false),
  // Left list: 'ach' = achievements, 'biome' = requirements grouped by biome.
  listMode: load<'ach' | 'biome'>('listMode', 'ach'),
  selBiome: load<string | null>('selBiome', null),
});

export const view = $state({
  search: '',
  expanded: new SvelteSet<string>(),
  showDone: false,
  // Requirements that just progressed, as 'achievement:requirement' indexes. Not reactive: cleared once shown.
  // eslint-disable-next-line svelte/prefer-svelte-reactivity -- cleared right after each render, so changes must not re-render
  flashKeys: new Set<string>(),
});
