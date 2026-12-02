// Where and how a requirement can be made: recipe, cooking, fermenting and smelting rows, as data for the cards.
import { craftable, craftMats } from './crafting';
import { creatureEvents } from './reqGroups';
import { model, type Route } from './model.svelte';
import type { Mat, Req } from './types';

export type MakeRow =
  | { kind: 'recipe'; station: string; level: number; amount: number; oneOf: boolean; mats: Mat[]; path: string }
  | { kind: 'cook'; station: string; secs: number; fuel: boolean; mats: Mat[]; path: string }
  | { kind: 'ferment'; station: string; produced: number; mats: Mat[]; path: string }
  | { kind: 'smelt'; station: string; mats: Mat[]; path: string };

// route: 'recipe' = crafting stations only, 'cook' = cooking-type machines only, undefined = everything.
export function makeRows(tok: string, path: string, depth: number, route?: Route): MakeRow[] {
  const { catalog, idx } = model;
  const rows: MakeRow[] = [];
  for (const rc of route === 'cook' ? [] : catalog.recipes[tok] || []) {
    if (!craftable(rc)) continue; // upgrade-only recipes live on the Upgrade tab
    rows.push({ kind: 'recipe', station: rc.station, level: rc.level, amount: rc.amount, oneOf: !!rc.oneOf, mats: craftMats(rc), path: path + 'm' });
  }
  for (const c of route === 'recipe' ? [] : idx.cookBy[tok] || []) rows.push({ kind: 'cook', station: c.station, secs: c.secs, fuel: c.fuel, mats: [[c.from, 1, 0]], path: path + 'c' });
  for (const f of route === 'recipe' ? [] : idx.fermentBy[tok] || []) rows.push({ kind: 'ferment', station: f.station, produced: f.produced, mats: [[f.from, 1, 0]], path: path + 'f' });
  if (depth > 0) for (const s of idx.smeltBy[tok] || []) rows.push({ kind: 'smelt', station: s.station, mats: [[s.from, 1, 0]], path: path + 's' });
  return rows;
}

// Whether the card has anything under its title row.
export function hasSources(r: Req, route?: Route): boolean {
  const { catalog, idx } = model;
  const [kind, key, , , , item] = r;
  const tok = item || key;
  switch (kind) {
    case 'craft': case 'piece': case 'worldkey': return true;
    case 'food': return makeRows(tok, '', 0, route).length > 0;
    case 'pickup': return !!catalog.drops[tok]?.length || makeRows(tok, '', 0).length > 0 || !!model.state.inv[tok];
    case 'pickable': return !!catalog.pickables[key]?.length;
    case 'other': return !!idx.byId[key];
    case 'kill': { const c = creatureEvents(key); return !!c.how || c.events.length > 0; }
    default: return false;
  }
}
