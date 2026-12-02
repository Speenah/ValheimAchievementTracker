// Achievement progress, requirement operators, names, and craft readiness from the state the module sends.
import { describe, expect, test } from 'vitest';
import { craftMats, lockInfo, readyOf } from '../src/lib/crafting';
import { fmt, humanize } from '../src/lib/format';
import { met } from '../src/lib/gameEnums';
import { model } from '../src/lib/model.svelte';
import { progressOf, reqTitle, reqValue } from '../src/lib/progress';
import { prefs } from '../src/lib/view.svelte';
import type { Req } from '../src/lib/types';
import { NOT_CRAFTABLE_OPEN } from '../src/lib/reqGroups';
import GroupControls from '../src/components/detail/GroupControls.svelte';
import ReqCard from '../src/components/detail/ReqCard.svelte';
import ReqList from '../src/components/detail/ReqList.svelte';
import { renderHtml, setCatalog, setState } from './page';

// RequirementOperator: AboveEquals, BelowEquals, Equals, NotEquals (GameEnumTests checks them against the game).
const GE = 0, LE = 1, EQ = 2, NE = 3;

test('met applies each requirement operator', () => {
  expect(met(GE, 5, 5)).toBe(true);
  expect(met(GE, 4, 5)).toBe(false);
  expect(met(LE, 0, 0)).toBe(true); // e.g. "die no times"
  expect(met(LE, 1, 0)).toBe(false);
  expect(met(EQ, 3, 3)).toBe(true);
  expect(met(EQ, 4, 3)).toBe(false);
  expect(met(NE, 4, 3)).toBe(true);
  expect(met(NE, 3, 3)).toBe(false);
});

function withAch(reqs: Req[], values: number[], unlocked = false) {
  setCatalog({ achievements: [{ id: 'a', name: 'A', desc: '', reqs }] });
  setState({ ach: [[unlocked, values]] });
  return model.idx.achs[0];
}

describe('progress', () => {
  test('counts met requirements', () => {
    const a = withAch([['kill', '$a', 1, GE, 0, null], ['kill', '$b', 1, GE, 0, null], ['kill', '$c', 1, GE, 0, null]], [1, 0, 2]);
    expect(progressOf(a)).toEqual({ done: 2, total: 3, frac: 2 / 3, label: '2/3', unlocked: false });
  });

  test('a single counted requirement shows its count, capped at the target', () => {
    expect(progressOf(withAch([['stat', 'Jumps', 100, GE, 0, null]], [37.6])))
      .toEqual({ done: 0, total: 1, frac: 0.376, label: '37/100', unlocked: false });
    expect(progressOf(withAch([['stat', 'Jumps', 100, GE, 0, null]], [250])))
      .toEqual({ done: 1, total: 1, frac: 1, label: '100/100', unlocked: true });
  });

  test('a game-unlocked achievement is complete whatever the values say', () => {
    expect(progressOf(withAch([['kill', '$a', 5, GE, 0, null]], [1], true))).toMatchObject({ unlocked: true, frac: 1 });
  });

  test('missing values count as zero', () => {
    expect(progressOf(withAch([['kill', '$a', 1, GE, 0, null], ['stat', 'Deaths', 0, LE, 0, null]], [])).done).toBe(1);
  });
});

test('humanize turns tokens and stat names into words', () => {
  expect(humanize('$enemy_greydwarf_elite')).toBe('Greydwarf elite');
  expect(humanize('$item_SwordIron')).toBe('Sword Iron');
  expect(humanize('DeathByFreezing')).toBe('Death By Freezing');
  expect(humanize('')).toBe('');
  expect(humanize(null)).toBe('');
});

test('fmt keeps small numbers short and groups large ones', () => {
  expect(fmt(7)).toBe('7');
  expect(fmt(2.25)).toBe('2.3');
  expect(fmt(12.5)).toBe('13');
  expect(fmt(9999)).toBe('9999');
  expect(fmt(12345.6)).toBe((12346).toLocaleString());
});

test('requirement titles name the thing, with the kill modifier', () => {
  setCatalog({ names: { '$enemy_troll': 'Troll', '$item_bread': 'Bread', 'ach:hunter': 'Hunter' } });
  expect(reqTitle(['kill', '$enemy_troll', 1, GE, 0, null])).toBe('Troll');
  expect(reqTitle(['kill', '$enemy_troll', 1, GE, 3, null])).toBe('Troll (ranged)');
  expect(reqTitle(['craft', 'Bread', 1, GE, 0, '$item_bread'])).toBe('Bread');
  expect(reqTitle(['other', 'hunter', 1, GE, 0, null])).toBe('Hunter');
  expect(reqTitle(['stat', 'DeathByFreezing', 1, GE, 0, null])).toBe('Death By Freezing');
});

test('counted requirements show have / need even when the need is 1; one-off ones say done or not yet', () => {
  expect(reqValue('kill', 0, 1, false)).toBe('0 / 1');
  expect(reqValue('kill', 3, 1, true)).toBe('1 / 1');
  expect(reqValue('craft', 4, 10, false)).toBe('4 / 10');
  expect(reqValue('other', 0, 1, false)).toBe('not yet');
  expect(reqValue('worldkey', 1, 1, true)).toBe('done');
});

test('a kill card links the enemy to the wiki and keeps the kill modifier outside the link', () => {
  const troll: Req = ['kill', '$enemy_troll', 1, GE, 3, null];
  setCatalog({ names: { '$enemy_troll': 'Troll' } });
  const a = withAch([troll], [0]);
  const html = renderHtml(ReqCard, { a, x: { r: troll, i: 0, have: 0, ok: false } });
  expect(html).toMatch(/<span class="req-name"><a class="wiki" href="[^"]*search=Troll"[^>]*>Troll<svg[^]*?<\/a> \(ranged\)<\/span>/);
  expect(html).toMatch(/>0 \/ 1</);
});

test('item and creature titles link to the wiki, as do the stations that make the item; stats do not', () => {
  const bread: Req = ['craft', 'Bread', 1, GE, 0, '$item_bread'];
  const deaths: Req = ['stat', 'Deaths', 5, GE, 0, null];
  setCatalog({
    achievements: [{ id: 'a', name: 'A', desc: '', reqs: [bread, deaths] }],
    names: { '$item_bread': 'Bread', '$piece_oven': 'Stone Oven', '$item_flour': 'Barley Flour' },
    recipes: { '$item_bread': [{ station: '$piece_oven', level: 1, enabled: true, upgradeOnly: false, mats: [['$item_flour', 10, 0]] }] },
  });
  setState({ ach: [[false, [0, 0]]] });
  const a = model.idx.achs[0];
  const links = (x: { r: Req; i: number }) =>
    [...renderHtml(ReqCard, { a, x: { ...x, have: 0, ok: false } }).matchAll(/<a class="wiki"[^>]*>([^<]+)</g)].map((m) => m[1]);
  expect(links({ r: bread, i: 0 })).toEqual(['Bread', 'Stone Oven', 'Barley Flour']);
  expect(links({ r: deaths, i: 1 })).toEqual([]);
});

// Craft readiness: state.known (refreshed everywhere) wins over state.avail (the last check at a station).
function withCraft(state: object) {
  setCatalog({
    recipes: {
      '$item_sword': [
        { station: '$piece_forge', level: 1, enabled: true, upgradeOnly: true, mats: [] }, // Upgrade tab only: skipped
        { station: '$piece_forge', level: 3, enabled: true, upgradeOnly: false, mats: [] },
      ],
    },
  });
  setState(state);
}

const SWORD: Req = ['craft', 'Sword', 1, GE, 0, '$item_sword'];
const PIECE: Req = ['piece', '$piece_bench', 1, GE, 0, null];

describe('craft readiness', () => {
  test('a known recipe has no lock', () => {
    withCraft({ known: { items: { '$item_sword': [true, [], 3] } } });
    expect(lockInfo(SWORD)).toBeNull();
  });

  test('a locked recipe lists missing materials and a station level not yet seen', () => {
    withCraft({ known: { items: { '$item_sword': [false, ['$item_iron'], 2] } } });
    // The first craftable recipe needs forge level 3; the player has seen level 2.
    expect(lockInfo(SWORD)).toEqual({ missing: ['$item_iron'], station: '$piece_forge', level: 3 });
  });

  test('unlock data wins over the last availability check', () => {
    withCraft({
      known: { items: { '$item_sword': [true, [], 3] } },
      avail: { items: { '$item_sword': [false, true, false, ['$item_iron'], 0] }, pieces: {} },
    });
    expect(lockInfo(SWORD)).toBeNull();
    // Known, materials there but not at the forge: go to the station.
    expect(readyOf(SWORD)).toBe('mats');
  });

  test('without unlock data, the availability check decides', () => {
    withCraft({ avail: { items: { '$item_sword': [false, true, false, ['$item_iron'], 3] }, pieces: {} } });
    expect(lockInfo(SWORD)).toEqual({ missing: ['$item_iron'], station: '$piece_forge', level: 0 });
    // The game won't let you make a locked recipe, so it isn't "ready" even with the materials.
    expect(readyOf(SWORD)).toBeNull();
  });

  test('now, materials only, or not ready', () => {
    const at = (row: unknown[]) => { withCraft({ avail: { items: { '$item_sword': row }, pieces: {} } }); return readyOf(SWORD); };
    expect(at([true, true, true, [], 3])).toBe('now');
    expect(at([false, true, true, [], 3])).toBe('mats');
    expect(at([false, false, true, [], 3])).toBeNull();
    withCraft({}); // never been at a station
    expect(readyOf(SWORD)).toBeNull();
  });

  test('pieces: unlock data, then the availability check', () => {
    withCraft({
      known: { pieces: { '$piece_bench': [false, ['$item_wood']] } },
      avail: { items: {}, pieces: { '$piece_bench': [true, true, true, true, []] } },
    });
    expect(lockInfo(PIECE)).toEqual({ missing: ['$item_wood'] });
    expect(readyOf(PIECE)).toBeNull();
    withCraft({ avail: { items: {}, pieces: { '$piece_bench': [false, false, true, true, []] } } });
    expect(lockInfo(PIECE)).toBeNull();
    expect(readyOf(PIECE)).toBe('mats');
  });

  test('craftMats keeps only the materials the recipe’s station uses', () => {
    const mats: [string, number, number][] = [['$item_bronze', 2, 0], ['$item_idol', 1, 1]];
    expect(craftMats({ upgrader: false, mats })).toEqual([['$item_bronze', 2, 0]]);
    expect(craftMats({ upgrader: true, mats })).toEqual([['$item_idol', 1, 1]]);
  });
});

test('a best-ever stat shows the current run beside it until it is met', () => {
  const survivor: Req = ['stat', 'ConsecutiveDaysSurvivedMax', 30, GE, 0, null];
  const card = (best: number, now?: number) => {
    const a = withAch([survivor], [best]);
    setState({ ach: [[false, [best]]], current: now == null ? undefined : { ConsecutiveDaysSurvivedMax: now } });
    return renderHtml(ReqCard, { a, x: { r: survivor, i: 0, have: best, ok: best >= 30 } });
  };
  const html = card(29, 4);
  expect(html).toMatch(/29 \/ 30/);
  expect(html).toMatch(/>now 4\/30</);
  expect(card(29, 0)).toMatch(/>now 0\/30</); // just died: the run restarts at zero
  expect(card(30, 30)).not.toMatch(/class="current"/);
  expect(card(12)).not.toMatch(/class="current"/); // an older module that doesn't send it
});

describe('not craftable', () => {
  const uncraftable = () => withCraft({ avail: { items: { '$item_sword': [false, false, true, [], 3] }, pieces: {} } });

  test('hiding not craftable items moves them into a section that starts closed', () => {
    uncraftable();
    prefs.hideUncraftable = true;
    const list = () => renderHtml(ReqList, { a: { i: 0, diff: 'Any', biomes: [[]] }, list: [{ r: SWORD, i: 0, have: 0, ok: false }], which: 'todo' });
    const closed = list();
    expect(closed).toMatch(/Not craftable<\/span><span class="ct">1</);
    expect(closed).toMatch(/Nothing craftable/);
    expect(closed).not.toMatch(/class="reqs"/);
    prefs.collapsed.add(NOT_CRAFTABLE_OPEN);
    expect(list()).toMatch(/class="reqs"/);
  });

  test('the toggle shows even when one item is left', () => {
    uncraftable();
    expect(renderHtml(GroupControls, { list: [{ r: SWORD }] })).toMatch(/<button class="btn small( on)?" title="Move items[^>]*>Hide not craftable/);
  });

  test('before the game has counted materials, the toggle shows disabled', () => {
    withCraft({});
    expect(renderHtml(GroupControls, { list: [{ r: SWORD }] })).toMatch(/<button class="btn small" disabled[^>]* title="Equip/);
  });
});
