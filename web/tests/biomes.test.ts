// Where the page says a creature lives and where a requirement can be progressed (the By-biome list).
// The rules are in AGENTS.md under "Game rules the code depends on".
import { describe, expect, test } from 'vitest';
import { biomeGroupOf, creatureInfo, reqBiomes } from '../src/lib/biomes';
import { CREATURE_OVERRIDES, FISH_FALLBACK, LOCATION_SPAWNS, STAT_BIOMES } from '../src/lib/tables';
import type { CreatureRow, Req } from '../src/lib/types';
import { reqCard } from '../src/render/detail';
import { addEntries, setCatalog, setState } from './page';

// Heightmap.Biome flags.
const MEADOWS = 1, SWAMP = 2, MOUNTAINS = 4, FOREST = 8, PLAINS = 16, MISTLANDS = 512, ALL = 895;

const row = (tok: string, prefab: string, nat: number, raid = 0, boss = false, raids: string[] = []): CreatureRow => [tok, prefab, nat, raid, boss, raids];
const req = (kind: Req[0], key: string, item: string | null = null): Req => [kind, key, 1, 0, 0, item];

describe('creature biomes', () => {
  test('combine every prefab of the token, in progression order', () => {
    setCatalog({ creatures: { A: row('$t_wolf', 'A', MOUNTAINS), B: row('$t_wolf', 'B', MEADOWS | FOREST) } });
    const c = creatureInfo('$t_wolf');
    expect(c.biomes).toEqual(['Meadows', 'Black Forest', 'Mountains']);
    expect(c.prefabs).toEqual(['A', 'B']);
    expect(c.known).toBe(true);
  });

  test('location and dungeon spawns add to world spawns', () => {
    addEntries(LOCATION_SPAWNS, { '$t_draugr': ['Meadows'] });
    setCatalog({ creatures: { D: row('$t_draugr', 'D', SWAMP) } });
    expect(creatureInfo('$t_draugr').biomes).toEqual(['Meadows', 'Swamp']);
  });

  test("a creature that only spawns in a location still gets that location's biome", () => {
    addEntries(LOCATION_SPAWNS, { '$t_bat': ['Mountains'] });
    setCatalog({ creatures: { Bat: row('$t_bat', 'Bat', 0) } });
    expect(creatureInfo('$t_bat').biomes).toEqual(['Mountains']);
  });

  test('overrides fill in only when there is no spawn', () => {
    addEntries(CREATURE_OVERRIDES, { '$t_boss': { b: ['Plains'], how: 'Boss altar' } });
    setCatalog({ creatures: { K: row('$t_boss', 'K', 0, 0, true) } });
    expect(creatureInfo('$t_boss')).toMatchObject({ biomes: ['Plains'], how: 'Boss altar', boss: true });
    setCatalog({ creatures: { K: row('$t_boss', 'K', SWAMP, 0, true) } });
    // The hint is kept either way.
    expect(creatureInfo('$t_boss')).toMatchObject({ biomes: ['Swamp'], how: 'Boss altar' });
  });

  test('raids only count for creatures with no regular spawn, except Hildir quests', () => {
    setCatalog({
      creatures: {
        Sk: row('$t_skeleton', 'Sk', FOREST, ALL, false, ['army_bonemass', 'hildirboss1']),
        Rd: row('$t_raider', 'Rd', 0, ALL, false, ['army_goblin']),
      },
    });
    expect(creatureInfo('$t_skeleton').raids).toEqual(["Hildir's quest: Smouldering Tomb"]);
    // Raids are flagged for every biome, so they add no biomes, only names.
    // No EVENT_NAMES entry: the id, humanized.
    expect(creatureInfo('$t_raider')).toMatchObject({ biomes: [], raids: ['Army goblin raid'], known: false });
  });

  test('an unknown creature has nothing', () => {
    setCatalog();
    expect(creatureInfo('$t_nothing')).toEqual({ biomes: [], raids: [], boss: false, how: '', known: false, prefabs: [] });
  });
});

describe('requirement biomes', () => {
  test('kills use the creature biomes', () => {
    setCatalog({ creatures: { S: row('$t_seeker', 'S', MISTLANDS) } });
    expect(reqBiomes(req('kill', '$t_seeker'))).toEqual(['Mistlands']);
  });

  test('stats use STAT_BIOMES, then tree biomes, else anywhere', () => {
    addEntries(STAT_BIOMES, { TestStat: ['Ocean'] });
    setCatalog({ treeBiomes: { Birch: MEADOWS | PLAINS } });
    expect(reqBiomes(req('stat', 'TestStat'))).toEqual(['Ocean']);
    expect(reqBiomes(req('stat', 'Birch'))).toEqual(['Meadows', 'Plains']);
    expect(reqBiomes(req('stat', 'Jumps'))).toEqual([]);
  });

  test('pickables use fish biomes, then FISH_FALLBACK', () => {
    addEntries(FISH_FALLBACK, { '$t_fish2': ['Mountains'] });
    setCatalog({ fishBiomes: { '$t_fish1': SWAMP } });
    // The item token wins over the key, which for pickables is a prefab name.
    expect(reqBiomes(req('pickable', 'Fish1', '$t_fish1'))).toEqual(['Swamp']);
    expect(reqBiomes(req('pickable', 'Fish2', '$t_fish2'))).toEqual(['Mountains']);
    expect(reqBiomes(req('pickable', 'Mushroom', '$t_mushroom'))).toEqual([]);
  });

  test('pickups of an item you can make are anywhere, even if creatures drop it', () => {
    setCatalog({
      creatures: { Troll: row('$t_troll', 'Troll', FOREST) },
      drops: { '$t_bar': ['$t_troll'] },
      recipes: { '$t_bar': [{ station: '$piece_forge', level: 1, enabled: true, upgradeOnly: false, mats: [] }] },
    });
    expect(reqBiomes(req('pickup', '$t_bar', '$t_bar'))).toEqual([]);
  });

  test("pickups use their droppers' biomes, in progression order", () => {
    setCatalog({
      creatures: { Neck: row('$t_neck', 'Neck', MEADOWS), Troll: row('$t_troll', 'Troll', FOREST) },
      drops: { '$t_hide': ['$t_troll', '$t_neck'] }, // item token -> tokens of the creatures that drop it
    });
    expect(reqBiomes(req('pickup', '$t_hide', '$t_hide'))).toEqual(['Meadows', 'Black Forest']);
  });

  test('one biome is its own group, several are Multiple biomes, none is Anywhere', () => {
    expect(biomeGroupOf(['Swamp'])).toBe('Swamp');
    expect(biomeGroupOf(['Swamp', 'Plains'])).toBe('Multiple biomes');
    expect(biomeGroupOf([])).toBe('Anywhere');
  });
});

test('fish cards show the bait after the biome, likeliest first, ticking bait you carry and marking bait in chests; other cards show none', () => {
  setCatalog({
    fishBiomes: { '$t_fish1': SWAMP },
    fishBaits: { '$t_fish1': ['$t_bait_swamp', '$t_bait', '$t_bait_cold'] },
    names: { '$t_fish1': 'Trollfish', '$t_bait_swamp': 'Stingy fishing bait', '$t_bait': 'Fishing bait', '$t_bait_cold': 'Cold fishing bait' },
  });
  // Fishing bait is both carried and in a chest: carrying wins.
  setState({ inv: { '$t_bait': 20 }, avail: { chestInv: { '$t_bait': 5, '$t_bait_cold': 10 } }, chestDist: { '$t_bait_cold': 12 } });
  const chips = (r: Req) => {
    const html = reqCard({ i: 0, diff: 'Any', biomes: [reqBiomes(r)] }, { r, i: 0, have: 0, ok: false });
    return [...html.matchAll(/<span class="biome( [^"]*)?"[^>]*>([^<]*)</g)].map((m) => (m[1] || '') + ': ' + m[2]);
  };
  expect(chips(req('pickable', 'Fish1', '$t_fish1'))).toEqual(
    [': Swamp', ' bait: Stingy fishing bait', ' bait have: ✓ Fishing bait', ' bait chest: Cold fishing bait · in a nearby chest, 12 m']);
  expect(chips(req('pickable', 'Mushroom', '$t_mushroom'))).toEqual([]);
});
