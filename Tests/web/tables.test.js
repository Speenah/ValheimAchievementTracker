// The hand-maintained tables in app.js: a typo in a biome name drops that biome without any error.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./harness');

const page = loadApp();
const biomes = new Set(page.run('BIOMES.map(([, n]) => n)'));

function assertBiomes(table, list, where) {
  for (const b of list) assert.ok(biomes.has(b), `${table}: '${b}' (${where}) is not a biome in BIOMES`);
}

test('CREATURE_OVERRIDES uses known biomes and has a hint for every creature', () => {
  for (const [tok, o] of Object.entries(page.run('CREATURE_OVERRIDES'))) {
    assert.ok(tok.startsWith('$'), `CREATURE_OVERRIDES: '${tok}' is not a token`);
    assert.ok(Array.isArray(o.b), `CREATURE_OVERRIDES: '${tok}' has no biome list`);
    assertBiomes('CREATURE_OVERRIDES', o.b, tok);
    assert.equal(typeof o.how, 'string', `CREATURE_OVERRIDES: '${tok}' has no 'how'`);
  }
});

test('LOCATION_SPAWNS uses known biomes', () => {
  for (const [tok, list] of Object.entries(page.run('LOCATION_SPAWNS'))) {
    assert.ok(tok.startsWith('$'), `LOCATION_SPAWNS: '${tok}' is not a token`);
    assert.ok(list.length > 0, `LOCATION_SPAWNS: '${tok}' has no biomes`);
    assertBiomes('LOCATION_SPAWNS', list, tok);
  }
});

test('STAT_BIOMES and FISH_FALLBACK use known biomes', () => {
  for (const [stat, list] of Object.entries(page.run('STAT_BIOMES'))) assertBiomes('STAT_BIOMES', list, stat);
  for (const [tok, list] of Object.entries(page.run('FISH_FALLBACK'))) assertBiomes('FISH_FALLBACK', list, tok);
});

test('BIOME_DESC describes only biome groups', () => {
  const groups = new Set(page.run('BIOME_GROUPS'));
  for (const g of Object.keys(page.run('BIOME_DESC'))) assert.ok(groups.has(g), `BIOME_DESC: '${g}' is not a biome group`);
});

test('CATEGORY_RULES are well formed and every category has a rank', () => {
  const ranks = page.run('CATEGORY_RANK');
  for (const [cat, sub, testFn, sort] of page.run('CATEGORY_RULES')) {
    assert.equal(typeof cat, 'string');
    assert.equal(typeof sub, 'string');
    assert.equal(typeof testFn, 'function', `${cat} › ${sub} has no test`);
    assert.equal(typeof sort, 'function', `${cat} › ${sub} has no sort`);
    assert.ok((cat + ' › ' + sub) in ranks);
  }
});
