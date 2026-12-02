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
  (route === 'cook' ? [] : catalog.recipes[tok] || []).forEach((rc, n) => {
    if (!craftable(rc)) return; // upgrade-only recipes live on the Upgrade tab
    rows.push({ kind: 'recipe', station: rc.station, level: rc.level, amount: rc.amount, oneOf: !!rc.oneOf, mats: craftMats(rc), path: path + 'm' + n });
  });
  (route === 'recipe' ? [] : idx.cookBy[tok] || []).forEach((c, n) => rows.push({ kind: 'cook', station: c.station, secs: c.secs, fuel: c.fuel, mats: [[c.from, 1, 0]], path: path + 'c' + n }));
  (route === 'recipe' ? [] : idx.fermentBy[tok] || []).forEach((f, n) => rows.push({ kind: 'ferment', station: f.station, produced: f.produced, mats: [[f.from, 1, 0]], path: path + 'f' + n }));
  if (depth > 0) (idx.smeltBy[tok] || []).forEach((s, n) => rows.push({ kind: 'smelt', station: s.station, mats: [[s.from, 1, 0]], path: path + 's' + n }));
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
