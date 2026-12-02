// The left list: achievements, or biomes in the By-biome view. HTML strings until the Svelte components replace them.
import { BIOME_GROUPS, ANY_BIOME, MULTI_BIOME } from '../lib/biomes';
import { readyOf } from '../lib/crafting';
import { esc } from '../lib/format';
import { met } from '../lib/gameEnums';
import { model, type Ach, type ReqItem } from '../lib/model.svelte';
import { progressOf, reqTitle, type Progress } from '../lib/progress';
import { prefs, view } from '../lib/view.svelte';

const READY_TIP = 'Requirements you have materials for (incl. nearby chests)';

export interface BiomeReq extends ReqItem { a: Ach; g: string; bs: string[] }

export function passesFilter(a: Ach, p: Progress): boolean {
  const { filter, hidden, pinned } = prefs;
  if (filter === 'hidden') return hidden.has(a.id);
  if (hidden.has(a.id)) return false;
  if (filter === 'todo') return !p.unlocked;
  if (filter === 'done') return p.unlocked;
  if (filter === 'pinned') return pinned.has(a.id);
  return true;
}

function emptyText(): string {
  if (prefs.filter === 'pinned') return 'No pinned achievements yet. Pin one from its detail view.';
  if (prefs.filter === 'hidden') return 'No hidden achievements. Hide one you don\'t want to track from its detail view.';
  return 'Nothing matches.';
}

export function readyCount(a: Ach): number {
  if (!model.state.avail) return 0;
  const vals = model.state.ach[a.i][1];
  let n = 0;
  a.reqs.forEach((r, i) => { if (!met(r[3], vals[i] ?? 0, r[2]) && readyOf(r)) n++; });
  return n;
}

export function listHtml(): string {
  if (prefs.listMode === 'biome') return biomeListHtml();
  const { pinned, selected } = prefs;
  const q = view.search.trim().toLowerCase();
  const rows = model.idx.achs.map((a) => ({ a, p: progressOf(a) })).filter(({ a, p }) => (!q || a.search.includes(q)) && passesFilter(a, p));
  rows.sort((x, y) => (+pinned.has(y.a.id) - +pinned.has(x.a.id)) || (x.a.cat.localeCompare(y.a.cat)) || (y.p.frac - x.p.frac) || x.a.name.localeCompare(y.a.name));
  let html = '', lastCat: string | null = null, lastPinned: boolean | null = null;
  for (const { a, p } of rows) {
    const pin = pinned.has(a.id);
    const head = pin ? 'Pinned' : a.cat;
    if (head !== lastCat || pin !== lastPinned) { html += '<li class="group-h">' + esc(head) + '</li>'; lastCat = head; lastPinned = pin; }
    const ready = !p.unlocked ? readyCount(a) : 0;
    html += '<li class="ach-item' + (p.unlocked ? ' done' : '') + (a.id === selected ? ' sel' : '') + '" data-id="' + esc(a.id) + '">' +
      '<span class="nm">' + (pin ? '<span class="pin">★</span> ' : '') + esc(a.name) + '</span>' +
      '<span class="pc">' + (ready ? '<span class="rc" title="' + READY_TIP + '">' + ready + ' ready</span> ' : '') + (p.unlocked ? '✓' : esc(p.label)) + '</span>' +
      '<span class="bar"><i style="width:' + (p.frac * 100).toFixed(1) + '%"></i></span></li>';
  }
  if (!rows.length) html = '<li class="empty">' + emptyText() + '</li>';
  return html;
}

// Every requirement of the achievements passing the filter and matching the search, with where it can be progressed.
export function biomeReqs(): BiomeReq[] {
  const q = view.search.trim().toLowerCase();
  const out: BiomeReq[] = [];
  for (const a of model.idx.achs) {
    if (!passesFilter(a, progressOf(a))) continue;
    const st = model.state.ach[a.i], vals = st[1], raw = st[2] || {};
    a.reqs.forEach((r, i) => {
      if (r[0] === 'other') return; // "unlock achievement X": X's own requirements are listed already
      if (q && !(reqTitle(r) + ' ' + a.name).toLowerCase().includes(q)) return;
      const have = vals[i] ?? 0;
      out.push({ a, r, i, have, raw: raw[i], ok: met(r[3], have, r[2]), g: a.bgroup[i], bs: a.biomes[i] });
    });
  }
  return out;
}

function biomeListHtml(): string {
  const by = new Map(BIOME_GROUPS.map((g) => [g, { left: 0, total: 0, ready: 0 }]));
  for (const x of biomeReqs()) {
    const c = by.get(x.g)!;
    c.total++;
    if (!x.ok) { c.left++; if (readyOf(x.r)) c.ready++; }
  }
  let html = '', head: string | null = null;
  for (const [g, c] of by) {
    if (!c.total || (prefs.filter === 'todo' && !c.left)) continue; // To do: skip biomes whose remaining requirements are all met
    const h = g === MULTI_BIOME || g === ANY_BIOME ? 'Not tied to one biome' : 'Only in one biome';
    if (h !== head) { html += '<li class="group-h">' + h + '</li>'; head = h; }
    html += '<li class="ach-item' + (!c.left ? ' done' : '') + (g === prefs.selBiome ? ' sel' : '') + '" data-biome="' + esc(g) + '">' +
      '<span class="nm">' + esc(g) + '</span>' +
      '<span class="pc">' + (c.ready ? '<span class="rc" title="' + READY_TIP + '">' + c.ready + ' ready</span> ' : '') + (c.left ? c.left + ' left' : '✓') + '</span>' +
      '<span class="bar"><i style="width:' + ((c.total - c.left) / c.total * 100).toFixed(1) + '%"></i></span></li>';
  }
  if (!html) html = '<li class="empty">' + emptyText() + '</li>';
  return html;
}
