// @vitest-environment jsdom
// The whole page in a DOM: what each click shows and which choice it saves.
import { cleanup, render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { flushSync } from 'svelte';
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from 'vitest';
import App from '../src/components/App.svelte';
import { resetChanges, trackChanges } from '../src/lib/feed.svelte';
import { model } from '../src/lib/model.svelte';
import { prefs, view } from '../src/lib/view.svelte';
import type { Req } from '../src/lib/types';
import { setCatalog, setState } from './page';

const SWORD: Req = ['craft', '$item_sword', 3, 0, 0, null];
const KNIFE: Req = ['craft', '$item_knife', 1, 0, 0, null];
const BENCH: Req = ['piece', '$piece_workbench', 1, 0, 0, null];
const BOAR: Req = ['kill', '$enemy_boar', 1, 0, 0, null];
const TROLL: Req = ['kill', '$enemy_troll', 1, 0, 0, null];
const NECK: Req = ['kill', '$enemy_neck', 1, 0, 0, null];
const MEADOWS = 1, FOREST = 8;

const saved = (k: string): unknown => JSON.parse(localStorage.getItem('at.' + k) ?? 'null');
const list = () => document.querySelector<HTMLElement>('.ach-list')!;
const detail = () => document.querySelector<HTMLElement>('.detail-pane')!;
const sections = () => [...detail().querySelectorAll('.grp-h .station')].map((e) => e.textContent);
// Text as seen on screen, without what only screen readers get.
const shown = (e: Element) => { const c = e.cloneNode(true) as Element; c.querySelectorAll('.sr-only').forEach((s) => s.remove()); return c.textContent; };
const listText = () => [...list().querySelectorAll('li')].map((e) => e.textContent);

beforeEach(() => {
  localStorage.clear();
  Object.assign(prefs, { selected: 'artisan', filter: 'todo', shopOpen: false, groupBy: 'station', groupSort: 'count', hideUncraftable: false, nestCat: false, listMode: 'ach', selBiome: null });
  for (const set of [prefs.pinned, prefs.hidden, prefs.collapsed, view.expanded]) set.clear();
  Object.assign(view, { search: '', showDone: false });
  setCatalog({
    achievements: [
      { id: 'artisan', name: 'The Artisan', desc: 'Craft things.', diff: 'Any', reqs: [SWORD, KNIFE, BENCH] },
      { id: 'hunter', name: 'The Hunter', desc: 'Kill things.', diff: 'Any', reqs: [BOAR, TROLL] },
      { id: 'fisher', name: 'The Fisher', desc: 'Done already.', diff: 'Any', reqs: [NECK] },
    ],
    recipes: {
      '$item_sword': [{ station: '$piece_forge', level: 1, amount: 1, enabled: true, upgradeOnly: false, mats: [['$item_iron', 20, 0]] }],
      '$item_knife': [{ station: '$piece_workbench', level: 1, amount: 1, enabled: true, upgradeOnly: false, mats: [['$item_wood', 2, 0]] }],
    },
    smelt: [['$item_iron', '$smelter', '$item_ironore', 'smelter']],
    pieces: { piece_workbench: { name: '$piece_workbench', tool: '$item_hammer', cat: 'Crafting', station: '', enabled: true, mats: [['$item_wood', 10, 0]] } },
    creatures: { Boar: ['$enemy_boar', 'Boar', MEADOWS, 0, false, []], Troll: ['$enemy_troll', 'Troll', FOREST, 0, false, []], Neck: ['$enemy_neck', 'Neck', MEADOWS, 0, false, []] },
    names: {
      '$item_sword': 'Iron sword', '$item_knife': 'Flint knife', '$piece_workbench': 'Workbench', '$piece_forge': 'Forge', '$item_hammer': 'Hammer',
      '$item_iron': 'Iron', '$item_ironore': 'Iron ore', '$item_wood': 'Wood', '$smelter': 'Smelter', '$enemy_boar': 'Boar', '$enemy_troll': 'Troll', '$enemy_neck': 'Neck',
    },
  });
  setState({
    ach: [[false, [0, 0, 0]], [false, [1, 0]], [true, [1]]],
    inv: { '$item_wood': 12 },
    avail: {
      time: '20:00', station: 'Workbench', level: 1, tool: '', chests: 0, chestInv: {}, verify: null,
      items: { '$item_sword': [false, false, true, [], 1], '$item_knife': [true, true, true, [], 1] },
      pieces: { '$piece_workbench': [true, true, true, true, []] },
    },
  });
  resetChanges();
  render(App);
});

afterEach(() => cleanup());

test('the list shows achievements still to do, by category, and the selected achievement with its requirements by station', () => {
  expect(listText()).toEqual([model.idx.byId.hunter.cat, expect.stringContaining('The Hunter'), model.idx.byId.artisan.cat, expect.stringContaining('The Artisan')]);
  expect(within(detail()).getByRole('heading', { level: 2 }).textContent).toBe('The Artisan');
  expect(sections()).toEqual(['Forge', 'No station needed (Hammer)', 'Workbench']);
});

test('By category regroups the requirements and is saved', async () => {
  await userEvent.click(screen.getByRole('button', { name: 'By category' }));
  expect(sections()).toContain('Hammer › Crafting');
  expect(saved('groupBy')).toBe('category');
});

test('Hide not craftable moves items you lack materials for into a closed section', async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Hide not craftable' }));
  expect(sections()).toContain('Not craftable');
  expect(detail().textContent).not.toContain('Iron sword');
  expect(saved('hideUncraftable')).toBe(true);
  await userEvent.click(within(detail()).getByText('Not craftable'));
  expect(detail().textContent).toContain('Iron sword');
});

test('the materials list totals what everything left needs', async () => {
  const head = within(detail()).getByText('Materials for everything left').parentElement!;
  expect(head.textContent).toContain('3 items · 2 materials, 1 short');
  await userEvent.click(within(head).getByRole('button', { name: 'Show' }));
  expect([...detail().querySelectorAll('.shopping .mat')].map(shown)).toEqual(['Iron 0/20', 'Wood 12/12']);
  expect(saved('shopOpen')).toBe(true);
});

test('a material that can be made expands into its recipe, but not when its wiki link is clicked', async () => {
  const chip = () => detail().querySelector<HTMLElement>('.reqs .mat.expand')!;
  await userEvent.click(within(chip()).getByRole('link', { name: 'Iron, wiki, opens in a new tab' }));
  expect(detail().querySelector('.sub')).toBeNull();
  await userEvent.click(chip());
  expect(detail().querySelector('.sub')!.textContent).toContain('Smelter');
  within(chip()).getByRole('button', { name: 'How to make Iron' }).focus();
  await userEvent.keyboard('{Enter}');
  expect(detail().querySelector('.sub')).toBeNull();
});

test('+ Categories splits stations into categories', async () => {
  await userEvent.click(screen.getByRole('button', { name: '+ Categories' }));
  expect(saved('nestCat')).toBe(true);
  expect(screen.getByRole('button', { name: '+ Categories' }).classList).toContain('on');
});

test('the All filter adds unlocked achievements, and search narrows the list', async () => {
  await userEvent.click(screen.getByRole('button', { name: 'All' }));
  expect(listText().join()).toContain('The Fisher');
  expect(saved('filter')).toBe('all');
  await userEvent.type(screen.getByRole('searchbox'), 'troll');
  expect(listText()).toEqual([model.idx.byId.hunter.cat, expect.stringContaining('The Hunter')]);
});

test('selecting an achievement by click or keyboard opens it and is saved', async () => {
  await userEvent.click(within(list()).getByRole('option', { name: /The Hunter/ }));
  expect(within(detail()).getByRole('heading', { level: 2 }).textContent).toBe('The Hunter');
  expect(saved('sel')).toBe('hunter');
  within(list()).getByRole('option', { name: /The Artisan/ }).focus();
  await userEvent.keyboard('{Enter}');
  expect(saved('sel')).toBe('artisan');
});

test('pinning moves an achievement to the Pinned section', async () => {
  await userEvent.click(within(detail()).getByRole('button', { name: '☆ Pin' }));
  expect(listText()[0]).toBe('Pinned');
  expect(listText()[1]).toContain('★ The Artisan');
  expect(saved('pinned')).toEqual(['artisan']);
});

test('By biome lists biomes, shows one, and opens an achievement from it', async () => {
  await userEvent.click(screen.getByRole('button', { name: 'By biome' }));
  expect(saved('listMode')).toBe('biome');
  await userEvent.click(within(list()).getByRole('option', { name: /Black Forest/ }));
  expect(within(detail()).getByRole('heading', { level: 2 }).textContent).toBe('Black Forest');
  expect(sections()).toEqual(['The Hunter']);
  await userEvent.click(within(detail()).getByText('open →'));
  expect(saved('listMode')).toBe('ach');
  expect(within(detail()).getByRole('heading', { level: 2 }).textContent).toBe('The Hunter');
});

test('a requirement flashes each time it progresses, also in back-to-back updates', () => {
  const animate = vi.fn();
  HTMLElement.prototype.animate = animate;
  onTestFinished(() => { Reflect.deleteProperty(HTMLElement.prototype, 'animate'); });
  const update = (sword: number) => {
    const s = { ...model.state, ach: [[false, [sword, 0, 0]], ...model.state.ach.slice(1)] as typeof model.state.ach };
    trackChanges(s);
    model.state = s;
    flushSync();
  };
  update(0);
  expect(animate).not.toHaveBeenCalled();
  update(1);
  update(2);
  expect(animate).toHaveBeenCalledTimes(2);
  for (const card of animate.mock.contexts as HTMLElement[]) expect(card.textContent).toContain('Iron sword');
  update(2);
  expect(animate).toHaveBeenCalledTimes(2);
});
