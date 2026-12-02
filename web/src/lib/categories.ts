// Item categories and crafting-list order: the same rules and order as My Little UI's crafting tabs, built from game item data.
import { IT, SK } from './gameEnums';
import { model } from './model.svelte';
import type { ItemStats, Req } from './types';

type Sort = (a: ItemStats, b: ItemStats) => number;
export type CategoryRule = [category: string, sub: string, test: (i: ItemStats) => boolean, sort: Sort];
export interface Category { name: string; rank: number; sort?: Sort }

const isType = (i: ItemStats, t: number) => i.t === t || i.ao === t;
const weapon = (i: ItemStats, sk: number) => i.sk === sk && i.an !== '' && i.dmg > 0;
const hasFood = (i: ItemStats, k: number) => (i.t === IT.Consumable && i.f[k] > 0) || (i.t === IT.Material && !!i.ap && i.ap[k] > 0);
// In-tab order of the crafting list (My Little UI's sorts): best stat first, ties by name.
const byFood = (k: number): Sort => (a, b) => ((b.ap ? b.ap[k] : b.f[k]) - (a.ap ? a.ap[k] : a.f[k]));
const byArmor: Sort = (a, b) => (b.arm - a.arm) || (b.dur - a.dur);
const byAdrenaline: Sort = (a, b) => b.adr - a.adr;
const byShield: Sort = (a, b) => (b.blk - a.blk) || (b.tbb - a.tbb);
const byDamage: Sort = (a, b) => b.dmg - a.dmg;
const byDefault: Sort = (a, b) => (a.lsw - b.lsw) || (b.t - a.t); // recipe list weight, then item type

export const CATEGORY_RULES: CategoryRule[] = [
  ['Food', 'Health food', (i) => hasFood(i, 0), byFood(0)],
  ['Food', 'Stamina food', (i) => hasFood(i, 1), byFood(1)],
  ['Food', 'Eitr food', (i) => hasFood(i, 2), byFood(2)],
  ['Armor', 'Helmets', (i) => isType(i, IT.Helmet), byArmor],
  ['Armor', 'Chest', (i) => isType(i, IT.Chest), byArmor],
  ['Armor', 'Legs', (i) => isType(i, IT.Legs), byArmor],
  ['Armor', 'Capes', (i) => isType(i, IT.Shoulder), byArmor],
  ['Armor', 'Utility', (i) => isType(i, IT.Utility), byArmor],
  ['Armor', 'Trinkets', (i) => isType(i, IT.Trinket), byAdrenaline],
  ['Melee', 'Swords', (i) => weapon(i, SK.Swords), byDamage],
  ['Melee', 'Knives', (i) => weapon(i, SK.Knives), byDamage],
  ['Melee', 'Clubs', (i) => weapon(i, SK.Clubs), byDamage],
  ['Melee', 'Polearms', (i) => weapon(i, SK.Polearms), byDamage],
  ['Melee', 'Spears', (i) => weapon(i, SK.Spears), byDamage],
  ['Melee', 'Axes', (i) => weapon(i, SK.Axes), byDamage],
  ['Melee', 'Fists', (i) => weapon(i, SK.Unarmed), byDamage],
  ['Melee', 'Pickaxes', (i) => weapon(i, SK.Pickaxes), byDamage],
  ['Melee', 'Shields', (i) => i.sk === SK.Blocking, byShield],
  ['Bows', 'Bows', (i) => weapon(i, SK.Bows), byDamage],
  ['Bows', 'Arrows', (i) => i.an === '' && i.am === '$ammo_arrows' && i.dmg > 0, byDamage],
  ['Crossbows', 'Crossbows', (i) => weapon(i, SK.Crossbows), byDamage],
  ['Crossbows', 'Bolts', (i) => i.an === '' && i.am === '$ammo_bolts' && i.dmg > 0, byDamage],
  ['Magic', 'Elemental magic', (i) => weapon(i, SK.ElementalMagic), byDamage],
  ['Magic', 'Blood magic', (i) => i.sk === SK.BloodMagic && i.an !== '', byDefault],
  ['Tools', 'Tools', (i) => i.t === IT.Tool || i.an === 'throw_bomb' || i.sk === SK.Farming || i.am === 'mead', byDefault],
  ['Tools', 'Consumables', (i) => (i.t === IT.Consumable || i.t === IT.Material) && i.se, byDefault],
  ['Tools', 'Materials', (i) => (i.t === IT.Material && !i.ap && !i.se) || i.t === IT.AmmoNonEquipable, byDefault],
  ['Tools', 'Fishing', (i) => i.sk === SK.Fishing || i.am === '$item_fishingbait', byDefault],
];
export const CATEGORY_RANK: Record<string, number> = {};
CATEGORY_RULES.forEach(([c, sub], n) => { CATEGORY_RANK[c + ' › ' + sub] ??= n; });

const cache = new Map<string, Category>();
export function clearCategoryCache() { cache.clear(); }

export function categoryOf(tok: string): Category {
  const hit = cache.get(tok);
  if (hit) return hit;
  const info = model.catalog.itemInfo?.[tok];
  let res: Category = { name: 'Tools › Misc', rank: 98 }; // My Little UI's catch-all tab
  if (info) for (const [c, sub, test, sort] of CATEGORY_RULES) if (test(info)) { res = { name: c + ' › ' + sub, rank: CATEGORY_RANK[c + ' › ' + sub], sort }; break; }
  cache.set(tok, res);
  return res;
}

// Crafted items follow the crafting list: category (menu order), then that category's stat sort.
export function gameOrder(r1: Req, r2: Req): number {
  const t1 = r1[5] || r1[1], t2 = r2[5] || r2[1];
  const i1 = model.catalog.itemInfo?.[t1], i2 = model.catalog.itemInfo?.[t2];
  if (!i1 || !i2) return 0;
  const c1 = categoryOf(t1), c2 = categoryOf(t2);
  return (c1.rank - c2.rank) || (c1.sort ? c1.sort(i1, i2) : 0);
}
