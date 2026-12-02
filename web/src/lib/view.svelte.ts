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

function toggle(set: Set<string>, k: string) { if (!set.delete(k)) set.add(k); }

export function selectAch(id: string) { prefs.selected = id; save('sel', id); view.showDone = false; }
export function selectBiome(g: string) { prefs.selBiome = g; save('selBiome', g); view.showDone = false; }
export function openAch(id: string) { selectAch(id); prefs.listMode = 'ach'; save('listMode', 'ach'); }
export function toggleExpanded(key: string) { toggle(view.expanded, key); }
export function toggleCollapsed(key: string) { toggle(prefs.collapsed, key); save('collapsed', [...prefs.collapsed]); }

export function togglePin(id: string) { toggle(prefs.pinned, id); save('pinned', [...prefs.pinned]); }
export function toggleHidden(id: string) {
  if (prefs.hidden.has(id)) prefs.hidden.delete(id);
  else { prefs.hidden.add(id); if (prefs.pinned.delete(id)) save('pinned', [...prefs.pinned]); }
  save('hidden', [...prefs.hidden]);
}

type Flag = 'hideUncraftable' | 'nestCat' | 'shopOpen';
export function toggleFlag(k: Flag) { prefs[k] = !prefs[k]; save(k, prefs[k]); }
export function setGroupBy(g: GroupBy) { prefs.groupBy = g; save('groupBy', g); }
export function setGroupSort(s: typeof prefs.groupSort) { prefs.groupSort = s; save('groupSort', s); }
