// Item categories and crafting-list order, which recreate My Little UI's craft tabs (CATEGORY_RULES in app.js).
// The first matching rule wins, so these mostly pin down the order of overlapping rules.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, plain } = require('./harness');

// Game enum numbers, as app.js's IT and SK have them (GameEnumTests checks those against the game).
const IT = { Material: 1, Consumable: 2, OneHanded: 3, Bow: 4, Shield: 5, Helmet: 6, Ammo: 9, TwoHanded: 14, Misc: 16, Tool: 19, Trinket: 24 };
const SK = { Swords: 1, Blocking: 6, Bows: 8, BloodMagic: 10, Fishing: 104 };

// ItemStats as the catalog sends it, with harmless defaults.
const item = (o) => ({ t: IT.Misc, ao: 0, sk: 0, am: '', an: '', dmg: 0, f: [0, 0, 0], se: false, arm: 0, dur: 0, blk: 0, tbb: 0, adr: 0, lsw: 0, ap: null, ...o });

function pageWith(itemInfo) {
  const page = loadApp();
  page.setCatalog({ itemInfo });
  return page;
}

const category = (page, tok) => page.run('categoryOf(__tok).name', { __tok: tok });

test('the first matching rule wins', () => {
  const page = pageWith({
    mead: item({ t: IT.Consumable, f: [30, 40, 0] }),
    stam: item({ t: IT.Consumable, f: [0, 40, 0] }),
    eitr: item({ t: IT.Consumable, f: [0, 0, 60] }),
  });
  assert.equal(category(page, 'mead'), 'Food › Health food');
  assert.equal(category(page, 'stam'), 'Food › Stamina food');
  assert.equal(category(page, 'eitr'), 'Food › Eitr food');
});

test('a material with appended food is food, and a plain one is a material', () => {
  const page = pageWith({
    // e.g. a fish whose tooltip shows the cooked fish's food
    fish: item({ t: IT.Material, ap: [0, 25, 0] }),
    wood: item({ t: IT.Material }),
    potion: item({ t: IT.Material, se: true }),
  });
  assert.equal(category(page, 'fish'), 'Food › Stamina food');
  assert.equal(category(page, 'wood'), 'Tools › Materials');
  assert.equal(category(page, 'potion'), 'Tools › Consumables');
});

test('armor slots also match through the attach override', () => {
  const page = pageWith({ hood: item({ t: IT.Misc, ao: IT.Helmet }), amulet: item({ t: IT.Trinket }) });
  assert.equal(category(page, 'hood'), 'Armor › Helmets');
  assert.equal(category(page, 'amulet'), 'Armor › Trinkets');
});

test('weapons need an attack and damage', () => {
  const page = pageWith({
    sword: item({ t: IT.OneHanded, sk: SK.Swords, an: 'swing_longsword', dmg: 40 }),
    toy: item({ t: IT.OneHanded, sk: SK.Swords, an: 'swing_longsword', dmg: 0 }),
    staff: item({ sk: SK.BloodMagic, an: 'staff_summon', dmg: 0 }),
  });
  assert.equal(category(page, 'sword'), 'Melee › Swords');
  assert.equal(category(page, 'toy'), 'Tools › Misc');
  // Blood magic needs only an attack: summoning staffs do no damage.
  assert.equal(category(page, 'staff'), 'Magic › Blood magic');
});

test('arrows and bows share a tab, shields need no damage, and rods go to Fishing', () => {
  const page = pageWith({
    bow: item({ t: IT.Bow, sk: SK.Bows, an: 'bow_fire', dmg: 30 }),
    arrow: item({ t: IT.Ammo, am: '$ammo_arrows', dmg: 22 }),
    shield: item({ t: IT.Shield, sk: SK.Blocking, blk: 20 }),
    rod: item({ t: IT.TwoHanded, sk: SK.Fishing, an: 'fishing' }),
  });
  assert.equal(category(page, 'bow'), 'Bows › Bows');
  assert.equal(category(page, 'arrow'), 'Bows › Arrows');
  assert.equal(category(page, 'shield'), 'Melee › Shields');
  assert.equal(category(page, 'rod'), 'Tools › Fishing');
});

test('an item with no stats goes to the catch-all tab', () => {
  const page = pageWith({});
  assert.deepEqual(plain(page.run("categoryOf('$unknown')")), { name: 'Tools › Misc', rank: 98 });
});

test('categoryOf is cached per catalog', () => {
  const page = pageWith({ x: item({ t: IT.Material }) });
  assert.equal(category(page, 'x'), 'Tools › Materials');
  page.setCatalog({ itemInfo: { x: item({ t: IT.Tool }) } });
  assert.equal(category(page, 'x'), 'Tools › Tools');
});

test('game order sorts by tab, then by the tab’s stat', () => {
  const page = pageWith({
    weak: item({ t: IT.OneHanded, sk: SK.Swords, an: 'swing', dmg: 10 }),
    strong: item({ t: IT.OneHanded, sk: SK.Swords, an: 'swing', dmg: 90 }),
    food: item({ t: IT.Consumable, f: [10, 0, 0] }),
    bigFood: item({ t: IT.Consumable, f: [50, 0, 0] }),
    hat: item({ t: IT.Helmet, arm: 4, dur: 100 }),
    sturdyHat: item({ t: IT.Helmet, arm: 4, dur: 400 }),
  });
  const toks = ['weak', 'hat', 'food', 'strong', 'sturdyHat', 'bigFood'];
  const sorted = plain(page.run("__toks.map((t) => ['craft', t, 1, 0, 0, t]).sort(gameOrder).map((r) => r[1])", { __toks: toks }));
  // Food, then armor, then melee; within each, the best first (armor ties go to durability).
  assert.deepEqual(sorted, ['bigFood', 'food', 'sturdyHat', 'hat', 'strong', 'weak']);
});
