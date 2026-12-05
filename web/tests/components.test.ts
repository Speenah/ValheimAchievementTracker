// The header, banner and side pane, rendered by the server renderer from hand-made state.
import { beforeEach, expect, test } from 'vitest';
import Banner from '../src/components/Banner.svelte';
import Header from '../src/components/Header.svelte';
import NearbyStations from '../src/components/NearbyStations.svelte';
import WikiLink from '../src/components/WikiLink.svelte';
import { model } from '../src/lib/model.svelte';
import { WIKI_PAGES } from '../src/lib/tables';
import { prefs } from '../src/lib/view.svelte';
import { addEntries, renderHtml, setCatalog, setState } from './page';

const ach = (id: string) => ({ id, name: id, desc: '', reqs: [['kill', '$t_' + id, 1, 0, 0, null]] });
const text = (html: string) => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

beforeEach(() => {
  setCatalog({ achievements: [ach('a'), ach('b'), ach('c')] });
  model.offline = null;
  prefs.hidden.clear();
});

test('the header counts unlocked achievements, by the game or by met requirements, and hidden ones', () => {
  setState({ player: 'Ann', world: 'Midgard', currentDiff: 'Hard', time: '12:00:00', ach: [[true, [0]], [false, [1]], [false, [0]]] });
  prefs.hidden.add('c');
  const html = text(renderHtml(Header));
  expect(html).toContain('Ann in Midgard · world difficulty Hard · updated 12:00:00');
  expect(html).toContain('2 of 3 unlocked · 1 hidden');
});

test('without a world the header says why, and keeps the last count', () => {
  setState({ ach: [[true, [0]], [false, [0]], [false, [0]]] });
  model.offline = 'Waiting for the game…';
  const html = text(renderHtml(Header));
  expect(html).toContain('Waiting for the game…');
  expect(html).not.toContain('world difficulty');
  expect(html).toContain('1 of 3 unlocked');
});

test('the banner shows only when achievements cannot progress, with the first reason that applies', () => {
  const banner = (cheat: object) => {
    setState({ cheat: { canGet: false, usedCheats: false, cheatedItem: false, modded: false, ...cheat } });
    return text(renderHtml(Banner));
  };
  expect(banner({ canGet: true })).toBe('');
  expect(banner({ usedCheats: true, cheatedItem: true })).toBe('Achievements blocked (cheats used). How to fix');
  expect(banner({ cheatedItem: true, modded: true })).toBe('Achievements blocked (cheated item in inventory). How to fix');
  expect(banner({ modded: true })).toBe('Achievements blocked (modded game). How to fix');
  expect(banner({})).toBe('Achievements blocked. How to fix');
  setState({ cheat: { canGet: false, usedCheats: false, cheatedItem: false, modded: true } });
  expect(renderHtml(Banner)).toContain('href="https://github.com/Speenah/ValheimAchievementTracker/wiki/Achievements-blocked"');
});

test('the banner hides while there is no world', () => {
  setState({ cheat: { canGet: false, usedCheats: true, cheatedItem: false, modded: false } });
  model.offline = 'Waiting for the game…';
  expect(text(renderHtml(Banner))).toBe('');
});

test('nearby stations are nearest first, and cooking stations say who gets the credit', () => {
  setState({
    stations: [
      { type: 'craft', name: 'Forge', prefab: 'forge', dist: 9, owner: true, ownerName: '', level: 3 },
      { type: 'cook', name: 'Oven', prefab: 'oven', dist: 2, owner: false, ownerName: 'Bjorn', slots: [] },
    ],
  });
  const html = renderHtml(NearbyStations);
  expect(html.indexOf('Oven')).toBeLessThan(html.indexOf('Forge'));
  expect(html).toContain('<div class="own no">✗ Owned by Bjorn, so items taken off here count for them, not you</div>');
  expect(html).toContain('<span class="lvl">level 3</span>');
});

test('a wiki link searches the wiki for the name shown, or for the page the table names, and opens a new tab', () => {
  setCatalog({ names: { '$enemy_boar': 'Boar', '$t_summon': 'Spirit Boar (Spirit Caller summon)' } });
  addEntries(WIKI_PAGES, { '$t_summon': 'Spirit Caller' });
  const href = (html: string) => decodeURIComponent(/href="([^"]+)"/.exec(html)![1]);
  const boar = renderHtml(WikiLink, { tok: '$enemy_boar' });
  expect(href(boar)).toBe('https://valheim.weirdgloop.org/w/Special:Search?search=Boar');
  expect(boar).toMatch(/target="_blank" rel="noopener"/);
  expect(boar).toMatch(/<svg class="ext"[^>]*aria-hidden="true"/);
  expect(text(boar)).toBe('Boar, wiki, opens in a new tab'); // screen readers can't see the icon
  const summon = renderHtml(WikiLink, { tok: '$t_summon' });
  expect(href(summon)).toBe('https://valheim.weirdgloop.org/w/Special:Search?search=Spirit Caller');
  expect(text(summon)).toBe('Spirit Boar (Spirit Caller summon), wiki, opens in a new tab');
});

test('casts, moulds and fireworks link to the wiki page that lists them', () => {
  setCatalog({ names: { '$t_cast': 'Cast: Nord Sword', '$t_mould': 'Mould: Nord Sword', '$t_rocket': 'Blue Fireworks', '$t_sword': 'Nord Sword' } });
  const page = (tok: string) => new URL(/href="([^"]+)"/.exec(renderHtml(WikiLink, { tok }))![1].replace(/&amp;/g, '&')).searchParams.get('search');
  expect(page('$t_cast')).toBe('Moulds');
  expect(page('$t_mould')).toBe('Moulds');
  expect(page('$t_rocket')).toBe('Fireworks');
  expect(page('$t_sword')).toBe('Nord Sword');
});

test('things another mod adds are not wiki links: the wiki only covers the base game', () => {
  setCatalog({ names: { '$t_bush': 'Raspberry Bush' }, modded: { '$t_bush': 'PlantEverything' } });
  const html = renderHtml(WikiLink, { tok: '$t_bush' });
  expect(html).not.toContain('<a');
  expect(text(html)).toBe('Raspberry Bush');
});
