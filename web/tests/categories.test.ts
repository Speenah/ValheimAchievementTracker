// Item categories and crafting-list order, which recreate My Little UI's craft tabs (CATEGORY_RULES).
// The first matching rule wins, so these mostly pin down the order of overlapping rules.
import { expect, test } from 'vitest';
import { categoryOf, gameOrder } from '../src/lib/categories';
import type { ItemStats, Req } from '../src/lib/types';
import { setCatalog } from './page';

// Game enum numbers, as gameEnums.ts has them (GameEnumTests checks those against the game).
const IT = { Material: 1, Consumable: 2, OneHanded: 3, Bow: 4, Shield: 5, Helmet: 6, Ammo: 9, TwoHanded: 14, Misc: 16, Tool: 19, Trinket: 24 };
const SK = { Swords: 1, Blocking: 6, Bows: 8, BloodMagic: 10, Fishing: 104 };

// ItemStats as the catalog sends it, with harmless defaults.
const item = (o: Partial<ItemStats>): ItemStats => ({ t: IT.Misc, ao: 0, sk: 0, am: '', an: '', dmg: 0, f: [0, 0, 0], se: false, arm: 0, dur: 0, blk: 0, tbb: 0, adr: 0, lsw: 0, ap: null, ...o });

const category = (tok: string) => categoryOf(tok).name;

test('the first matching rule wins', () => {
  setCatalog({
    itemInfo: {
      mead: item({ t: IT.Consumable, f: [30, 40, 0] }),
      stam: item({ t: IT.Consumable, f: [0, 40, 0] }),
      eitr: item({ t: IT.Consumable, f: [0, 0, 60] }),
    },
  });
  expect(category('mead')).toBe('Food › Health food');
  expect(category('stam')).toBe('Food › Stamina food');
  expect(category('eitr')).toBe('Food › Eitr food');
});

test('a material with appended food is food, and a plain one is a material', () => {
  setCatalog({
    itemInfo: {
      // e.g. a fish whose tooltip shows the cooked fish's food
      fish: item({ t: IT.Material, ap: [0, 25, 0] }),
      wood: item({ t: IT.Material }),
      potion: item({ t: IT.Material, se: true }),
    },
  });
  expect(category('fish')).toBe('Food › Stamina food');
  expect(category('wood')).toBe('Tools › Materials');
  expect(category('potion')).toBe('Tools › Consumables');
});

test('armor slots also match through the attach override', () => {
  setCatalog({ itemInfo: { hood: item({ t: IT.Misc, ao: IT.Helmet }), amulet: item({ t: IT.Trinket }) } });
  expect(category('hood')).toBe('Armor › Helmets');
  expect(category('amulet')).toBe('Armor › Trinkets');
});

test('weapons need an attack and damage', () => {
  setCatalog({
    itemInfo: {
      sword: item({ t: IT.OneHanded, sk: SK.Swords, an: 'swing_longsword', dmg: 40 }),
      toy: item({ t: IT.OneHanded, sk: SK.Swords, an: 'swing_longsword', dmg: 0 }),
      staff: item({ sk: SK.BloodMagic, an: 'staff_summon', dmg: 0 }),
    },
  });
  expect(category('sword')).toBe('Melee › Swords');
  expect(category('toy')).toBe('Tools › Misc');
  // Blood magic needs only an attack: summoning staffs do no damage.
  expect(category('staff')).toBe('Magic › Blood magic');
});

test('arrows and bows share a tab, shields need no damage, and rods go to Fishing', () => {
  setCatalog({
    itemInfo: {
      bow: item({ t: IT.Bow, sk: SK.Bows, an: 'bow_fire', dmg: 30 }),
      arrow: item({ t: IT.Ammo, am: '$ammo_arrows', dmg: 22 }),
      shield: item({ t: IT.Shield, sk: SK.Blocking, blk: 20 }),
      rod: item({ t: IT.TwoHanded, sk: SK.Fishing, an: 'fishing' }),
    },
  });
  expect(category('bow')).toBe('Bows › Bows');
  expect(category('arrow')).toBe('Bows › Arrows');
  expect(category('shield')).toBe('Melee › Shields');
  expect(category('rod')).toBe('Tools › Fishing');
});

test('an item with no stats goes to the catch-all tab', () => {
  setCatalog();
  expect(categoryOf('$unknown')).toEqual({ name: 'Tools › Misc', rank: 98 });
});

test('categories are cached per catalog', () => {
  setCatalog({ itemInfo: { x: item({ t: IT.Material }) } });
  expect(category('x')).toBe('Tools › Materials');
  setCatalog({ itemInfo: { x: item({ t: IT.Tool }) } });
  expect(category('x')).toBe('Tools › Tools');
});

test('game order sorts by tab, then by the tab’s stat', () => {
  setCatalog({
    itemInfo: {
      weak: item({ t: IT.OneHanded, sk: SK.Swords, an: 'swing', dmg: 10 }),
      strong: item({ t: IT.OneHanded, sk: SK.Swords, an: 'swing', dmg: 90 }),
      food: item({ t: IT.Consumable, f: [10, 0, 0] }),
      bigFood: item({ t: IT.Consumable, f: [50, 0, 0] }),
      hat: item({ t: IT.Helmet, arm: 4, dur: 100 }),
      sturdyHat: item({ t: IT.Helmet, arm: 4, dur: 400 }),
    },
  });
  const toks = ['weak', 'hat', 'food', 'strong', 'sturdyHat', 'bigFood'];
  const sorted = toks.map((t): Req => ['craft', t, 1, 0, 0, t]).sort(gameOrder).map((r) => r[1]);
  // Food, then armor, then melee; within each, the best first (armor ties go to durability).
  expect(sorted).toEqual(['bigFood', 'food', 'sturdyHat', 'hat', 'strong', 'weak']);
});
