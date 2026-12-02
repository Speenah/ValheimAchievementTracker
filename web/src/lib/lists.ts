// What the left list shows: achievements, or biomes in the By-biome view.
import { ANY_BIOME, BIOME_GROUPS, MULTI_BIOME } from './biomes';
import { readyOf } from './crafting';
import { met } from './gameEnums';
import { model, type Ach, type ReqItem } from './model.svelte';
import { progressOf, reqTitle, type Progress } from './progress';
import { prefs, view } from './view.svelte';

export interface BiomeReq extends ReqItem { a: Ach; g: string; bs: string[] }
export interface AchRow { a: Ach; p: Progress; pin: boolean; head?: string; ready: number }
export interface BiomeRow { g: string; left: number; total: number; ready: number; head?: string }

export function passesFilter(a: Ach, p: Progress): boolean {
  const { filter, hidden, pinned } = prefs;
  if (filter === 'hidden') return hidden.has(a.id);
  if (hidden.has(a.id)) return false;
  if (filter === 'todo') return !p.unlocked;
  if (filter === 'done') return p.unlocked;
  if (filter === 'pinned') return pinned.has(a.id);
  return true;
}

export function emptyText(): string {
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

// Pinned first, then by category; `head` is set on the first row of each section.
export function achRows(): AchRow[] {
  const { pinned } = prefs;
  const q = view.search.trim().toLowerCase();
  const rows = model.idx.achs.map((a) => ({ a, p: progressOf(a), pin: pinned.has(a.id) })).filter(({ a, p }) => (!q || a.search.includes(q)) && passesFilter(a, p));
  rows.sort((x, y) => (+y.pin - +x.pin) || (x.a.cat.localeCompare(y.a.cat)) || (y.p.frac - x.p.frac) || x.a.name.localeCompare(y.a.name));
  let lastHead: string | null = null, lastPin: boolean | null = null;
  return rows.map(({ a, p, pin }) => {
    const h = pin ? 'Pinned' : a.cat;
    const head = h !== lastHead || pin !== lastPin ? h : undefined;
    lastHead = h; lastPin = pin;
    return { a, p, pin, head, ready: !p.unlocked ? readyCount(a) : 0 };
  });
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

export function biomeRows(): BiomeRow[] {
  const by = new Map<string, BiomeRow>(BIOME_GROUPS.map((g) => [g, { g, left: 0, total: 0, ready: 0 }]));
  for (const x of biomeReqs()) {
    const c = by.get(x.g)!;
    c.total++;
    if (!x.ok) { c.left++; if (readyOf(x.r)) c.ready++; }
  }
  let last: string | null = null;
  const out: BiomeRow[] = [];
  for (const c of by.values()) {
    if (!c.total || (prefs.filter === 'todo' && !c.left)) continue; // To do: skip biomes whose remaining requirements are all met
    const h = c.g === MULTI_BIOME || c.g === ANY_BIOME ? 'Not tied to one biome' : 'Only in one biome';
    out.push({ ...c, head: h !== last ? h : undefined });
    last = h;
  }
  return out;
}
