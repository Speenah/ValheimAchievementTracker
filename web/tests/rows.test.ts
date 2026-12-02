// The page reads the module's compact rows by position. Tests/fixtures/rows.json is what the module writes
// (RowsFixtureTests checks that side); these tests feed the same rows to the page and check what it reads from them.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { creatureInfo } from '../src/lib/biomes';
import { craftMats, lockInfo, readyOf } from '../src/lib/crafting';
import { model } from '../src/lib/model.svelte';
import { progressOf, reqTitle } from '../src/lib/progress';
import type { Req } from '../src/lib/types';
import { biomeReqs } from '../src/render/list';
import NearbyStations from '../src/components/NearbyStations.svelte';
import { renderHtml, setCatalog, setState } from './page';

const rows = JSON.parse(readFileSync(new URL('../../Tests/fixtures/rows.json', import.meta.url), 'utf8')) as Record<string, unknown[]>;
const used = new Set<string>();
const row = <T = unknown[]>(name: string): T => { used.add(name); expect(rows[name], `rows.json has no '${name}'`).toBeDefined(); return rows[name] as T; };

const SWORD = '$item_sword_iron', TROLL = '$enemy_troll';

function page(state: object = {}) {
  const recipe = { station: '$piece_forge', level: 2, upgrader: false, amount: 1, enabled: true, upgradeOnly: false, oneOf: false,
    mats: [row('material'), row('upgradeMaterial')] };
  setCatalog({
    achievements: [{ id: 'a', name: 'A', desc: '', reqs: [row('requirement'), row('killRequirement')] }],
    recipes: { [SWORD]: [recipe] },
    creatures: { Troll: row('creature') },
    cook: [row('cook')], ferment: [row('ferment')], smelt: [row('smelt')],
    names: { [SWORD]: 'Iron sword', [TROLL]: 'Troll' },
  });
  setState({ ach: [row('achievement')], ...state });
}

const reqs = () => model.idx.achs[0].reqs;

test('requirement rows: kind, key, need, operator, kill modifier, item token', () => {
  page();
  expect(reqTitle(reqs()[0])).toBe('Iron sword'); // named by the item token, not the key
  expect(reqTitle(reqs()[1])).toBe('Troll (ranged)');
  expect(model.idx.achs[0].cat).toBe('Crafting');
});

test('achievement state rows: unlocked, values by requirement, raw values', () => {
  page();
  // Values [1, 1.5] against needs [2, 3]: nothing met yet.
  expect(progressOf(model.idx.achs[0])).toEqual({ done: 0, total: 2, frac: 0, label: '0/2', unlocked: false });
  expect(biomeReqs().map((x) => [x.have, x.raw ?? null])).toEqual([[1, null], [1.5, 2.5]]);
});

test('material rows: token, amount, upgrade-only flag', () => {
  page();
  expect(craftMats(model.catalog.recipes[SWORD][0])).toEqual([['$item_iron', 20, 0]]);
});

test('creature rows: token, prefab, natural biomes, raid biomes, boss, raid names', () => {
  page();
  expect(creatureInfo(TROLL)).toMatchObject({ biomes: ['Black Forest'], prefabs: ['Troll'], boss: false, raids: ["Hildir's quest: Smouldering Tomb"] });
});

test('conversion rows: out, station, in, then per kind', () => {
  page();
  expect(model.idx.cookBy['$item_cookedmeat']).toEqual([{ station: '$piece_cookingstation', from: '$item_meat', secs: 25, fuel: false, prefab: 'piece_cookingstation' }]);
  expect(model.idx.fermentBy['$item_mead_hp_minor']).toEqual([{ station: '$piece_fermenter', from: '$item_mead_base_hp_minor', produced: 6 }]);
  expect(model.idx.smeltBy['$item_copper']).toEqual([{ station: '$piece_smelter', from: '$item_copperore' }]);
});

test('avail item rows: can craft now, materials, known, undiscovered, station level known', () => {
  page({ avail: { items: { [SWORD]: row('availItem') }, pieces: {} } });
  // Materials there, but not at the forge.
  expect(readyOf(reqs()[0])).toBe('mats');
  expect(lockInfo(reqs()[0])).toBeNull();
});

test('avail piece rows: can build now, station in range, materials, known, undiscovered', () => {
  page({ avail: { items: {}, pieces: { '$piece_bench': row('availPiece') } } });
  expect(lockInfo(['piece', '$piece_bench', 1, 0, 0, null])).toEqual({ missing: ['$item_stone'] });
});

test('known rows: known, undiscovered, station level known', () => {
  page({ known: { items: { [SWORD]: row('knownItem') }, pieces: { '$piece_bench': row('knownPiece') } } });
  // The recipe needs forge level 2; the player has seen level 1.
  expect(lockInfo(reqs()[0])).toEqual({ missing: ['$item_iron'], station: '$piece_forge', level: 2 });
  expect(lockInfo(['piece', '$piece_bench', 1, 0, 0, null] satisfies Req)).toBeNull();
});

test('slot rows: item prefab, status, display name', () => {
  page({ stations: [{ type: 'cook', name: 'Cooking station', prefab: 'piece_cookingstation', dist: 2, owner: true, ownerName: 'you', slots: [row('slot')] }] });
  expect(renderHtml(NearbyStations)).toMatch(/<span class="slot s1">Serpent meat ready<\/span>/);
});

test('every row in rows.json is checked here', () => {
  for (const name of Object.keys(rows)) expect(used.has(name), `rows.json has '${name}', but no test here reads it`).toBe(true);
});
