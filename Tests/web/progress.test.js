// Achievement progress, requirement operators, names, and craft readiness from the state the module sends.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, plain } = require('./harness');

// RequirementOperator: AboveEquals, BelowEquals, Equals, NotEquals (GameEnumTests checks them against the game).
const GE = 0, LE = 1, EQ = 2, NE = 3;

test('met applies each requirement operator', () => {
  const page = loadApp();
  const met = (op, have, need) => page.run('met(__op, __have, __need)', { __op: op, __have: have, __need: need });
  assert.equal(met(GE, 5, 5), true);
  assert.equal(met(GE, 4, 5), false);
  assert.equal(met(LE, 0, 0), true);  // e.g. "die no times"
  assert.equal(met(LE, 1, 0), false);
  assert.equal(met(EQ, 3, 3), true);
  assert.equal(met(EQ, 4, 3), false);
  assert.equal(met(NE, 4, 3), true);
  assert.equal(met(NE, 3, 3), false);
  assert.equal(met(undefined, 5, 5), true);
});

function pageWithAch(reqs, values, unlocked = false) {
  const page = loadApp();
  page.setCatalog({ achievements: [{ id: 'a', name: 'A', desc: '', reqs }] });
  page.setState({ ach: [[unlocked, values]] });
  return page;
}

const progress = (page) => plain(page.run('progressOf(idx.achs[0])'));

test('progress counts met requirements', () => {
  const page = pageWithAch([['kill', '$a', 1, GE, 0, null], ['kill', '$b', 1, GE, 0, null], ['kill', '$c', 1, GE, 0, null]], [1, 0, 2]);
  assert.deepEqual(progress(page), { done: 2, total: 3, frac: 2 / 3, label: '2/3', unlocked: false });
});

test('a single counted requirement shows its count, capped at the target', () => {
  assert.deepEqual(progress(pageWithAch([['stat', 'Jumps', 100, GE, 0, null]], [37.6])),
    { done: 0, total: 1, frac: 0.376, label: '37/100', unlocked: false });
  assert.deepEqual(progress(pageWithAch([['stat', 'Jumps', 100, GE, 0, null]], [250])),
    { done: 1, total: 1, frac: 1, label: '100/100', unlocked: true });
});

test('a game-unlocked achievement is complete whatever the values say', () => {
  const p = progress(pageWithAch([['kill', '$a', 5, GE, 0, null]], [1], true));
  assert.equal(p.unlocked, true);
  assert.equal(p.frac, 1);
});

test('missing values count as zero', () => {
  const p = progress(pageWithAch([['kill', '$a', 1, GE, 0, null], ['stat', 'Deaths', 0, LE, 0, null]], []));
  assert.equal(p.done, 1);
});

test('humanize turns tokens and stat names into words', () => {
  const page = loadApp();
  const h = (k) => page.run('humanize(__k)', { __k: k });
  assert.equal(h('$enemy_greydwarf_elite'), 'Greydwarf elite');
  assert.equal(h('$item_SwordIron'), 'Sword Iron');
  assert.equal(h('DeathByFreezing'), 'Death By Freezing');
  assert.equal(h(''), '');
  assert.equal(h(null), '');
});

test('fmt keeps small numbers short and groups large ones', () => {
  const page = loadApp();
  const fmt = (n) => page.run('fmt(__n)', { __n: n });
  assert.equal(fmt(7), '7');
  assert.equal(fmt(2.25), '2.3');
  assert.equal(fmt(12.5), '13');
  assert.equal(fmt(9999), '9999');
  assert.equal(fmt(12345.6), (12346).toLocaleString());
});

test('requirement titles name the thing, with the kill modifier', () => {
  const page = loadApp();
  page.setCatalog({ names: { '$enemy_troll': 'Troll', '$item_bread': 'Bread', 'ach:hunter': 'Hunter' } });
  const title = (r) => page.run('reqTitle(__r)', { __r: r });
  assert.equal(title(['kill', '$enemy_troll', 1, GE, 0, null]), 'Troll');
  assert.equal(title(['kill', '$enemy_troll', 1, GE, 3, null]), 'Troll (ranged)');
  assert.equal(title(['craft', 'Bread', 1, GE, 0, '$item_bread']), 'Bread');
  assert.equal(title(['other', 'hunter', 1, GE, 0, null]), 'Hunter');
  assert.equal(title(['stat', 'DeathByFreezing', 1, GE, 0, null]), 'Death By Freezing');
});

// Craft readiness: state.known (refreshed everywhere) wins over state.avail (the last check at a station).
function pageWithCraft(state) {
  const page = loadApp();
  page.setCatalog({
    recipes: {
      '$item_sword': [
        { station: '$piece_forge', level: 1, enabled: true, upgradeOnly: true, mats: [] }, // Upgrade tab only: skipped
        { station: '$piece_forge', level: 3, enabled: true, upgradeOnly: false, mats: [] },
      ],
    },
  });
  page.setState(state);
  return page;
}

const SWORD = ['craft', 'Sword', 1, GE, 0, '$item_sword'];
const lock = (page, r) => plain(page.run('lockInfo(__r)', { __r: r }) ?? null);
const ready = (page, r) => page.run('readyOf(__r)', { __r: r });

test('a known recipe has no lock', () => {
  assert.equal(lock(pageWithCraft({ known: { items: { '$item_sword': [true, [], 3] } } }), SWORD), null);
});

test('a locked recipe lists missing materials and a station level not yet seen', () => {
  const page = pageWithCraft({ known: { items: { '$item_sword': [false, ['$item_iron'], 2] } } });
  // The first craftable recipe needs forge level 3; the player has seen level 2.
  assert.deepEqual(lock(page, SWORD), { missing: ['$item_iron'], station: '$piece_forge', level: 3 });
});

test('unlock data wins over the last availability check', () => {
  const page = pageWithCraft({
    known: { items: { '$item_sword': [true, [], 3] } },
    avail: { items: { '$item_sword': [false, true, false, ['$item_iron'], 0] }, pieces: {} },
  });
  assert.equal(lock(page, SWORD), null);
  // Known, materials there but not at the forge: go to the station.
  assert.equal(ready(page, SWORD), 'mats');
});

test('without unlock data, the availability check decides', () => {
  const page = pageWithCraft({ avail: { items: { '$item_sword': [false, true, false, ['$item_iron'], 3] }, pieces: {} } });
  assert.deepEqual(lock(page, SWORD), { missing: ['$item_iron'], station: '$piece_forge', level: 0 });
  // The game won't let you make a locked recipe, so it isn't "ready" even with the materials.
  assert.equal(ready(page, SWORD), null);
});

test('readiness: now, materials only, or not ready', () => {
  const at = (row) => ready(pageWithCraft({ avail: { items: { '$item_sword': row }, pieces: {} } }), SWORD);
  assert.equal(at([true, true, true, [], 3]), 'now');
  assert.equal(at([false, true, true, [], 3]), 'mats');
  assert.equal(at([false, false, true, [], 3]), null);
  assert.equal(ready(pageWithCraft({}), SWORD), null); // never been at a station
});

test('pieces: unlock data, then the availability check', () => {
  const PIECE = ['piece', '$piece_bench', 1, GE, 0, null];
  const page = pageWithCraft({
    known: { pieces: { '$piece_bench': [false, ['$item_wood']] } },
    avail: { items: {}, pieces: { '$piece_bench': [true, true, true, true, []] } },
  });
  assert.deepEqual(lock(page, PIECE), { missing: ['$item_wood'] });
  assert.equal(ready(page, PIECE), null);
  const fallback = pageWithCraft({ avail: { items: {}, pieces: { '$piece_bench': [false, false, true, true, []] } } });
  assert.equal(lock(fallback, PIECE), null);
  assert.equal(ready(fallback, PIECE), 'mats');
});

test('craftMats keeps only the materials the recipe’s station uses', () => {
  const page = loadApp();
  const mats = [['$item_bronze', 2, 0], ['$item_idol', 1, 1]];
  const at = (upgrader) => plain(page.run('craftMats(__rc)', { __rc: { upgrader, mats } }));
  assert.deepEqual(at(false), [['$item_bronze', 2, 0]]);
  assert.deepEqual(at(true), [['$item_idol', 1, 1]]);
});

test('a best-ever stat shows the current run beside it until it is met', () => {
  const survivor = [['stat', 'ConsecutiveDaysSurvivedMax', 30, GE, 0, null]];
  const card = (best, now) => {
    const page = pageWithAch(survivor, [best]);
    page.setState({ ach: [[false, [best]]], current: now == null ? undefined : { ConsecutiveDaysSurvivedMax: now } });
    return page.run('reqCard(idx.achs[0], { r: idx.achs[0].reqs[0], i: 0, have: __best, ok: __best >= 30 })', { __best: best });
  };
  const html = card(29, 4);
  assert.match(html, /29 \/ 30/);
  assert.match(html, />now 4\/30</);
  assert.match(card(29, 0), />now 0\/30</); // just died: the run restarts at zero
  assert.doesNotMatch(card(30, 30), /class="current"/);
  assert.doesNotMatch(card(12), /class="current"/); // an older module that doesn't send it
});

test('hiding not craftable items moves them into a section that starts closed', () => {
  const page = pageWithCraft({ avail: { items: { '$item_sword': [false, false, true, [], 3] }, pieces: {} } });
  page.run('hideUncraftable = true;');
  const list = (r) => page.run('reqList(__a, [{ r: __r, i: 0, have: 0, ok: false }], "todo")', { __a: { i: 0, reqs: [r], biomes: [[]] }, __r: r });
  const closed = list(SWORD);
  assert.match(closed, /Not craftable<\/span><span class="ct">1</);
  assert.match(closed, /Nothing craftable/);
  assert.doesNotMatch(closed, /class="reqs"/);
  page.run('collapsed.add(NOT_CRAFTABLE_OPEN);');
  assert.match(list(SWORD), /class="reqs"/);
});

test('the not craftable toggle shows even when one item is left', () => {
  const page = pageWithCraft({ avail: { items: { '$item_sword': [false, false, true, [], 3] }, pieces: {} } });
  assert.match(page.run('groupControls([{ r: __r }])', { __r: SWORD }), /data-act="hideUncraftable"/);
});

test('before the game has counted materials, the not craftable toggle shows disabled', () => {
  const page = pageWithCraft({});
  assert.match(page.run('groupControls([{ r: __r }])', { __r: SWORD }), /<button class="btn small" disabled title="Equip/);
});
