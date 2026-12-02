// Where requirements are made, and whether you can make them now. Availability comes from the game
// (incl. ValheimPlus chests), refreshed at a station or with a build tool; unlocks refresh everywhere.
import { BIOME_RANK, creatureInfo } from './biomes';
import { KIND_LABEL } from './progress';
import { model, name, type ReqItem, type Route } from './model.svelte';
import type { RecipeInfo, Req, StationInfo } from './types';

export type Ready = 'now' | 'mats' | null;
export interface Lock { missing: string[]; station?: string; level?: number }
export interface Station { name: string; level: number; rank?: number }

// Material count the game sees: carried + in the chests it crafts from.
export function haveCount(tok: string): number { return (model.state.inv[tok] || 0) + (model.state.avail?.chestInv?.[tok] || 0); }
export function chestCount(tok: string): number { return model.state.avail?.chestInv?.[tok] || 0; }

// A recipe you can actually craft (not disabled, not an Upgrade-tab-only recipe).
export function craftable(rc: RecipeInfo): boolean { return rc.enabled && !rc.upgradeOnly; }

// Materials the game actually asks for at this recipe's station: upgrade-only ones (e.g. battle idols)
// are only used by upgrader stations.
export function craftMats(rc: Pick<RecipeInfo, 'mats' | 'upgrader'>) { return rc.mats.filter((m) => !!m[2] === !!rc.upgrader); }

export function canMake(tok: string): boolean {
  const { catalog, idx } = model;
  return !!(catalog.recipes[tok]?.some(craftable) || idx.cookBy[tok] || idx.fermentBy[tok] || idx.smeltBy[tok]);
}

export function isMakeable(r: Req): boolean { return r[0] === 'craft' || r[0] === 'food' || r[0] === 'piece'; }

// 'now' = can make it right here, 'mats' = materials available (needs station/range), null = not ready/unknown.
export function readyOf(r: Req): Ready {
  const av = model.state.avail;
  if (!av) return null;
  if (lockInfo(r)) return null; // the game won't let you make a recipe you haven't unlocked
  if (r[0] === 'piece') {
    const v = av.pieces[r[1]];
    return v ? (v[0] ? 'now' : v[2] ? 'mats' : null) : null;
  }
  if (r[0] === 'craft' || r[0] === 'food') {
    const v = av.items[r[5] || r[1]];
    return v ? (v[0] ? 'now' : v[1] ? 'mats' : null) : null;
  }
  return null;
}

// Locked recipe/piece: materials never picked up, and a station level not yet seen.
export function lockInfo(r: Req): Lock | null {
  // Prefer the unlock data that refreshes everywhere; fall back to the last availability check.
  const kn = model.state.known, av = model.state.avail;
  if (r[0] === 'piece') {
    const v = kn?.pieces?.[r[1]];
    if (v) return v[0] === false ? { missing: v[1] || [] } : null;
    const w = av?.pieces?.[r[1]];
    return w && w[3] === false ? { missing: w[4] || [] } : null;
  }
  if (r[0] === 'craft' || r[0] === 'food') {
    const tok = r[5] || r[1];
    const rc = (model.catalog.recipes[tok] || []).find(craftable);
    const v = kn?.items?.[tok];
    if (v) return v[0] === false ? { missing: v[1] || [], station: rc?.station, level: rc && v[2] < rc.level ? rc.level : 0 } : null;
    const w = av?.items?.[tok];
    if (!w || w[2] !== false) return null;
    return { missing: w[3] || [], station: rc?.station, level: rc && w[4] < rc.level ? rc.level : 0 };
  }
  return null;
}

// Which station (or tool / kind) a requirement is satisfied at, plus a level for sorting.
export function stationOf(r: Req, route?: Route): Station {
  const { catalog, idx } = model;
  const [kind, key, , , , item] = r;
  const tok = item || key;
  if (kind === 'craft' || kind === 'food' || kind === 'pickup') {
    const rc = route === 'cook' ? null : (catalog.recipes[tok] || []).find(craftable);
    if (rc) return { name: rc.station ? name(rc.station) : 'Inventory (no station)', level: rc.station ? rc.level : 0 };
    const c = idx.cookBy[tok]?.[0];
    if (c) return { name: name(c.station), level: 0 };
    const f = idx.fermentBy[tok]?.[0];
    if (f) return { name: name(f.station), level: 0 };
    if (kind === 'pickup' && catalog.drops[tok]?.length) return { name: 'Creature drops', level: 0 };
  }
  if (kind === 'piece') {
    const p = (idx.piecesBy[key] || [])[0];
    if (p) return { name: p.station ? name(p.station) : 'No station needed (' + name(p.tool) + ')', level: 0 };
  }
  if (kind === 'kill') {
    const c = creatureInfo(key);
    const b = c.biomes[0];
    return { name: b || (c.raids.length ? 'Raids & events' : '') || (c.how.startsWith('Summoned') ? 'Summoned' : c.how.startsWith('Hatched') || c.how.startsWith('Bred') ? 'Bred / hatched' : 'Other / unknown'), level: 0, rank: b ? BIOME_RANK[b] : 99 };
  }
  return { name: KIND_LABEL[kind] || 'Other', level: 0 };
}

// Nearby station of that name (from the live scan), for the group header.
export function nearbyStation(stName: string): StationInfo | undefined {
  return (model.state.stations || []).filter((s) => s.name === stName).sort((x, y) => x.dist - y.dist)[0];
}

// Items made at a crafting station AND converted in a cooking-type machine (e.g. Nord Greatsword: Black Forge
// recipe, or Frost Foundry from its cast) get a card for each.
export function routesOf(r: Req): Route[] {
  if (r[0] !== 'craft' && r[0] !== 'food') return [];
  const tok = r[5] || r[1];
  const routes: Route[] = [];
  if ((model.catalog.recipes[tok] || []).some(craftable)) routes.push('recipe');
  if (model.idx.cookBy[tok]) routes.push('cook');
  return routes;
}

// Readiness of one card. Cooking-type machines need no unlock: having the input (carried or in nearby chests) is enough.
export function readyOfX(x: ReqItem): Ready {
  if (x.route !== 'cook') return readyOf(x.r);
  const c = model.idx.cookBy[x.r[5] || x.r[1]]?.[0];
  if (!c || haveCount(c.from) < 1) return null;
  const near = nearbyStation(name(c.station));
  return near && near.dist <= 6 ? 'now' : 'mats';
}
