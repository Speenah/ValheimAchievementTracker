// The page reads the module's compact rows by position. Tests/fixtures/rows.json is what the module writes
// (RowsFixtureTests checks that side); these tests feed the same rows to app.js and check what it reads from them.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp, plain } = require('./harness');

const rows = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'rows.json'), 'utf8'));
const used = new Set();
const row = (name) => { used.add(name); assert.ok(rows[name], `rows.json has no '${name}'`); return rows[name]; };

const SWORD = '$item_sword_iron', TROLL = '$enemy_troll';

function page(state = {}) {
  const p = loadApp();
  const recipe = { station: '$piece_forge', level: 2, upgrader: false, amount: 1, enabled: true, upgradeOnly: false, oneOf: false,
    mats: [row('material'), row('upgradeMaterial')] };
  p.setCatalog({
    achievements: [{ id: 'a', name: 'A', desc: '', reqs: [row('requirement'), row('killRequirement')] }],
    recipes: { [SWORD]: [recipe] },
    creatures: { Troll: row('creature') },
    cook: [row('cook')], ferment: [row('ferment')], smelt: [row('smelt')],
    names: { [SWORD]: 'Iron sword', [TROLL]: 'Troll' },
  });
  p.setState({ ach: [row('achievement')], ...state });
  return p;
}

test('requirement rows: kind, key, need, operator, kill modifier, item token', () => {
  const p = page();
  assert.equal(p.run('reqTitle(idx.achs[0].reqs[0])'), 'Iron sword'); // named by the item token, not the key
  assert.equal(p.run('reqTitle(idx.achs[0].reqs[1])'), 'Troll (ranged)');
  assert.equal(p.run('idx.achs[0].cat'), 'Crafting');
});

test('achievement state rows: unlocked, values by requirement, raw values', () => {
  const p = page();
  // Values [1, 1.5] against needs [2, 3]: nothing met yet.
  assert.deepEqual(plain(p.run('progressOf(idx.achs[0])')), { done: 0, total: 2, frac: 0, label: '0/2', unlocked: false });
  const reqs = plain(p.run('biomeReqs().map((x) => [x.have, x.raw ?? null])'));
  assert.deepEqual(reqs, [[1, null], [1.5, 2.5]]);
});

test('material rows: token, amount, upgrade-only flag', () => {
  const p = page();
  assert.deepEqual(plain(p.run('craftMats(catalog.recipes[__t][0])', { __t: SWORD })), [['$item_iron', 20, 0]]);
});

test('creature rows: token, prefab, natural biomes, raid biomes, boss, raid names', () => {
  const c = plain(page().run('creatureInfo(__t)', { __t: TROLL }));
  assert.deepEqual(c.biomes, ['Black Forest']);
  assert.deepEqual(c.prefabs, ['Troll']);
  assert.equal(c.boss, false);
  assert.deepEqual(c.raids, ["Hildir's quest: Smouldering Tomb"]);
});

test('conversion rows: out, station, in, then per kind', () => {
  const p = page();
  assert.deepEqual(plain(p.run("idx.cookBy['$item_cookedmeat']")),
    [{ station: '$piece_cookingstation', from: '$item_meat', secs: 25, fuel: false, prefab: 'piece_cookingstation' }]);
  assert.deepEqual(plain(p.run("idx.fermentBy['$item_mead_hp_minor']")),
    [{ station: '$piece_fermenter', from: '$item_mead_base_hp_minor', produced: 6 }]);
  assert.deepEqual(plain(p.run("idx.smeltBy['$item_copper']")), [{ station: '$piece_smelter', from: '$item_copperore' }]);
});

test('avail item rows: can craft now, materials, known, undiscovered, station level known', () => {
  const p = page({ avail: { items: { [SWORD]: row('availItem') }, pieces: {} } });
  // Materials there, but not at the forge.
  assert.equal(p.run('readyOf(idx.achs[0].reqs[0])'), 'mats');
  assert.equal(p.run('lockInfo(idx.achs[0].reqs[0])'), null);
});

test('avail piece rows: can build now, station in range, materials, known, undiscovered', () => {
  const p = page({ avail: { items: {}, pieces: { '$piece_bench': row('availPiece') } } });
  const r = ['piece', '$piece_bench', 1, 0, 0, null];
  assert.deepEqual(plain(p.run('lockInfo(__r)', { __r: r })), { missing: ['$item_stone'] });
});

test('known rows: known, undiscovered, station level known', () => {
  const p = page({ known: { items: { [SWORD]: row('knownItem') }, pieces: { '$piece_bench': row('knownPiece') } } });
  // The recipe needs forge level 2; the player has seen level 1.
  assert.deepEqual(plain(p.run('lockInfo(idx.achs[0].reqs[0])')), { missing: ['$item_iron'], station: '$piece_forge', level: 2 });
  assert.equal(p.run("lockInfo(['piece', '$piece_bench', 1, 0, 0, null])"), null);
});

test('slot rows: item prefab, status, display name', () => {
  const p = page({ stations: [{ type: 'cook', name: 'Cooking station', prefab: 'piece_cookingstation', dist: 2, owner: true, ownerName: 'you', slots: [row('slot')] }] });
  p.run('renderStations()');
  assert.match(p.run("$('stations').innerHTML"), /<span class="slot s1">Serpent meat ready<\/span>/);
});

test('every row in rows.json is checked here', () => {
  for (const name of Object.keys(rows)) assert.ok(used.has(name), `rows.json has '${name}', but no test here reads it`);
});
