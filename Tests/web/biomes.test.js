// Where the page says a creature lives and where a requirement can be progressed (the By-biome list).
// The rules are in AGENTS.md under "Game rules the code depends on".
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, plain } = require('./harness');

// Heightmap.Biome flags.
const MEADOWS = 1, SWAMP = 2, MOUNTAINS = 4, FOREST = 8, PLAINS = 16, MISTLANDS = 512, ALL = 895;

// A creature row as the catalog sends it: [token, prefab, naturalBiomes, raidBiomes, isBoss, [raid event names]].
const row = (tok, prefab, nat, raid = 0, boss = false, raids = []) => [tok, prefab, nat, raid, boss, raids];

function pageWith(catalog, tables = {}) {
  const page = loadApp();
  // Test-only entries, so the rules are checked independently of the real table contents.
  page.run('Object.assign(LOCATION_SPAWNS, __loc); Object.assign(CREATURE_OVERRIDES, __over);',
    { __loc: tables.locationSpawns || {}, __over: tables.overrides || {} });
  page.setCatalog(catalog);
  return page;
}

const info = (page, tok) => plain(page.run('creatureInfo(__tok)', { __tok: tok }));
const biomesOf = (page, r) => plain(page.run('reqBiomes(__r)', { __r: r }));

test('creature biomes combine every prefab of the token, in progression order', () => {
  const page = pageWith({ creatures: { A: row('$t_wolf', 'A', MOUNTAINS), B: row('$t_wolf', 'B', MEADOWS | FOREST) } });
  const c = info(page, '$t_wolf');
  assert.deepEqual(c.biomes, ['Meadows', 'Black Forest', 'Mountains']);
  assert.deepEqual(c.prefabs, ['A', 'B']);
  assert.equal(c.known, true);
});

test('location and dungeon spawns add to world spawns', () => {
  const page = pageWith({ creatures: { D: row('$t_draugr', 'D', SWAMP) } }, { locationSpawns: { '$t_draugr': ['Meadows'] } });
  assert.deepEqual(info(page, '$t_draugr').biomes, ['Meadows', 'Swamp']);
});

test("a creature that only spawns in a location still gets that location's biome", () => {
  const page = pageWith({ creatures: { Bat: row('$t_bat', 'Bat', 0) } }, { locationSpawns: { '$t_bat': ['Mountains'] } });
  assert.deepEqual(info(page, '$t_bat').biomes, ['Mountains']);
});

test('overrides fill in only when there is no spawn', () => {
  const overrides = { '$t_boss': { b: ['Plains'], how: 'Boss altar' } };
  const none = pageWith({ creatures: { K: row('$t_boss', 'K', 0, 0, true) } }, { overrides });
  const c = info(none, '$t_boss');
  assert.deepEqual(c.biomes, ['Plains']);
  assert.equal(c.how, 'Boss altar');
  assert.equal(c.boss, true);
  const spawns = pageWith({ creatures: { K: row('$t_boss', 'K', SWAMP, 0, true) } }, { overrides });
  assert.deepEqual(info(spawns, '$t_boss').biomes, ['Swamp']);
  // The hint is kept either way.
  assert.equal(info(spawns, '$t_boss').how, 'Boss altar');
});

test('raids only count for creatures with no regular spawn, except Hildir quests', () => {
  const page = pageWith({
    creatures: {
      Sk: row('$t_skeleton', 'Sk', FOREST, ALL, false, ['army_bonemass', 'hildirboss1']),
      Rd: row('$t_raider', 'Rd', 0, ALL, false, ['army_goblin']),
    },
  });
  assert.deepEqual(info(page, '$t_skeleton').raids, ["Hildir's quest: Smouldering Tomb"]);
  const raider = info(page, '$t_raider');
  // Raids are flagged for every biome, so they add no biomes, only names.
  assert.deepEqual(raider.biomes, []);
  assert.deepEqual(raider.raids, ['Army goblin raid']); // no EVENT_NAMES entry: the id, humanized
  assert.equal(raider.known, false);
});

test('an unknown creature has nothing', () => {
  assert.deepEqual(info(pageWith({}), '$t_nothing'), { biomes: [], raids: [], boss: false, how: '', known: false, prefabs: [] });
});

test('kill requirements use the creature biomes', () => {
  const page = pageWith({ creatures: { S: row('$t_seeker', 'S', MISTLANDS) } });
  assert.deepEqual(biomesOf(page, ['kill', '$t_seeker', 1, 0, 0, null]), ['Mistlands']);
});

test('stat requirements use STAT_BIOMES, then tree biomes, else anywhere', () => {
  const page = pageWith({ treeBiomes: { Birch: MEADOWS | PLAINS } });
  page.run("STAT_BIOMES.TestStat = ['Ocean'];");
  assert.deepEqual(biomesOf(page, ['stat', 'TestStat', 1, 0, 0, null]), ['Ocean']);
  assert.deepEqual(biomesOf(page, ['stat', 'Birch', 1, 0, 0, null]), ['Meadows', 'Plains']);
  assert.deepEqual(biomesOf(page, ['stat', 'Jumps', 1, 0, 0, null]), []);
});

test('pickable requirements use fish biomes, then FISH_FALLBACK', () => {
  const page = pageWith({ fishBiomes: { '$t_fish1': SWAMP } });
  page.run("FISH_FALLBACK['$t_fish2'] = ['Mountains'];");
  // The item token (position 5) wins over the key, which for pickables is a prefab name.
  assert.deepEqual(biomesOf(page, ['pickable', 'Fish1', 1, 0, 0, '$t_fish1']), ['Swamp']);
  assert.deepEqual(biomesOf(page, ['pickable', 'Fish2', 1, 0, 0, '$t_fish2']), ['Mountains']);
  assert.deepEqual(biomesOf(page, ['pickable', 'Mushroom', 1, 0, 0, '$t_mushroom']), []);
});

test('fish cards show the bait after the biome, likeliest first, ticking bait you carry and marking bait in chests; other cards show none', () => {
  const page = pageWith({
    fishBiomes: { '$t_fish1': SWAMP },
    fishBaits: { '$t_fish1': ['$t_bait_swamp', '$t_bait', '$t_bait_cold'] },
    names: { '$t_fish1': 'Trollfish', '$t_bait_swamp': 'Stingy fishing bait', '$t_bait': 'Fishing bait', '$t_bait_cold': 'Cold fishing bait' },
  });
  // Fishing bait is both carried and in a chest: carrying wins.
  page.setState({ inv: { '$t_bait': 20 }, avail: { chestInv: { '$t_bait': 5, '$t_bait_cold': 10 } }, chestDist: { '$t_bait_cold': 12 } });
  const card = (r) => page.run('reqCard({ i: 0, diff: "Any", biomes: [reqBiomes(__r)] }, { r: __r, i: 0, have: 0, ok: false })', { __r: r });
  const chips = (html) => [...html.matchAll(/<span class="biome( [^"]*)?"[^>]*>([^<]*)</g)].map((m) => (m[1] || '') + ': ' + m[2]);
  assert.deepEqual(chips(card(['pickable', 'Fish1', 1, 0, 0, '$t_fish1'])),
    [': Swamp', ' bait: Stingy fishing bait', ' bait have: ✓ Fishing bait', ' bait chest: Cold fishing bait · in a nearby chest, 12 m']);
  assert.deepEqual(chips(card(['pickable', 'Mushroom', 1, 0, 0, '$t_mushroom'])), []);
});

test('pickup requirements for an item you can make are anywhere, even if creatures drop it', () => {
  const page = pageWith({
    creatures: { Troll: row('$t_troll', 'Troll', FOREST) },
    drops: { '$t_bar': ['$t_troll'] },
    recipes: { '$t_bar': [{ station: '$piece_forge', level: 1, enabled: true, upgradeOnly: false, mats: [] }] },
  });
  assert.deepEqual(biomesOf(page, ['pickup', '$t_bar', 1, 0, 0, '$t_bar']), []);
});

test("pickup requirements use their droppers' biomes, in progression order", () => {
  const page = pageWith({
    creatures: { Neck: row('$t_neck', 'Neck', MEADOWS), Troll: row('$t_troll', 'Troll', FOREST) },
    drops: { '$t_hide': ['$t_troll', '$t_neck'] }, // item token -> tokens of the creatures that drop it
  });
  assert.deepEqual(biomesOf(page, ['pickup', '$t_hide', 1, 0, 0, '$t_hide']), ['Meadows', 'Black Forest']);
});

test('one biome is its own group, several are Multiple biomes, none is Anywhere', () => {
  const page = loadApp();
  const group = (bs) => page.run('biomeGroupOf(__bs)', { __bs: bs });
  assert.equal(group(['Swamp']), 'Swamp');
  assert.equal(group(['Swamp', 'Plains']), 'Multiple biomes');
  assert.equal(group([]), 'Anywhere');
});
