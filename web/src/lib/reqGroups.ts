// How the Still needed / Done requirement lists are split into sections and ordered.
import { BIOME_RANK, creatureInfo } from './biomes';
import { categoryOf, gameOrder } from './categories';
import { isMakeable, nearbyStation, readyOfX, routesOf, stationOf, type Station } from './crafting';
import { humanize } from './format';
import { model, name, type Ach, type ReqItem, type Route } from './model.svelte';
import { reqTitle } from './progress';
import { prefs, type GroupBy } from './view.svelte';
import type { Req, StationInfo } from './types';

export type Level = GroupBy | 'category';
export type Which = 'todo' | 'done';
export type CardAch = Pick<Ach, 'i' | 'diff' | 'biomes'>;

// Starts closed: unlike station groups, its key in `collapsed` marks it open.
export const NOT_CRAFTABLE_OPEN = 'todo:notCraftable:open';

export interface Group { name: string; key: string; items: ReqItem[]; maxLvl: number; near?: StationInfo }

// Group key for a requirement under the given grouping.
function groupOf(r: Req, mode: Level, route?: Route): Station {
  if (mode === 'category') {
    const tok = r[5] || r[1];
    if (r[0] === 'craft' || r[0] === 'food' || r[0] === 'pickup') {
      if (model.catalog.itemInfo?.[tok]) return { ...categoryOf(tok), level: stationOf(r).level };
      if (model.idx.cookBy[tok]) return { name: 'Food › Cooked', rank: 2.5, level: 0 };
    }
    if (r[0] === 'piece') {
      const p = (model.idx.piecesBy[r[1]] || [])[0];
      if (p) return { name: name(p.tool) + ' › ' + humanize(p.cat), rank: 50, level: 0 };
    }
  }
  return stationOf(r, route);
}

export function levelsOf(): Level[] { return prefs.groupBy === 'station' && prefs.nestCat ? ['station', 'category'] : [prefs.groupBy]; }

export function splitRoutes(list: ReqItem[]): ReqItem[] {
  if (prefs.groupBy !== 'station') return list.map((x) => (routesOf(x.r).join() === 'cook' ? { ...x, route: 'cook' } : x));
  const out: ReqItem[] = [];
  for (const x of list) {
    const routes = routesOf(x.r);
    if (routes.length < 2) { out.push(routes[0] === 'cook' ? { ...x, route: 'cook' } : x); continue; }
    for (const route of routes) {
      const other = routes.find((o) => o !== route);
      out.push({ ...x, route, alsoAt: stationOf(x.r, other).name });
    }
  }
  return out;
}

// What the list shows when craft/build items you lack materials for move to a Not craftable section.
export function craftableSplit(list: ReqItem[]): { shown: ReqItem[]; notCraftable: ReqItem[] } {
  const all = splitRoutes(list);
  return { shown: all.filter((x) => !isMakeable(x.r) || readyOfX(x)), notCraftable: all.filter((x) => isMakeable(x.r) && !readyOfX(x)) };
}

// Biome sections sort in progression order under 'A–Z'; everything else alphabetically after them.
function rankOf(groupName: string): number { return BIOME_RANK[groupName] ?? 100; }

// The sections at one depth, or null when a sub-level would hold a single section (its items show directly).
export function groupsAt(list: ReqItem[], levels: Level[], depth: number, keyPrefix: string): Group[] | null {
  const mode = levels[depth];
  const groups = new Map<string, ReqItem[]>();
  const groupRank: Record<string, number | undefined> = {};
  for (const x of list) {
    const st = groupOf(x.r, mode, x.route);
    if (depth === 0) x.level = st.level;
    if (!groups.has(st.name)) { groups.set(st.name, []); groupRank[st.name] = st.rank; }
    groups.get(st.name)!.push(x);
  }
  if (depth > 0 && groups.size < 2) return null;
  const byRank = (g1: [string, ReqItem[]], g2: [string, ReqItem[]]) => (((groupRank[g1[0]] ?? rankOf(g1[0])) - (groupRank[g2[0]] ?? rankOf(g2[0]))) || g1[0].localeCompare(g2[0]));
  const ordered = [...groups.entries()].sort((g1, g2) =>
    depth > 0 || prefs.groupSort === 'name' ? byRank(g1, g2) : (g2[1].length - g1[1].length) || g1[0].localeCompare(g2[0]));
  return ordered.map(([gName, items]) => ({
    name: gName,
    key: keyPrefix + ':' + gName,
    items,
    maxLvl: Math.max(...items.map((x) => x.level ?? 0)),
    near: depth === 0 && mode === 'station' ? nearbyStation(gName) : undefined,
  }));
}

// Within a section: "Can craft here" first, then "Materials ready", then the rest; then game order, station level and name.
const READY_ORDER: Record<string, number> = { now: 0, mats: 1 };
function readyRank(x: ReqItem): number { return READY_ORDER[readyOfX(x) ?? ''] ?? 2; }

export function sortCards(xs: ReqItem[]): ReqItem[] {
  return xs.slice().sort((p, q) => (readyRank(p) - readyRank(q)) || gameOrder(p.r, q.r) || ((p.level ?? 0) - (q.level ?? 0)) || reqTitle(p.r).localeCompare(reqTitle(q.r)));
}

export function sortLabel(list: Pick<ReqItem, 'r'>[]): string {
  return list.some((x) => x.r[0] === 'kill') ? 'Progression' : prefs.groupBy === 'category' ? 'Game order' : 'A–Z';
}

export function creatureEvents(key: string): { how: string; events: string[]; only: boolean } {
  const c = creatureInfo(key);
  return { how: c.how, events: c.raids.filter((x) => !c.how || x !== c.how), only: !c.biomes.length && !c.how };
}
