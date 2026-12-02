// The middle pane: one achievement, or one biome in the By-biome view. HTML strings until the Svelte components replace them.
import { BIOME_GROUPS, BIOME_RANK, ANY_BIOME, MULTI_BIOME, creatureInfo } from '../lib/biomes';
import { categoryOf, gameOrder } from '../lib/categories';
import {
  chestCount, craftable, craftMats, canMake, haveCount, isMakeable, lockInfo, nearbyStation, readyOf, readyOfX,
  routesOf, stationOf, type Station,
} from '../lib/crafting';
import { esc, fmt, humanize } from '../lib/format';
import { met } from '../lib/gameEnums';
import { model, name, type Ach, type ReqItem, type Route } from '../lib/model.svelte';
import { KIND_LABEL, progressOf, reqTitle } from '../lib/progress';
import { prefs, view, type GroupBy } from '../lib/view.svelte';
import type { Mat, Req } from '../lib/types';
import { biomeReqs, type BiomeReq } from './list';

export const BIOME_DESC: Record<string, string> = {
  [MULTI_BIOME]: 'Progress you can make in more than one biome. The chips on each card show where.',
  [ANY_BIOME]: 'Crafting, building, eating and stats you can progress anywhere.',
};

// Starts closed: unlike station groups, its key in `collapsed` marks it open.
export const NOT_CRAFTABLE_OPEN = 'todo:notCraftable:open';

const MOD_TIP = 'Added by this mod. The game still requires it while the mod is installed.';
// The running count behind a best-ever stat (days survived since your last death, for The Survivor).
const CURRENT_TIP = 'Your current run: it restarts at 0 when you die, and only mornings you see in game count. ' +
  'The count on the right is your best run, which is what the achievement needs.';

type Which = 'todo' | 'done';
type CardAch = Pick<Ach, 'i' | 'diff' | 'biomes'>;

// Item/creature name linked to its page on the Valheim wiki (opens in a new tab).
function wiki(k: string): string {
  const n = name(k);
  return '<a class="wiki" href="https://valheim.weirdgloop.org/w/' + esc(encodeURIComponent(n.replace(/ /g, '_'))) + '" target="_blank" rel="noopener" title="Open ' + esc(n) + ' on the wiki">' + esc(n) + '</a>';
}

function modOf(r: Req): string | undefined { return model.idx.modded.get(r[1]); }

export function detailHtml(): string {
  if (prefs.listMode === 'biome') return biomeDetailHtml();
  const { pinned, hidden, selected } = prefs;
  const a = selected && model.idx.byId[selected];
  if (!a) return '<div class="empty">Pick an achievement on the left.</div>';
  const st = model.state.ach[a.i];
  const p = progressOf(a);
  const vals = st[1], raw = st[2] || {};
  const pin = pinned.has(a.id), hid = hidden.has(a.id);

  const items: ReqItem[] = a.reqs.map((r, i) => ({ r, i, have: vals[i] ?? 0, raw: raw[i], ok: met(r[3], vals[i] ?? 0, r[2]) }));
  const todo = items.filter((x) => !x.ok), done = items.filter((x) => x.ok);
  const byMod = new Map<string, number>();
  for (const r of a.reqs) { const m = modOf(r); if (m) byMod.set(m, (byMod.get(m) || 0) + 1); }

  let h = '<div class="d-head"><div><h2>' + esc(a.name) + '</h2><div class="desc">' + esc(a.desc) + '</div></div>' +
    '<div class="actions">' +
    (hid ? '' : '<button class="btn' + (pin ? ' on' : '') + '" data-act="pin">' + (pin ? '★ Pinned' : '☆ Pin') + '</button>') +
    '<button class="btn' + (hid ? ' on' : '') + '" data-act="hide" title="' + (hid ? 'Show it in the lists again' : 'Leave it out of the lists and the By-biome view') + '">' + (hid ? 'Hidden · Unhide' : 'Hide') + '</button></div></div>';
  h += '<div class="tags">' + (p.unlocked ? '<span class="tag good">Unlocked</span>' : '') +
    '<span class="tag">' + esc(a.cat) + '</span>' +
    (a.diff !== 'Any' ? '<span class="tag warn">Needs ' + esc(a.diff) + ' difficulty</span>' : '') +
    (a.secret ? '<span class="tag">Secret</span>' : '') +
    (a.lenient ? '<span class="tag">Build credit is lenient</span>' : '') +
    [...byMod].map(([m, n]) => '<span class="tag mod" title="' + MOD_TIP + '">' + n + ' from ' + esc(m) + '</span>').join('') + '</div>';
  h += '<div class="big-bar"><i style="width:' + (p.frac * 100).toFixed(1) + '%"></i></div>' +
    '<div class="d-sub"><span>' + esc(p.label) + ' requirements met</span><span>' + todo.length + ' left</span></div>';

  if (todo.length > 1 && todo.some((x) => x.r[0] === 'craft' || x.r[0] === 'piece')) h += shoppingList(todo);

  h += '<div class="section-h"><h3>Still needed</h3><span class="ct">' + todo.length + '</span>' + groupControls(todo) + '</div>';
  h += availLine(todo);
  h += todo.length ? reqList(a, todo, 'todo') : '<div class="muted">All requirements met.</div>';
  if (done.length) {
    h += '<div class="section-h"><h3>Done</h3><span class="ct">' + done.length + '</span>' +
      '<button class="btn" data-act="toggleDone">' + (view.showDone ? 'Hide' : 'Show') + '</button></div>';
    if (view.showDone) h += reqList(a, done, 'done');
  }
  return h;
}

function biomeDetailHtml(): string {
  const g = prefs.selBiome;
  if (!g || !BIOME_GROUPS.includes(g)) return '<div class="empty">Pick a biome on the left.</div>';
  const xs = biomeReqs().filter((x) => x.g === g);
  const todo = xs.filter((x) => !x.ok), done = xs.filter((x) => x.ok);
  const achs = new Set(xs.map((x) => x.a));
  const frac = xs.length ? done.length / xs.length : 0;
  let h = '<div class="d-head"><div><h2>' + esc(g) + '</h2><div class="desc">' +
    esc(BIOME_DESC[g] || 'Progress that can only be made in the ' + g + '.') + '</div></div></div>';
  h += '<div class="tags"><span class="tag">' + achs.size + ' achievement' + (achs.size === 1 ? '' : 's') + '</span></div>';
  h += '<div class="big-bar"><i style="width:' + (frac * 100).toFixed(1) + '%"></i></div>' +
    '<div class="d-sub"><span>' + done.length + '/' + xs.length + ' requirements met</span><span>' + todo.length + ' left</span></div>';
  h += '<div class="section-h"><h3>Still needed</h3><span class="ct">' + todo.length + '</span></div>';
  h += todo.length ? biomeAchGroups(g, todo, 'todo') : '<div class="muted">' + (xs.length ? 'All requirements met.' : 'Nothing here for this filter.') + '</div>';
  if (done.length) {
    h += '<div class="section-h"><h3>Done</h3><span class="ct">' + done.length + '</span>' +
      '<button class="btn" data-act="toggleDone">' + (view.showDone ? 'Hide' : 'Show') + '</button></div>';
    if (view.showDone) h += biomeAchGroups(g, done, 'done');
  }
  return h;
}

// One collapsible section per achievement, most requirements left first.
function biomeAchGroups(g: string, xs: BiomeReq[], which: Which): string {
  const m = new Map<Ach, BiomeReq[]>();
  for (const x of xs) { if (!m.has(x.a)) m.set(x.a, []); m.get(x.a)!.push(x); }
  const ordered = [...m.entries()].sort((p, q) => (q[1].length - p[1].length) || p[0].name.localeCompare(q[0].name));
  let h = '';
  for (const [a, list] of ordered) {
    const ck = 'biome:' + g + ':' + which + ':' + a.id;
    const closed = prefs.collapsed.has(ck);
    h += '<div class="grp"><button class="grp-h" data-collapse="' + esc(ck) + '">' +
      '<span class="caret">' + (closed ? '▸' : '▾') + '</span><span class="station">' + esc(a.name) + '</span>' +
      '<span class="ct">' + list.length + '</span>' +
      '<span class="open-ach" data-goto="' + esc(a.id) + '" title="Open this achievement">open →</span></button>';
    if (!closed) h += cards(a, list);
    h += '</div>';
  }
  return h;
}

// Biome sections sort in progression order under 'A–Z'; everything else alphabetically after them.
function rankOf(groupName: string): number { return BIOME_RANK[groupName] ?? 100; }

function lockBadge(r: Req): string {
  const l = lockInfo(r);
  if (!l) return '';
  const parts: string[] = [];
  for (const tok of l.missing) {
    const inChests = chestCount(tok), carried = model.state.inv[tok] || 0;
    const d = model.state.chestDist?.[tok];
    parts.push('pick up ' + esc(name(tok)) + (inChests && !carried ? ' (one is in a nearby chest' + (d != null ? ', ' + fmt(d) + ' m' : '') + ')' : ''));
  }
  if (l.level) parts.push('build ' + esc(name(l.station)) + ' to level ' + l.level);
  return '<span class="ready locked" title="The game unlocks a recipe once you have picked up each of its materials and seen its station at the needed level">🔒 Locked' + (parts.length ? ' · ' + parts.join(', ') : '') + '</span>';
}

function readyBadge(r: Req): string {
  const lb = lockBadge(r);
  if (lb) return lb;
  const st = readyOf(r);
  if (st === 'now') return '<span class="ready now">' + (r[0] === 'piece' ? '✓ Can build now' : '✓ Can craft here') + '</span>';
  if (st === 'mats') {
    const where = stationOf(r);
    const lvl = where.level > 1 ? ' lvl ' + where.level : '';
    return '<span class="ready mats" title="Materials are in your inventory or nearby chests">Materials ready' +
      (r[0] === 'piece' ? (where.name.startsWith('No station') ? '' : ' · needs ' + esc(where.name) + ' nearby') : ' · go to ' + esc(where.name) + lvl) + '</span>';
  }
  return '';
}

function readyBadgeX(x: ReqItem): string {
  if (x.route !== 'cook') return readyBadge(x.r);
  const st = readyOfX(x);
  const c = model.idx.cookBy[x.r[5] || x.r[1]]?.[0];
  if (!st || !c) return '';
  const near = nearbyStation(name(c.station));
  const owner = near && !near.owner ? ' · owned by ' + esc(near.ownerName || 'another player') + ', will not count for you' : '';
  return st === 'now'
    ? '<span class="ready now">✓ Can load here</span>' + (owner ? '<span class="ready locked">' + owner.slice(3) + '</span>' : '')
    : '<span class="ready mats">Have ' + esc(name(c.from)) + ' · go to ' + esc(name(c.station)) + '</span>';
}

function availLine(list: ReqItem[]): string {
  if (!list.some((x) => isMakeable(x.r))) return '';
  const av = model.state.avail;
  if (!av) return '<div class="avail-line muted">Equip a hammer/cultivator or stand at a workstation to check what you can craft or build (counts nearby chests).</div>';
  const where = av.station ? 'at ' + esc(av.station) + (av.level ? ' (level ' + av.level + ')' : '') : 'holding ' + esc(av.tool);
  const n = list.filter((x) => readyOf(x.r)).length;
  const now = list.filter((x) => readyOf(x.r) === 'now').length;
  const v = av.verify;
  return '<div class="avail-line"><b>' + n + '</b> have materials, <b>' + now + '</b> makeable right here · checked ' + esc(av.time) + ' ' + where +
    (av.chests >= 0 ? ' · ' + av.chests + ' chests counted' : '') +
    (v && v.mismatches ? ' · <span class="note bad" title="Last: ' + esc(v.last || '') + '">' + v.mismatches + ' of ' + v.checked + ' spot-checks disagreed with the game</span>' : v && v.checked ? ' · <span title="Recipes re-checked with the game\'s own (mod-patched) check">' + v.checked + ' spot-checks match the game</span>' : '') +
    '</div>';
}

// Group key for a requirement under the given grouping.
function groupOf(r: Req, mode: GroupBy | 'category', route?: Route): Station {
  if (mode === 'category') {
    const tok = r[5] || r[1];
    if (r[0] === 'craft' || r[0] === 'food' || r[0] === 'pickup') {
      if (model.catalog.itemInfo?.[tok]) return { ...categoryOf(tok), level: stationOf(r).level };
      if (model.idx.cookBy[tok]) return { name: 'Food › Cooked', rank: 2.5, level: 0 };
    }
    if (r[0] === 'piece') {
      const p = (model.idx.piecesBy[r[1]] || [])[0];
      if (p) return { name: name(p.tool) + ' › ' + humanize(p.cat), rank: 50, level: 0 };
    }
  }
  return stationOf(r, route);
}

export function groupControls(list: Pick<ReqItem, 'r'>[]): string {
  const { groupBy, groupSort, hideUncraftable, nestCat } = prefs;
  const hideBtn = !list.some((x) => isMakeable(x.r)) ? ''
    : !model.state.avail ? '<button class="btn small" disabled title="Equip a hammer/cultivator or stand at a workstation first, so the game can count your materials">Hide not craftable</button>'
      : '<button class="btn small' + (hideUncraftable ? ' on' : '') + '" data-act="hideUncraftable" title="Move items you lack the materials for (counting nearby chests) into a Not craftable section">Hide not craftable</button>';
  if (list.length < 2) return hideBtn ? '<span class="grp-ctl">' + hideBtn + '</span>' : '';
  return '<span class="grp-ctl">' +
    '<span class="seg small"><button data-group="station" class="' + (groupBy === 'station' ? 'on' : '') + '">By station</button>' +
    '<button data-group="category" class="' + (groupBy === 'category' ? 'on' : '') + '">By category</button>' +
    '<button data-group="none" class="' + (groupBy === 'none' ? 'on' : '') + '">Flat</button></span>' +
    hideBtn +
    (groupBy === 'station' && list.some((x) => ['craft', 'food'].includes(x.r[0])) ? '<button class="btn small' + (nestCat ? ' on' : '') + '" data-act="nestCat" title="Split each station into categories">+ Categories</button>' : '') +
    (groupBy !== 'none' ? '<span class="seg small"><button data-gsort="count" class="' + (groupSort === 'count' ? 'on' : '') + '">Most left</button>' +
      '<button data-gsort="name" class="' + (groupSort === 'name' ? 'on' : '') + '">' + (list.some((x) => x.r[0] === 'kill') ? 'Progression' : groupBy === 'category' ? 'Game order' : 'A–Z') + '</button></span>' : '') +
    '</span>';
}

function splitRoutes(list: ReqItem[]): ReqItem[] {
  if (prefs.groupBy !== 'station') return list.map((x) => (routesOf(x.r).join() === 'cook' ? { ...x, route: 'cook' } : x));
  const out: ReqItem[] = [];
  for (const x of list) {
    const routes = routesOf(x.r);
    if (routes.length < 2) { out.push(routes[0] === 'cook' ? { ...x, route: 'cook' } : x); continue; }
    for (const route of routes) {
      const other = routes.find((o) => o !== route);
      out.push({ ...x, route, alsoAt: stationOf(x.r, other).name });
    }
  }
  return out;
}

export function reqList(a: CardAch, list: ReqItem[], which: Which): string {
  const { groupBy, nestCat } = prefs;
  const levels: (GroupBy | 'category')[] = groupBy === 'station' && nestCat ? ['station', 'category'] : [groupBy];
  if (prefs.hideUncraftable && which === 'todo' && model.state.avail) {
    // Only craft/build items are filtered; kills, pickups etc. stay visible.
    list = splitRoutes(list);
    const hidden = list.filter((x) => isMakeable(x.r) && !readyOfX(x));
    list = list.filter((x) => !isMakeable(x.r) || readyOfX(x));
    const shown = !list.length ? '<div class="muted">Nothing craftable with what you and nearby chests have.</div>'
      : groupBy === 'none' || list.length < 2 ? cards(a, list)
        : groupLevel(a, list, levels, 0, which);
    return shown + notCraftableSection(a, hidden);
  }
  if (groupBy === 'none' || list.length < 2) return cards(a, list);
  // Stations can carry category sub-sections inside them.
  return groupLevel(a, splitRoutes(list), levels, 0, which);
}

function notCraftableSection(a: CardAch, xs: ReqItem[]): string {
  if (!xs.length) return '';
  const open = prefs.collapsed.has(NOT_CRAFTABLE_OPEN);
  return '<div class="grp"><button class="grp-h" data-collapse="' + NOT_CRAFTABLE_OPEN + '">' +
    '<span class="caret">' + (open ? '▾' : '▸') + '</span><span class="station">Not craftable</span>' +
    '<span class="ct">' + xs.length + '</span></button>' + (open ? cards(a, xs) : '') + '</div>';
}

function groupLevel(a: CardAch, list: ReqItem[], levels: (GroupBy | 'category')[], depth: number, keyPrefix: string): string {
  const mode = levels[depth];
  const groups = new Map<string, ReqItem[]>();
  const groupRank: Record<string, number | undefined> = {};
  for (const x of list) {
    const st = groupOf(x.r, mode, x.route);
    if (depth === 0) x.level = st.level;
    if (!groups.has(st.name)) { groups.set(st.name, []); groupRank[st.name] = st.rank; }
    groups.get(st.name)!.push(x);
  }
  const last = depth === levels.length - 1;
  // A single sub-section adds nothing: show its items directly.
  if (depth > 0 && groups.size < 2) return cards(a, list);
  const byRank = (g1: [string, ReqItem[]], g2: [string, ReqItem[]]) => (((groupRank[g1[0]] ?? rankOf(g1[0])) - (groupRank[g2[0]] ?? rankOf(g2[0]))) || g1[0].localeCompare(g2[0]));
  const ordered = [...groups.entries()].sort((g1, g2) =>
    depth > 0 || prefs.groupSort === 'name' ? byRank(g1, g2) : (g2[1].length - g1[1].length) || g1[0].localeCompare(g2[0]));
  let h = '';
  for (const [gName, xs] of ordered) {
    const ck = keyPrefix + ':' + gName;
    const closed = prefs.collapsed.has(ck);
    const maxLvl = Math.max(...xs.map((x) => x.level ?? 0));
    const near = depth === 0 && mode === 'station' ? nearbyStation(gName) : null;
    h += '<div class="grp' + (depth ? ' sub-grp' : '') + '"><button class="grp-h" data-collapse="' + esc(ck) + '">' +
      '<span class="caret">' + (closed ? '▸' : '▾') + '</span><span class="station">' + esc(gName) + '</span>' +
      '<span class="ct">' + xs.length + '</span>' +
      (maxLvl > 1 ? '<span class="lvl">up to level ' + maxLvl + '</span>' : '') +
      (near ? '<span class="near">nearby' + (near.level ? ', level ' + near.level : '') + ' · ' + fmt(near.dist) + ' m</span>' : '') +
      '</button>';
    if (!closed) h += last ? cards(a, xs) : groupLevel(a, xs, levels, depth + 1, ck);
    h += '</div>';
  }
  return h;
}

// Within a section: "Can craft here" first, then "Materials ready", then the rest; then game order, station level and name.
const READY_ORDER: Record<string, number> = { now: 0, mats: 1 };
function readyRank(x: ReqItem): number { return READY_ORDER[readyOfX(x) ?? ''] ?? 2; }

function cards(a: CardAch, xs: ReqItem[]): string {
  xs.sort((p, q) => (readyRank(p) - readyRank(q)) || gameOrder(p.r, q.r) || ((p.level ?? 0) - (q.level ?? 0)) || reqTitle(p.r).localeCompare(reqTitle(q.r)));
  return '<div class="reqs">' + xs.map((x) => reqCard(a, x)).join('') + '</div>';
}

// The bait a fish bites on, likeliest first (catalog.fishBaits, from the game's fish data).
// Bait you carry is ticked; bait in a nearby chest says so, like "Materials ready".
function baitChips(tok: string): string {
  return (model.catalog.fishBaits?.[tok] || []).map((b) => {
    if (model.state.inv[b]) return '<span class="biome bait have" title="Bait, in your inventory">✓ ' + esc(name(b)) + '</span>';
    if (chestCount(b)) {
      const d = model.state.chestDist?.[b];
      return '<span class="biome bait chest" title="Bait, in a nearby chest">' + esc(name(b)) + ' · in a nearby chest' + (d != null ? ', ' + fmt(d) + ' m' : '') + '</span>';
    }
    return '<span class="biome bait" title="Bait">' + esc(name(b)) + '</span>';
  }).join('');
}

function biomeChips(tok: string): string {
  const c = creatureInfo(tok);
  let h = c.biomes.map((b) => '<span class="biome">' + esc(b) + '</span>').join('');
  const realRaids = c.raids.filter((r) => !r.startsWith('Hildir'));
  if (realRaids.length) h += '<span class="biome raid" title="' + esc(realRaids.join(', ')) + '">' + (c.biomes.length ? 'also in raids' : 'Raids only') + '</span>';
  if (c.boss) h += '<span class="biome boss">Boss</span>';
  if (!c.known && !realRaids.length) h += '<span class="biome unk">Biome unknown</span>';
  return h;
}

export function reqCard(a: CardAch, x: ReqItem): string {
  const { r, i, have, raw, ok } = x;
  const [kind, , need] = r;
  const valText = need > 1 || have > 1 ? fmt(Math.min(have, need)) + ' / ' + fmt(need) : (ok ? 'done' : 'not yet');
  const chips = kind === 'kill' ? biomeChips(r[1]) :
    a.biomes[i].map((b) => '<span class="biome">' + esc(b) + '</span>').join('') + (kind === 'pickable' ? baitChips(r[5] || r[1]) : '');
  const mod = modOf(r);
  let h = '<div class="req' + (ok ? ' met' : '') + (view.flashKeys.has(a.i + ':' + i) ? ' flash' : '') + '">' +
    '<div class="req-top"><span class="check">' + (ok ? '✓' : '') + '</span>' +
    '<span class="req-name">' + esc(reqTitle(r)) + '</span><span class="req-kind">' + esc(KIND_LABEL[kind] || kind) + '</span>' +
    (mod ? '<span class="modtag" title="' + MOD_TIP + '">' + esc(mod) + '</span>' : '') +
    (chips ? '<span class="biomes">' + chips + '</span>' : '') +
    (!ok ? readyBadgeX(x) : '') +
    (x.alsoAt ? '<span class="also">also at ' + esc(x.alsoAt) + '</span>' : '') +
    (!ok ? currentRun(r) : '') +
    '<span class="req-val">' + valText + '</span></div>';
  if (!ok) {
    const src = sources(r, 'r' + a.i + '_' + i + (x.route || ''), x.route);
    if (raw != null && raw > have && a.diff === 'Any') src.unshift('<div class="note bad">Recorded ' + fmt(raw) + '× in raw stats but not for achievements. The game blocked credit (cheat flag, or a mod setting).</div>');
    if (raw != null && raw > have && a.diff !== 'Any') src.unshift('<div class="note">Done ' + fmt(raw) + '× on other difficulties; only ' + esc(a.diff) + ' worlds count.</div>');
    if (src.length) h += '<div class="src">' + src.join('') + '</div>';
  }
  return h + '</div>';
}

function currentRun(r: Req): string {
  const now = model.state.current?.[r[1]];
  return now != null ? '<span class="current" title="' + CURRENT_TIP + '">now ' + fmt(now) + '/' + fmt(r[2]) + '</span>' : '';
}

// Where/how to satisfy a requirement.
function sources(r: Req, path: string, route?: Route): string[] {
  const { catalog, idx } = model;
  const [kind, key, , , , item] = r;
  const out: string[] = [];
  const tok = item || key;
  if (kind === 'craft') {
    out.push(...makeRows(tok, path, 0, true, route));
    if (!out.length) out.push('<div class="muted">No recipe or cooking station in this game makes it.</div>');
  } else if (kind === 'food') {
    out.push(...makeRows(tok, path, 0, false, route));
  } else if (kind === 'piece') {
    for (const p of idx.piecesBy[key] || []) {
      out.push('<div class="src-row"><span class="station">' + esc(name(p.tool)) + '</span><span class="arrow">›</span>' + esc(humanize(p.cat)) +
        (p.station ? ' <span class="muted">· near</span> <span class="station">' + esc(name(p.station)) + '</span>' : '') +
        '</div><div class="src-row">' + matChips(p.mats, path + 'p') + '</div>');
    }
    if (!out.length) out.push('<div class="muted">Not in any build menu right now.</div>');
  } else if (kind === 'pickup') {
    const by = catalog.drops[tok];
    if (by?.length) out.push('<div class="src-row"><span class="muted">Dropped by</span> ' + by.map((c) => '<span class="mat">' + wiki(c) + '</span>').join(' ') + '</div>');
    out.push(...makeRows(tok, path, 0, false));
    out.push(invNote(tok));
  } else if (kind === 'pickable') {
    const at = catalog.pickables[key];
    if (at?.length) out.push('<div class="src-row"><span class="muted">Harvest from</span> ' + at.map((c) => '<span class="mat">' + wiki(c) + '</span>').join(' ') + '</div>');
  } else if (kind === 'other') {
    const o = idx.byId[key];
    if (o) out.push('<div class="src-row"><button class="btn" data-goto="' + esc(o.id) + '">Open ' + esc(o.name) + ' →</button></div>');
  } else if (kind === 'kill') {
    const c = creatureInfo(key);
    if (c.how) out.push('<div class="src-row muted">' + esc(c.how) + '</div>');
    const ev = c.raids.filter((x) => !c.how || x !== c.how);
    if (ev.length) out.push('<div class="src-row muted">' + (c.biomes.length || c.how ? 'Also from: ' : 'Only from: ') + ev.map(esc).join(', ') + '</div>');
  } else if (kind === 'worldkey') {
    out.push('<div class="muted">World progress key <code>' + esc(key) + '</code>, usually set by beating a boss.</div>');
  }
  return out.filter(Boolean);
}

function invNote(tok: string): string {
  const n = model.state.inv[tok] || 0;
  return n ? '<div class="src-row muted">You are carrying ' + n + '.</div>' : '';
}

// Recipe / cooking / fermenting rows for an item, with expandable material trees.
// route: 'recipe' = crafting stations only, 'cook' = cooking-type machines only, undefined = everything.
function makeRows(tok: string, path: string, depth: number, forCraft: boolean, route?: Route): string[] {
  const { catalog, idx } = model;
  const rows: string[] = [];
  for (const rc of route === 'cook' ? [] : catalog.recipes[tok] || []) {
    if (!craftable(rc)) continue; // upgrade-only recipes live on the Upgrade tab
    rows.push('<div class="src-row"><span class="station">' + esc(rc.station ? name(rc.station) : 'Inventory (no station)') + '</span>' +
      (rc.station && rc.level > 1 ? '<span class="lvl">level ' + rc.level + '</span>' : '') +
      (rc.amount > 1 ? '<span class="muted">makes ' + rc.amount + '</span>' : '') +
      '<span class="arrow">←</span>' + (rc.oneOf ? '<span class="muted">any one of</span>' : '') + matChips(craftMats(rc), path + 'm', depth) + '</div>');
  }
  for (const c of route === 'recipe' ? [] : idx.cookBy[tok] || []) {
    rows.push('<div class="src-row"><span class="station">' + esc(name(c.station)) + '</span><span class="lvl">' + fmt(c.secs) + ' s' + (c.fuel ? ', needs fuel' : '') + '</span>' +
      '<span class="arrow">←</span>' + matChips([[c.from, 1, 0]], path + 'c', depth) + '</div>' +
      (forCraft && depth === 0 ? '<div class="note">Credit goes to whoever owns the station. Take the item off a station you placed, or one showing “you own it” under Nearby stations.</div>' : ''));
  }
  for (const f of route === 'recipe' ? [] : idx.fermentBy[tok] || []) {
    rows.push('<div class="src-row"><span class="station">' + esc(name(f.station)) + '</span><span class="lvl">makes ' + f.produced + '</span>' +
      '<span class="arrow">←</span>' + matChips([[f.from, 1, 0]], path + 'f', depth) + '</div>' +
      (forCraft && depth === 0 ? '<div class="note">Fermenter output does not count as crafting.</div>' : ''));
  }
  if (depth > 0) for (const s of idx.smeltBy[tok] || []) {
    rows.push('<div class="src-row"><span class="station">' + esc(name(s.station)) + '</span><span class="arrow">←</span>' + matChips([[s.from, 1, 0]], path + 's', depth) + '</div>');
  }
  return rows;
}

function matChips(mats: Mat[], path: string, depth = 0): string {
  let h = '';
  const subs: string[] = [];
  mats.forEach(([tok, amt], k) => {
    if (amt <= 0) return; // upgrade-only material, not needed for the first craft
    const have = haveCount(tok), inChests = chestCount(tok);
    const key = path + '.' + k;
    const exp = depth < 4 && canMake(tok);
    const open = view.expanded.has(key);
    h += '<span class="mat ' + (have >= amt ? 'have' : have > 0 ? 'short' : '') + (exp ? ' expand' : '') + '"' + (exp ? ' data-exp="' + esc(key) + '"' : '') + ' title="' + (have - inChests) + ' carried' + (model.state.avail ? ' + ' + inChests + ' in nearby chests' : '') + '">' +
      (exp ? (open ? '▾ ' : '▸ ') : '') + wiki(tok) + ' <span class="n">' + have + '/' + amt + '</span></span>';
    if (open) subs.push('<div class="sub">' + makeRows(tok, key, depth + 1, false).join('') + '</div>');
  });
  return h + (subs.length ? '</div>' + subs.join('') + '<div class="src-row">' : '');
}

// Total materials for every remaining craft/build requirement (first recipe of each).
function shoppingList(todo: ReqItem[]): string {
  const { catalog, idx } = model;
  const need: Record<string, number> = {};
  let count = 0;
  for (const { r } of todo) {
    const tok = r[5] || r[1];
    let mats: Mat[] | undefined;
    if (r[0] === 'craft') {
      const rc = (catalog.recipes[tok] || []).find(craftable);
      if (rc) mats = rc.oneOf ? craftMats(rc).slice(0, 1) : craftMats(rc);
      else if (idx.cookBy[tok]) mats = [[idx.cookBy[tok][0].from, 1, 0]];
    } else if (r[0] === 'piece') mats = (idx.piecesBy[r[1]] || [])[0]?.mats;
    if (!mats) continue;
    count++;
    for (const [m, amt] of mats) if (amt > 0) need[m] = (need[m] || 0) + amt;
  }
  if (!count) return '';
  const entries = Object.entries(need);
  const short = entries.filter(([tok, amt]) => haveCount(tok) < amt).length;
  const head = '<div class="section-h"><h3>Materials for everything left</h3><span class="ct">' + count + ' items · ' + entries.length + ' materials, ' + short + ' short</span>' +
    '<button class="btn" data-act="toggleShop">' + (prefs.shopOpen ? 'Hide' : 'Show') + '</button></div>';
  if (!prefs.shopOpen) return head;
  const chips = entries.sort((x, y) => name(x[0]).localeCompare(name(y[0]))).map(([tok, amt]) => {
    const have = haveCount(tok);
    return '<span class="mat ' + (have >= amt ? 'have' : have > 0 ? 'short' : '') + '">' + wiki(tok) + ' <span class="n">' + have + '/' + amt + '</span></span>';
  }).join('');
  return head + '<div class="shopping">' + chips + '</div>';
}
