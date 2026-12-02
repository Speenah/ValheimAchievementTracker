// Where a creature lives and where a requirement can be progressed. The rules are in AGENTS.md.
import { BIOMES } from './gameEnums';
import { humanize } from './format';
import { model } from './model.svelte';
import { canMake } from './crafting';
import { CREATURE_OVERRIDES, EVENT_NAMES, FISH_FALLBACK, LOCATION_SPAWNS, STAT_BIOMES } from './tables';
import type { Req } from './types';

export const BIOME_RANK: Record<string, number> = Object.fromEntries(BIOMES.map(([, n], i) => [n, i]));
export const MULTI_BIOME = 'Multiple biomes', ANY_BIOME = 'Anywhere';
export const BIOME_GROUPS = [...BIOMES.map(([, n]) => n), MULTI_BIOME, ANY_BIOME];

export const flagNames = (f: number): string[] => BIOMES.filter(([b]) => f & b).map(([, n]) => n);

export interface CreatureInfo {
  biomes: string[];
  raids: string[];
  boss: boolean;
  how: string;
  known: boolean;
  prefabs: string[];
}

// Biomes a requirement can be progressed in ([] = anywhere / not biome-specific).
export function reqBiomes(r: Req): string[] {
  const [kind, key, , , , item] = r;
  const { catalog } = model;
  const tok = item || key;
  if (kind === 'kill') return creatureInfo(key).biomes;
  if (kind === 'stat') return STAT_BIOMES[key] || (catalog.treeBiomes?.[key] ? flagNames(catalog.treeBiomes[key]) : []);
  if (kind === 'pickable') return catalog.fishBiomes?.[tok] ? flagNames(catalog.fishBiomes[tok]) : FISH_FALLBACK[tok] || [];
  if (kind === 'pickup') {
    if (canMake(tok)) return [];
    const s = new Set<string>();
    for (const c of catalog.drops[tok] || []) for (const b of creatureInfo(c).biomes) s.add(b);
    return BIOMES.map(([, n]) => n).filter((n) => s.has(n));
  }
  return [];
}

export const BIOME_DESC: Record<string, string> = {
  [MULTI_BIOME]: 'Progress you can make in more than one biome. The chips on each card show where.',
  [ANY_BIOME]: 'Crafting, building, eating and stats you can progress anywhere.',
};

export function biomeGroupOf(bs: string[]): string { return bs.length === 1 ? bs[0] : bs.length ? MULTI_BIOME : ANY_BIOME; }

// Natural, location and dungeon spawns and raids from game data, then overrides.
export function creatureInfo(tok: string): CreatureInfo {
  let nat = 0, boss = false;
  const raids = new Set<string>(), prefabs: string[] = [];
  for (const [pf, v] of Object.entries(model.catalog.creatures || {})) {
    if (v[0] !== tok) continue;
    prefabs.push(pf); nat |= v[2]; boss ||= v[4];
    for (const r of v[5]) raids.add(r);
  }
  const o = CREATURE_OVERRIDES[tok];
  // Raid events are flagged for every biome (they happen at your base), so only their names are useful.
  const spawn = new Set([...flagNames(nat), ...(LOCATION_SPAWNS[tok] || [])]);
  const biomes = spawn.size ? BIOMES.map(([, n]) => n).filter((n) => spawn.has(n)) : o ? o.b : [];
  // A creature with a regular spawn isn't a raid creature, so only Hildir's quest events stay listed for it.
  const evs = [...raids].filter((r) => !biomes.length || r.startsWith('hildir'));
  return { biomes, raids: evs.map(eventName), boss, how: o?.how || '', known: !!(biomes.length || o), prefabs };
}

export function eventName(id: string): string { return EVENT_NAMES[id] || humanize(id) + ' raid'; }
