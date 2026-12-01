// Achievement Tracker page. Served from disk by the in-game host: edit and refresh, no restart.
// Data: /api/catalog (static per session) and /api/state (polled every second).
'use strict';

const POLL_MS = 1000;
const KILL_MODS = ['', 'unarmed', 'with magic', 'ranged', 'melee'];
// Biome flags (Heightmap.Biome) in progression order.
const BIOMES = [[1, 'Meadows'], [8, 'Black Forest'], [2, 'Swamp'], [4, 'Mountains'], [16, 'Plains'], [512, 'Mistlands'], [32, 'Ashlands'], [64, 'Deep North'], [256, 'Ocean']];
const BIOME_RANK = Object.fromEntries(BIOMES.map(([, n], i) => [n, i]));

// Where/how to find creatures. World spawns and LOCATION_SPAWNS win over 'b' here.
// Keyed by creature name token.
// Edit freely: the page reloads from disk. 'b' = biomes, 'how' = short hint. Unsure ones are marked as such.
const SUMMON = 'Summoned (any biome)';
const KALL = 'Summoned during the Kall Fimbulbringer fight';
const CREATURE_OVERRIDES = {
  '$enemy_eikthyr': { b: ['Meadows'], how: 'Boss altar' },
  '$enemy_gdking': { b: ['Black Forest'], how: 'Boss altar' },
  '$enemy_bonemass': { b: ['Swamp'], how: 'Boss altar' },
  '$enemy_dragon': { b: ['Mountains'], how: 'Boss altar' },
  '$enemy_goblinking': { b: ['Plains'], how: 'Boss altar' },
  '$enemy_seekerqueen': { b: ['Mistlands'], how: 'Boss altar' },
  '$enemy_fader': { b: ['Ashlands'], how: 'Boss altar' },
  '$enemy_frozenking': { b: ['Deep North'], how: 'Boss (Kall Fimbulbringer)' },
  '$enemy_frozenking_p3': { b: ['Deep North'], how: 'Boss, final phase' },
  '$enemy_aspect_eikthyr': { b: ['Deep North'], how: KALL },
  '$enemy_aspect_gdking': { b: ['Deep North'], how: KALL },
  '$enemy_aspect_bonemass': { b: ['Deep North'], how: KALL },
  '$enemy_aspect_dragon': { b: ['Deep North'], how: KALL },
  '$enemy_aspect_goblinking': { b: ['Deep North'], how: KALL },
  '$enemy_aspect_seekerqueen': { b: ['Deep North'], how: KALL },
  '$enemy_aspect_fader': { b: ['Deep North'], how: KALL },
  '$enemy_root': { b: ['Black Forest'], how: 'Summoned by The Elder (also during the Kall fight)' },
  '$enemy_charred_melee_Fader': { b: ['Ashlands'], how: 'Summoned during the Fader fight' },
  '$enemy_charred_melee_Dyrnwyn': { b: ['Ashlands'], how: 'Miniboss (Lord Reto)' },
  '$enemy_goblin_hildir': { b: ['Plains'], how: "Hildir's quest: Sealed Tower" },
  '$enemy_goblinbrute_hildircombined': { b: ['Plains'], how: "Hildir's quest: Sealed Tower" },
  '$enemy_skeletonfire': { b: ['Black Forest'], how: "Hildir's quest: Smouldering Tomb" },
  '$enemy_fenringcultist_hildir': { b: ['Mountains'], how: "Hildir's quest: Howling Cavern" },
  '$enemy_fenringcultist': { b: ['Mountains'], how: 'Mountain caves' },
  '$enemy_skeletonpoison': { b: ['Black Forest', 'Swamp'], how: 'Burial chambers and sunken crypts' },
  '$enemy_charred_mage': { b: ['Ashlands'], how: 'Charred fortresses' },
  '$enemy_charred_twitcher_summoned': { b: ['Ashlands'], how: 'Summoned by Charred Warlocks' },
  '$enemy_dvergr_mage': { b: ['Mistlands'], how: 'Dvergr outposts' },
  '$enemy_blobtar': { b: ['Plains'], how: 'Tar pits' },
  '$enemy_ulv': { b: ['Mountains'], how: 'Mountain caves' },
  '$enemy_boarpiggy': { b: ['Meadows'], how: 'Bred from tamed boars' },
  '$enemy_wolfcub': { b: ['Mountains'], how: 'Bred from tamed wolves' },
  '$enemy_loxcalf': { b: ['Plains'], how: 'Bred from tamed lox' },
  '$enemy_moosecalf': { b: ['Deep North'], how: 'Bred from tamed moose (biome unconfirmed)' },
  '$enemy_asksvin_hatchling': { b: ['Ashlands'], how: 'Hatched from asksvin eggs' },
  '$enemy_hen': { b: [], how: 'Hatched from eggs (any biome)' },
  '$enemy_chicken': { b: [], how: 'Hatched from eggs (any biome)' },
  '$enemy_trollfrost': { b: ['Deep North'], how: 'Deep North (no regular spawn found)' },
  '$enemy_blobfrost': { b: ['Deep North'], how: 'Deep North (no regular spawn found)' },
  '$spiritcaller_bjorn': { b: [], how: SUMMON + ' with the Spirit Caller staff' },
  '$spiritcaller_boar': { b: [], how: SUMMON + ' with the Spirit Caller staff' },
  '$spiritcaller_moose': { b: [], how: SUMMON + ' with the Spirit Caller staff' },
  '$spiritcaller_wolf': { b: [], how: SUMMON + ' with the Spirit Caller staff' },
  '$enemy_skeleton_summoned': { b: [], how: SUMMON + ' with the Dead Raiser staff' },
  '$enemy_summonedtroll': { b: [], how: SUMMON + ' with the Staff of the Wild' },
  '$piece_trainingdummy': { b: [], how: 'Build a training dummy and break it' },
};

// Biomes of creatures that spawn in locations and dungeons (Bog Witch's hut, Winding Tunnels, crypts, boss
// altars, ...), which the catalog's zone spawn lists miss. Only biomes the world spawns don't already give.
// Read from the CreatureSpawner, SpawnArea and OfferingBowl components of every location and dungeon room in
// Valheim 1.0.15. Add new ones by hand. Keyed by creature name token; the comments name the prefabs.
const LOCATION_SPAWNS = {
  '$enemy_bat': ['Mountains'], // Bat
  '$enemy_blobmork': ['Deep North'], // BlobMork
  '$enemy_blobtar': ['Plains'], // BlobTar
  '$enemy_bonemass': ['Swamp'], // Bonemass
  '$enemy_charred_mage': ['Ashlands'], // Charred_Mage
  '$enemy_charred_melee_Dyrnwyn': ['Ashlands'], // Charred_Melee_Dyrnwyn
  '$enemy_dragon': ['Mountains'], // Dragon
  '$enemy_draugr': ['Meadows', 'Swamp'], // Draugr, Draugr_Ranged
  '$enemy_draugrelite': ['Meadows', 'Swamp'], // Draugr_Elite
  '$enemy_dvergr_deepnorth': ['Deep North'], // DvergerDeepNorth
  '$enemy_dvergr_mage': ['Mistlands'], // DvergerMage
  '$enemy_eikthyr': ['Meadows'], // Eikthyr
  '$enemy_elakingmole': ['Deep North'], // ElakingMole
  '$enemy_fader': ['Ashlands'], // Fader
  '$enemy_fenringcultist': ['Mountains'], // Fenring_Cultist
  '$enemy_fenringcultist_hildir': ['Mountains'], // Fenring_Cultist_Hildir
  '$enemy_frozenking': ['Deep North'], // FrozenKing
  '$enemy_gdking': ['Black Forest'], // gd_king
  '$enemy_ghost': ['Black Forest'], // Ghost
  '$enemy_goblin_deepnorth': ['Deep North'], // GoblinDeepNorth
  '$enemy_goblinbrute_hildircombined': ['Plains'], // GoblinBruteBros
  '$enemy_goblinking': ['Plains'], // GoblinKing
  '$enemy_goblinshaman': ['Plains'], // GoblinShaman
  '$enemy_greydwarf': ['Meadows', 'Black Forest'], // Greydwarf
  '$enemy_kvastur': ['Swamp'], // BogWitchKvastur
  '$enemy_seekerqueen': ['Mistlands'], // SeekerQueen
  '$enemy_skeletonfire': ['Black Forest'], // Skeleton_Hildir
  '$enemy_skeletonpoison': ['Black Forest'], // Skeleton_Poison
  '$enemy_surtling': ['Swamp'], // Surtling
  '$enemy_ulv': ['Mountains'], // Ulv
};

const flagNames = (f) => BIOMES.filter(([b]) => f & b).map(([, n]) => n);

// Stats tied to biomes (By-biome view). [] = not biome-specific. Tree stats not listed here come from the
// game's vegetation data (catalog.treeBiomes). Edit freely.
const STAT_BIOMES = {
  DeathByAshlandsOcean: ['Ashlands'], DeathByAshlandsLava: ['Ashlands'],
  DeathByDrawBridge: ['Ashlands'],            // Charred fortress drawbridges
  DeathByFreezing: ['Mountains', 'Deep North'],
  DeathByStalagtite: ['Mountains'],           // frost caves
  DeathByPoisoned: ['Black Forest', 'Swamp'],
  DeathByEdgeOfWorld: ['Ocean'],
  LeviathanSink: ['Ocean'],
  Tree: [],
};
// Fish with no world spawn in the game data (the page uses catalog.fishBiomes first).
const FISH_FALLBACK = { '$animal_fish4': ['Mountains'] }; // Tetra: frost caves
const MULTI_BIOME ='Multiple biomes', ANY_BIOME = 'Anywhere';
const BIOME_GROUPS = [...BIOMES.map(([, n]) => n), MULTI_BIOME, ANY_BIOME];

// Biomes a requirement can be progressed in ([] = anywhere / not biome-specific).
function reqBiomes(r) {
  const [kind, key, , , , item] = r;
  const tok = item || key;
  if (kind === 'kill') return creatureInfo(key).biomes;
  if (kind === 'stat') return STAT_BIOMES[key] || (catalog.treeBiomes?.[key] ? flagNames(catalog.treeBiomes[key]) : []);
  if (kind === 'pickable') return catalog.fishBiomes?.[tok] ? flagNames(catalog.fishBiomes[tok]) : FISH_FALLBACK[tok] || [];
  if (kind === 'pickup') {
    if (canMake(tok)) return [];
    const s = new Set();
    for (const c of catalog.drops[tok] || []) for (const b of creatureInfo(c).biomes) s.add(b);
    return BIOMES.map(([, n]) => n).filter((n) => s.has(n));
  }
  return [];
}
function biomeGroupOf(bs) { return bs.length === 1 ? bs[0] : bs.length ? MULTI_BIOME : ANY_BIOME; }

// Where a creature lives: natural, location and dungeon spawns and raids from game data, then overrides.
function creatureInfo(tok) {
  let nat = 0, raid = 0, boss = false;
  const raids = new Set(), prefabs = [];
  for (const [pf, v] of Object.entries(catalog.creatures || {})) {
    if (v[0] !== tok) continue;
    prefabs.push(pf); nat |= v[2]; raid |= v[3]; boss ||= v[4];
    for (const r of v[5]) raids.add(r);
  }
  const o = CREATURE_OVERRIDES[tok];
  // Raid events are flagged for every biome (they happen at your base), so only their names are useful.
  const spawn = new Set([...flagNames(nat), ...(LOCATION_SPAWNS[tok] || [])]);
  const biomes = spawn.size ? BIOMES.map(([, n]) => n).filter((n) => spawn.has(n)) : o ? o.b : [];
  // A creature with a regular spawn isn't a raid creature, so only Hildir's quest events stay listed for it.
  const evs = [...raids].filter((r) => !biomes.length || r.startsWith('hildir'));
  return { biomes, raids: evs.map(eventName), boss, how: o?.how || '', known: !!(biomes.length || o), prefabs };
}

const EVENT_NAMES = {
  hildirboss1: "Hildir's quest: Smouldering Tomb",
  hildirboss2: "Hildir's quest: Howling Cavern",
  hildirboss3: "Hildir's quest: Sealed Tower",
};
function eventName(id) { return EVENT_NAMES[id] || humanize(id) + ' raid'; }

// The bait a fish bites on, likeliest first (catalog.fishBaits, from the game's fish data).
// Bait you carry is ticked; bait in a nearby chest says so, like "Materials ready".
function baitChips(tok) {
  return (catalog.fishBaits?.[tok] || []).map((b) => {
    if (state.inv[b]) return '<span class="biome bait have" title="Bait, in your inventory">✓ ' + esc(name(b)) + '</span>';
    if (chestCount(b)) {
      const d = state.chestDist?.[b];
      return '<span class="biome bait chest" title="Bait, in a nearby chest">' + esc(name(b)) + ' · in a nearby chest' + (d != null ? ', ' + fmt(d) + ' m' : '') + '</span>';
    }
    return '<span class="biome bait" title="Bait">' + esc(name(b)) + '</span>';
  }).join('');
}

function biomeChips(tok) {
  const c = creatureInfo(tok);
  let h = c.biomes.map((b) => '<span class="biome">' + esc(b) + '</span>').join('');
  const realRaids = c.raids.filter((r) => !r.startsWith("Hildir"));
  if (realRaids.length) h += '<span class="biome raid" title="' + esc(realRaids.join(', ')) + '">' + (c.biomes.length ? 'also in raids' : 'Raids only') + '</span>';
  if (c.boss) h += '<span class="biome boss">Boss</span>';
  if (!c.known && !realRaids.length) h += '<span class="biome unk">Biome unknown</span>';
  return h;
}

const KIND_LABEL = {
  stat: 'Stat', world: 'World', worldkey: 'Progress', command: 'Command', kill: 'Kill',
  pickup: 'Pick up', craft: 'Craft', pickable: 'Harvest', food: 'Eat', piece: 'Build', other: 'Achievement',
};

let catalog = null;       // raw catalog
let idx = null;           // derived lookup tables
let state = null;         // latest state
let prevValues = null;    // previous per-achievement values, for the feed
let selected = load('sel', null);
let filter = load('filter', 'todo');
let pinned = new Set(load('pinned', []));
let hidden = new Set(load('hidden', [])); // achievements left out of every list except the Hidden filter
let expanded = new Set();
let showDone = false;
let shopOpen = load('shopOpen', false);
let groupBy = load('groupBy', 'station');   // 'station' | 'none'
let groupSort = load('groupSort', 'count'); // 'count' | 'name'
let collapsed = new Set(load('collapsed', []));
let hideUncraftable = load('hideUncraftable', false); // hide craft/build items you lack materials for
let nestCat = load('nestCat', false); // category sub-sections inside station groups
let listMode = load('listMode', 'ach'); // left list: 'ach' = achievements, 'biome' = requirements grouped by biome
let selBiome = load('selBiome', null);
let feed = [];
let feedTick = 0;          // one per state update, so a stat shared by several achievements is added once
let flashKeys = new Set();

function load(k, d) { try { const v = localStorage.getItem('at.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } }
function save(k, v) { try { localStorage.setItem('at.' + k, JSON.stringify(v)); } catch { } }
const $ = (id) => document.getElementById(id);
function setHtml(el, html) { if (el._html !== html) { el._html = html; el.innerHTML = html; } }
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => n >= 10000 ? Math.round(n).toLocaleString() : Number.isInteger(n) ? String(n) : n.toFixed(n < 10 ? 1 : 0);
const name = (k) => (k && catalog.names[k]) || humanize(k);
// Item/creature name linked to its page on the Valheim wiki (opens in a new tab).
const wiki = (k) => { const n = name(k); return '<a class="wiki" href="https://valheim.weirdgloop.org/w/' + esc(encodeURIComponent(n.replace(/ /g, '_'))) + '" target="_blank" rel="noopener" title="Open ' + esc(n) + ' on the wiki">' + esc(n) + '</a>'; };
function humanize(k) {
  if (!k) return '';
  return String(k).replace(/^\$\w+?_/, '').replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());
}
function met(op, have, need) {
  switch (op) { case 1: return have <= need; case 2: return have === need; case 3: return have !== need; default: return have >= need; }
}

// ------------------------------------------------------------------ data

async function getJson(url) {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error((await r.text()) || r.status);
  return r.json();
}

async function poll() {
  try {
    const s = await getJson('/api/state');
    if (s.ok && (!catalog || catalog.v !== s.catalogV)) {
      catalog = await getJson('/api/catalog');
      buildIndex();
      prevValues = null;
    }
    $('live').className = 'dot live';
    if (!s.ok) { state = null; renderOffline(s.reason); }
    else { trackChanges(s); state = s; render(); }
  } catch (e) {
    $('live').className = 'dot off';
    let host = null;
    try { host = await getJson('/api/host'); } catch { }
    renderOffline(host ? ('Tracker module problem: ' + (host.error || 'not loaded')) : 'Game not reachable. Is Valheim running with the tracker installed?');
  }
  setTimeout(poll, POLL_MS);
}

function buildIndex() {
  _catCache?.clear?.();
  const cookBy = {}, fermentBy = {}, smeltBy = {}, piecesBy = {};
  for (const r of catalog.cook) (cookBy[r[0]] ||= []).push({ station: r[1], from: r[2], secs: +r[3], fuel: r[4] === '1', prefab: r[5] });
  for (const r of catalog.ferment) (fermentBy[r[0]] ||= []).push({ station: r[1], from: r[2], produced: +r[3] });
  for (const r of catalog.smelt) (smeltBy[r[0]] ||= []).push({ station: r[1], from: r[2] });
  for (const [prefab, p] of Object.entries(catalog.pieces)) (piecesBy[p.name] ||= []).push({ prefab, ...p });
  const achs = catalog.achievements.map((a, i) => ({ ...a, i, cat: categorize(a), search: '' }));
  for (const a of achs) {
    a.search = [a.name, a.desc, ...a.reqs.map((r) => reqTitle(r))].join(' ').toLowerCase();
  }
  idx = { cookBy, fermentBy, smeltBy, piecesBy, achs, modded: new Map(Object.entries(catalog.modded || {})), byId: Object.fromEntries(achs.map((a) => [a.id, a])) };
  for (const a of achs) { a.biomes = a.reqs.map(reqBiomes); a.bgroup = a.biomes.map(biomeGroupOf); }
}

function categorize(a) {
  const n = {};
  for (const r of a.reqs) n[r[0]] = (n[r[0]] || 0) + 1;
  const top = Object.entries(n).sort((x, y) => y[1] - x[1])[0]?.[0];
  switch (top) {
    case 'craft': return a.reqs.every((r) => r[0] !== 'craft' || isCooked(r[5] || r[1])) ? 'Cooking' : 'Crafting';
    case 'food': return 'Food';
    case 'piece': return 'Building';
    case 'kill': return 'Combat';
    case 'pickup': case 'pickable': return 'Gathering';
    case 'other': return 'Milestones';
    default: return 'Exploration & stats';
  }
}
function isCooked(tok) { return !!(idx?.cookBy[tok]) || catalog.cook.some((r) => r[0] === tok); }

function reqTitle(r) {
  const [kind, key, , , mod, item] = r;
  switch (kind) {
    case 'stat': return humanize(key);
    case 'kill': return name(key) + (mod > 0 ? ' (' + KILL_MODS[mod] + ')' : '');
    case 'other': return catalog.names['ach:' + key] || key;
    case 'pickable': return name(item || key);
    case 'piece': return name(key);
    default: return name(item || key);
  }
}

// Achievement progress summary from current state.
function progressOf(a) {
  const st = state.ach[a.i];
  if (!st) return { done: 0, total: a.reqs.length, frac: 0, unlocked: false };
  const vals = st[1];
  let done = 0;
  a.reqs.forEach((r, i) => { if (met(r[3], vals[i] ?? 0, r[2])) done++; });
  const total = a.reqs.length;
  let frac = total ? done / total : (st[0] ? 1 : 0);
  let label = done + '/' + total;
  if (total === 1 && a.reqs[0][2] > 1) {
    const have = Math.min(vals[0] ?? 0, a.reqs[0][2]);
    frac = have / a.reqs[0][2];
    label = fmt(Math.floor(have)) + '/' + fmt(a.reqs[0][2]);
  }
  const unlocked = st[0] || (total > 0 && done === total);
  return { done, total, frac: unlocked ? 1 : frac, label, unlocked };
}

function trackChanges(s) {
  if (!catalog) return;
  if (prevValues && state) {
    feedTick++;
    s.ach.forEach((st, ai) => {
      const a = idx.achs[ai];
      const old = prevValues[ai];
      if (!a || !old) return;
      st[1].forEach((v, ri) => {
        const was = old[1][ri] ?? 0;
        if (v > was) {
          const r = a.reqs[ri];
          if (r[0] === 'other') return;
          // Only progress that matters: skip requirements already met before this change, and finished achievements.
          if (old[0] || met(r[3], was, r[2])) return;
          pushFeed({ label: KIND_LABEL[r[0]] + ': ' + reqTitle(r), delta: v - was, ach: a.name, nowMet: !met(r[3], was, r[2]) && met(r[3], v, r[2]) });
          flashKeys.add(ai + ':' + ri);
        }
      });
      if (st[0] && !old[0]) pushFeed({ label: 'Unlocked ' + a.name, unlock: true });
    });
  }
  prevValues = s.ach.map((st) => [st[0], st[1].slice()]);
}

function pushFeed(e) {
  // Consecutive progress on the same requirement collapses into one cumulative entry. Within one update the
  // same requirement can appear once per achievement that counts it; those only add the achievement's name.
  const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const last = feed[0];
  if (last && !e.unlock && !last.unlock && last.label === e.label) {
    if (last.tick !== feedTick) { last.delta += e.delta; last.tick = feedTick; last.t = now; }
    if (e.ach && !last.achs.includes(e.ach)) last.achs.push(e.ach);
    last.nowMet = last.nowMet || e.nowMet;
    return;
  }
  e.t = e.t0 = now;
  e.tick = feedTick;
  e.achs = e.ach ? [e.ach] : [];
  feed.unshift(e);
  feed = feed.slice(0, 40);
}

// ------------------------------------------------------------------ render

function renderOffline(reason) {
  $('who').textContent = reason || 'Waiting for the game…';
  $('banner').hidden = true;
}

function render() {
  $('who').innerHTML = esc(state.player) + ' <span class="muted">in</span> ' + esc(state.world) +
    ' <span class="muted">· world difficulty ' + esc(state.currentDiff) + ' · updated ' + esc(state.time) + '</span>';
  const c = state.cheat;
  const banner = $('banner');
  if (!c.canGet) {
    banner.hidden = false; banner.className = 'banner bad';
    banner.textContent = 'The game says achievements cannot progress right now' +
      (c.usedCheats ? ' (this character has used cheats)' : c.cheatedItem ? ' (a cheat-flagged item is in your inventory)' : c.modded ? ' (modded game; check AchievementProgress\'s KeepAchievementsWithMods)' : '') +
      '. Only raw stats are being recorded.';
  } else banner.hidden = true;

  let unlocked = 0;
  for (const a of idx.achs) if (progressOf(a).unlocked) unlocked++;
  $('summary').innerHTML = '<b>' + unlocked + '</b> of ' + idx.achs.length + ' unlocked' +
    (hidden.size ? ' · ' + hidden.size + ' hidden' : '');

  renderList();
  renderDetail();
  renderStations();
  renderFeed();
  flashKeys.clear();
}

function passesFilter(a, p) {
  if (filter === 'hidden') return hidden.has(a.id);
  if (hidden.has(a.id)) return false;
  if (filter === 'todo') return !p.unlocked;
  if (filter === 'done') return p.unlocked;
  if (filter === 'pinned') return pinned.has(a.id);
  return true;
}

function emptyText() {
  if (filter === 'pinned') return 'No pinned achievements yet. Pin one from its detail view.';
  if (filter === 'hidden') return 'No hidden achievements. Hide one you don\'t want to track from its detail view.';
  return 'Nothing matches.';
}

function renderList() {
  if (listMode === 'biome') { renderBiomeList(); return; }
  const q = $('search').value.trim().toLowerCase();
  const rows = idx.achs.map((a) => ({ a, p: progressOf(a) })).filter(({ a, p }) => (!q || a.search.includes(q)) && passesFilter(a, p));
  rows.sort((x, y) => (pinned.has(y.a.id) - pinned.has(x.a.id)) || (x.a.cat.localeCompare(y.a.cat)) || (y.p.frac - x.p.frac) || x.a.name.localeCompare(y.a.name));
  let html = '', lastCat = null, lastPinned = null;
  for (const { a, p } of rows) {
    const pin = pinned.has(a.id);
    const head = pin ? 'Pinned' : a.cat;
    if (head !== lastCat || pin !== lastPinned) { html += '<li class="group-h">' + esc(head) + '</li>'; lastCat = head; lastPinned = pin; }
    html += '<li class="ach-item' + (p.unlocked ? ' done' : '') + (a.id === selected ? ' sel' : '') + '" data-id="' + esc(a.id) + '">' +
      '<span class="nm">' + (pin ? '<span class="pin">★</span> ' : '') + esc(a.name) + '</span>' +
      '<span class="pc">' + (!p.unlocked && readyCount(a) ? '<span class="rc" title="Requirements you have materials for (incl. nearby chests)">' + readyCount(a) + ' ready</span> ' : '') + (p.unlocked ? '✓' : esc(p.label)) + '</span>' +
      '<span class="bar"><i style="width:' + (p.frac * 100).toFixed(1) + '%"></i></span></li>';
  }
  if (!rows.length) html = '<li class="empty">' + emptyText() + '</li>';
  setHtml($('achList'), html);
}

// ---- By-biome view: every requirement of the filtered achievements, bucketed by where it can be progressed.

// Requirement cards (same shape as the achievement view) for achievements passing the filter, matching the search.
function biomeReqs() {
  const q = $('search').value.trim().toLowerCase();
  const out = [];
  for (const a of idx.achs) {
    if (!passesFilter(a, progressOf(a))) continue;
    const st = state.ach[a.i], vals = st[1], raw = st[2] || {};
    a.reqs.forEach((r, i) => {
      if (r[0] === 'other') return; // "unlock achievement X": X's own requirements are listed already
      if (q && !(reqTitle(r) + ' ' + a.name).toLowerCase().includes(q)) return;
      const have = vals[i] ?? 0;
      out.push({ a, r, i, have, raw: raw[i], ok: met(r[3], have, r[2]), g: a.bgroup[i], bs: a.biomes[i] });
    });
  }
  return out;
}

function renderBiomeList() {
  const by = new Map(BIOME_GROUPS.map((g) => [g, { left: 0, total: 0, ready: 0 }]));
  for (const x of biomeReqs()) {
    const c = by.get(x.g);
    c.total++;
    if (!x.ok) { c.left++; if (readyOf(x.r)) c.ready++; }
  }
  let html = '', head = null;
  for (const [g, c] of by) {
    if (!c.total || (filter === 'todo' && !c.left)) continue; // To do: skip biomes whose remaining requirements are all met
    const h = g === MULTI_BIOME || g === ANY_BIOME ? 'Not tied to one biome' : 'Only in one biome';
    if (h !== head) { html += '<li class="group-h">' + h + '</li>'; head = h; }
    html += '<li class="ach-item' + (!c.left ? ' done' : '') + (g === selBiome ? ' sel' : '') + '" data-biome="' + esc(g) + '">' +
      '<span class="nm">' + esc(g) + '</span>' +
      '<span class="pc">' + (c.ready ? '<span class="rc" title="Requirements you have materials for (incl. nearby chests)">' + c.ready + ' ready</span> ' : '') + (c.left ? c.left + ' left' : '✓') + '</span>' +
      '<span class="bar"><i style="width:' + ((c.total - c.left) / c.total * 100).toFixed(1) + '%"></i></span></li>';
  }
  if (!html) html = '<li class="empty">' + emptyText() + '</li>';
  setHtml($('achList'), html);
}

const BIOME_DESC = {
  [MULTI_BIOME]: 'Progress you can make in more than one biome. The chips on each card show where.',
  [ANY_BIOME]: 'Crafting, building, eating and stats you can progress anywhere.',
};

function renderBiomeDetail(el) {
  const g = selBiome;
  if (!g || !BIOME_GROUPS.includes(g)) { setHtml(el, '<div class="empty">Pick a biome on the left.</div>'); return; }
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
      '<button class="btn" data-act="toggleDone">' + (showDone ? 'Hide' : 'Show') + '</button></div>';
    if (showDone) h += biomeAchGroups(g, done, 'done');
  }
  setHtml(el, h);
}

// One collapsible section per achievement, most requirements left first.
function biomeAchGroups(g, xs, which) {
  const m = new Map();
  for (const x of xs) { if (!m.has(x.a)) m.set(x.a, []); m.get(x.a).push(x); }
  const ordered = [...m.entries()].sort((p, q) => (q[1].length - p[1].length) || p[0].name.localeCompare(q[0].name));
  let h = '';
  for (const [a, list] of ordered) {
    const ck = 'biome:' + g + ':' + which + ':' + a.id;
    const closed = collapsed.has(ck);
    h += '<div class="grp"><button class="grp-h" data-collapse="' + esc(ck) + '">' +
      '<span class="caret">' + (closed ? '▸' : '▾') + '</span><span class="station">' + esc(a.name) + '</span>' +
      '<span class="ct">' + list.length + '</span>' +
      '<span class="open-ach" data-goto="' + esc(a.id) + '" title="Open this achievement">open →</span></button>';
    if (!closed) h += cards(a, list);
    h += '</div>';
  }
  return h;
}

function readyCount(a) {
  if (!state.avail) return 0;
  const vals = state.ach[a.i][1];
  let n = 0;
  a.reqs.forEach((r, i) => { if (!met(r[3], vals[i] ?? 0, r[2]) && readyOf(r)) n++; });
  return n;
}

function renderDetail() {
  const el = $('detail');
  if (listMode === 'biome') { renderBiomeDetail(el); return; }
  const a = selected && idx.byId[selected];
  if (!a) { setHtml(el, '<div class="empty">Pick an achievement on the left.</div>'); return; }
  const st = state.ach[a.i];
  const p = progressOf(a);
  const vals = st[1], raw = st[2] || {};
  const pin = pinned.has(a.id), hid = hidden.has(a.id);

  const items = a.reqs.map((r, i) => ({ r, i, have: vals[i] ?? 0, raw: raw[i], ok: met(r[3], vals[i] ?? 0, r[2]) }));
  const todo = items.filter((x) => !x.ok), done = items.filter((x) => x.ok);
  const byMod = new Map();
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
      '<button class="btn" data-act="toggleDone">' + (showDone ? 'Hide' : 'Show') + '</button></div>';
    if (showDone) h += reqList(a, done, 'done');
  }
  setHtml(el, h);
}

// ---- grouping by station

// Which station (or tool / kind) a requirement is satisfied at, plus a level for sorting.
function stationOf(r, route) {
  const [kind, key, , , , item] = r;
  const tok = item || key;
  if (kind === 'craft' || kind === 'food' || kind === 'pickup') {
    const rc = route === 'cook' ? null : (catalog.recipes[tok] || []).find(craftable);
    if (rc) return { name: rc.station ? name(rc.station) : 'Inventory (no station)', level: rc.station ? rc.level : 0 };
    const c = idx.cookBy[tok]?.[0];
    if (c) return { name: name(c.station), level: 0 };
    const f = idx.fermentBy[tok]?.[0];
    if (f) return { name: name(f.station), level: 0 };
    if (kind === 'pickup' && catalog.drops[tok]?.length) return { name: 'Creature drops', level: 0 };
  }
  if (kind === 'piece') {
    const p = (idx.piecesBy[key] || [])[0];
    if (p) return { name: p.station ? name(p.station) : 'No station needed (' + name(p.tool) + ')', level: 0 };
  }
  if (kind === 'kill') {
    const c = creatureInfo(key);
    const b = c.biomes[0];
    return { name: b || (c.raids.length ? 'Raids & events' : '') || (c.how.startsWith('Summoned') ? 'Summoned' : c.how.startsWith('Hatched') || c.how.startsWith('Bred') ? 'Bred / hatched' : 'Other / unknown'), level: 0, rank: b ? BIOME_RANK[b] : 99 };
  }
  return { name: KIND_LABEL[kind] || 'Other', level: 0 };
}

// Biome sections sort in progression order under 'A–Z'; everything else alphabetically after them.
function rankOf(groupName) { return BIOME_RANK[groupName] ?? 100; }

// ---- craft/build availability (from the game, incl. ValheimPlus chests; refreshed at a station or with a build tool)

// Material count the game sees: carried + in the chests it crafts from.
function haveCount(tok) { return (state.inv[tok] || 0) + (state.avail?.chestInv?.[tok] || 0); }
function chestCount(tok) { return state.avail?.chestInv?.[tok] || 0; }

// 'now' = can make it right here, 'mats' = materials available (needs station/range), null = not ready/unknown.
function readyOf(r) {
  const av = state.avail;
  if (!av) return null;
  if (lockInfo(r)) return null; // the game won't let you make a recipe you haven't unlocked
  if (r[0] === 'piece') {
    const v = av.pieces[r[1]];
    return v ? (v[0] ? 'now' : v[2] ? 'mats' : null) : null;
  }
  if (r[0] === 'craft' || r[0] === 'food') {
    const v = av.items[r[5] || r[1]];
    return v ? (v[0] ? 'now' : v[1] ? 'mats' : null) : null;
  }
  return null;
}

// Locked recipe/piece: { missing: [material tokens never picked up], stationLevel: needed station level not yet seen }.
function lockInfo(r) {
  // Prefer the unlock data that refreshes everywhere; fall back to the last availability check.
  const kn = state.known, av = state.avail;
  if (r[0] === 'piece') {
    const v = kn?.pieces?.[r[1]];
    if (v) return v[0] === false ? { missing: v[1] || [] } : null;
    const w = av?.pieces?.[r[1]];
    return w && w[3] === false ? { missing: w[4] || [] } : null;
  }
  if (r[0] === 'craft' || r[0] === 'food') {
    const tok = r[5] || r[1];
    const rc = (catalog.recipes[tok] || []).find(craftable);
    const v = kn?.items?.[tok];
    if (v) return v[0] === false ? { missing: v[1] || [], station: rc?.station, level: rc && v[2] < rc.level ? rc.level : 0 } : null;
    const w = av?.items?.[tok];
    if (!w || w[2] !== false) return null;
    return { missing: w[3] || [], station: rc?.station, level: rc && w[4] < rc.level ? rc.level : 0 };
  }
  return null;
}

function lockBadge(r) {
  const l = lockInfo(r);
  if (!l) return '';
  const parts = [];
  for (const tok of l.missing) {
    const inChests = chestCount(tok), carried = state.inv[tok] || 0;
    const d = state.chestDist?.[tok];
    parts.push('pick up ' + esc(name(tok)) + (inChests && !carried ? ' (one is in a nearby chest' + (d != null ? ', ' + fmt(d) + ' m' : '') + ')' : ''));
  }
  if (l.level) parts.push('build ' + esc(name(l.station)) + ' to level ' + l.level);
  return '<span class="ready locked" title="The game unlocks a recipe once you have picked up each of its materials and seen its station at the needed level">🔒 Locked' + (parts.length ? ' · ' + parts.join(', ') : '') + '</span>';
}

function readyBadge(r) {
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

function availLine(list) {
  if (!list.some((x) => ['craft', 'food', 'piece'].includes(x.r[0]))) return '';
  const av = state.avail;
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

// ---- item categories (same rules and order as My Little UI's crafting tabs, built from game item data)

const IT = { Material: 1, Consumable: 2, Helmet: 6, Chest: 7, Legs: 11, Misc: 16, Shoulder: 17, Utility: 18, Tool: 19, AmmoNonEquipable: 23, Trinket: 24 };
const SK = { Swords: 1, Knives: 2, Clubs: 3, Polearms: 4, Spears: 5, Blocking: 6, Axes: 7, Bows: 8, ElementalMagic: 9, BloodMagic: 10, Unarmed: 11, Pickaxes: 12, Crossbows: 14, Fishing: 104, Farming: 106 };
const isType = (i, t) => i.t === t || i.ao === t;
const weapon = (i, sk) => i.sk === sk && i.an !== '' && i.dmg > 0;
// In-tab order of the crafting list (My Little UI's sorts): best stat first, ties by name.
const byFood = (k) => (a, b) => ((b.ap ? b.ap[k] : b.f[k]) - (a.ap ? a.ap[k] : a.f[k]));
const byArmor = (a, b) => (b.arm - a.arm) || (b.dur - a.dur);
const byAdrenaline = (a, b) => b.adr - a.adr;
const byShield = (a, b) => (b.blk - a.blk) || (b.tbb - a.tbb);
const byDamage = (a, b) => b.dmg - a.dmg;
const byDefault = (a, b) => (a.lsw - b.lsw) || (b.t - a.t); // recipe list weight, then item type
const CATEGORY_RULES = [
  ['Food', 'Health food', (i) => (i.t === IT.Consumable && i.f[0] > 0) || (i.t === IT.Material && i.ap && i.ap[0] > 0), byFood(0)],
  ['Food', 'Stamina food', (i) => (i.t === IT.Consumable && i.f[1] > 0) || (i.t === IT.Material && i.ap && i.ap[1] > 0), byFood(1)],
  ['Food', 'Eitr food', (i) => (i.t === IT.Consumable && i.f[2] > 0) || (i.t === IT.Material && i.ap && i.ap[2] > 0), byFood(2)],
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
const CATEGORY_RANK = {};
CATEGORY_RULES.forEach(([c, sub], n) => { CATEGORY_RANK[c + ' › ' + sub] ??= n; });

const _catCache = new Map();
function categoryOf(tok) {
  if (_catCache.has(tok)) return _catCache.get(tok);
  const info = catalog.itemInfo?.[tok];
  let res = { name: 'Tools › Misc', rank: 98 }; // My Little UI's catch-all tab
  if (info) for (const [c, sub, test, sort] of CATEGORY_RULES) if (test(info)) { res = { name: c + ' › ' + sub, rank: CATEGORY_RANK[c + ' › ' + sub], sort }; break; }
  _catCache.set(tok, res);
  return res;
}

// Group key for a requirement under the current grouping.
function groupOf(r, mode = groupBy, route) {
  if (mode === 'category') {
    const tok = r[5] || r[1];
    if (r[0] === 'craft' || r[0] === 'food' || r[0] === 'pickup') {
      if (catalog.itemInfo?.[tok]) return { ...categoryOf(tok), level: stationOf(r).level };
      if (idx.cookBy[tok]) return { name: 'Food › Cooked', rank: 2.5, level: 0 };
    }
    if (r[0] === 'piece') {
      const p = (idx.piecesBy[r[1]] || [])[0];
      if (p) return { name: name(p.tool) + ' › ' + humanize(p.cat), rank: 50, level: 0 };
    }
  }
  return stationOf(r, route);
}

function groupControls(list) {
  const hideBtn = !list.some((x) => isMakeable(x.r)) ? ''
    : !state.avail ? '<button class="btn small" disabled title="Equip a hammer/cultivator or stand at a workstation first, so the game can count your materials">Hide not craftable</button>'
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

// Nearby station of that name (from the live scan), for the group header.
function nearbyStation(stName) {
  return (state.stations || []).filter((s) => s.name === stName).sort((x, y) => x.dist - y.dist)[0];
}

// ---- one card per machine: items made at a crafting station AND converted in a cooking-type machine
// (e.g. Nord Greatsword: Black Forge recipe, or Frost Foundry from its cast) get a card for each.

function routesOf(r) {
  if (r[0] !== 'craft' && r[0] !== 'food') return [];
  const tok = r[5] || r[1];
  const routes = [];
  if ((catalog.recipes[tok] || []).some(craftable)) routes.push('recipe');
  if (idx.cookBy[tok]) routes.push('cook');
  return routes;
}

function splitRoutes(list) {
  if (groupBy !== 'station') return list.map((x) => (routesOf(x.r).join() === 'cook' ? { ...x, route: 'cook' } : x));
  const out = [];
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

// Readiness of one card. Cooking-type machines need no unlock: having the input (carried or in nearby chests) is enough.
function readyOfX(x) {
  if (x.route !== 'cook') return readyOf(x.r);
  const c = idx.cookBy[x.r[5] || x.r[1]]?.[0];
  if (!c || haveCount(c.from) < 1) return null;
  const near = nearbyStation(name(c.station));
  return near && near.dist <= 6 ? 'now' : 'mats';
}

function readyBadgeX(x) {
  if (x.route !== 'cook') return readyBadge(x.r);
  const st = readyOfX(x);
  const c = idx.cookBy[x.r[5] || x.r[1]]?.[0];
  if (!st || !c) return '';
  const near = nearbyStation(name(c.station));
  const owner = near && !near.owner ? ' · owned by ' + esc(near.ownerName || 'another player') + ', will not count for you' : '';
  return st === 'now'
    ? '<span class="ready now">✓ Can load here</span>' + (owner ? '<span class="ready locked">' + owner.slice(3) + '</span>' : '')
    : '<span class="ready mats">Have ' + esc(name(c.from)) + ' · go to ' + esc(name(c.station)) + '</span>';
}

function isMakeable(r) { return r[0] === 'craft' || r[0] === 'food' || r[0] === 'piece'; }

function reqList(a, list, which) {
  if (hideUncraftable && which === 'todo' && state.avail) {
    // Only craft/build items are filtered; kills, pickups etc. stay visible.
    list = splitRoutes(list);
    const hidden = list.filter((x) => isMakeable(x.r) && !readyOfX(x));
    list = list.filter((x) => !isMakeable(x.r) || readyOfX(x));
    const shown = !list.length ? '<div class="muted">Nothing craftable with what you and nearby chests have.</div>'
      : groupBy === 'none' || list.length < 2 ? cards(a, list)
        : groupLevel(a, list, which, groupBy === 'station' && nestCat ? ['station', 'category'] : [groupBy], 0, which);
    return shown + notCraftableSection(a, hidden);
  }
  if (groupBy === 'none' || list.length < 2) return cards(a, list);
  list = splitRoutes(list);
  // Stations can carry category sub-sections inside them.
  const levels = groupBy === 'station' && nestCat ? ['station', 'category'] : [groupBy];
  return groupLevel(a, list, which, levels, 0, which);
}

// Starts closed: unlike station groups, its key in `collapsed` marks it open.
const NOT_CRAFTABLE_OPEN = 'todo:notCraftable:open';

function notCraftableSection(a, xs) {
  if (!xs.length) return '';
  const open = collapsed.has(NOT_CRAFTABLE_OPEN);
  return '<div class="grp"><button class="grp-h" data-collapse="' + NOT_CRAFTABLE_OPEN + '">' +
    '<span class="caret">' + (open ? '▾' : '▸') + '</span><span class="station">Not craftable</span>' +
    '<span class="ct">' + xs.length + '</span></button>' + (open ? cards(a, xs) : '') + '</div>';
}

function groupLevel(a, list, which, levels, depth, keyPrefix) {
  const mode = levels[depth];
  const groups = new Map();
  const groupRank = {};
  for (const x of list) {
    const st = groupOf(x.r, mode, x.route);
    if (depth === 0) x.level = st.level;
    if (!groups.has(st.name)) { groups.set(st.name, []); groupRank[st.name] = st.rank; }
    groups.get(st.name).push(x);
  }
  const last = depth === levels.length - 1;
  // A single sub-section adds nothing: show its items directly.
  if (depth > 0 && groups.size < 2) return cards(a, list);
  const byRank = (g1, g2) => (((groupRank[g1[0]] ?? rankOf(g1[0])) - (groupRank[g2[0]] ?? rankOf(g2[0]))) || g1[0].localeCompare(g2[0]));
  const ordered = [...groups.entries()].sort((g1, g2) =>
    depth > 0 || groupSort === 'name' ? byRank(g1, g2) : (g2[1].length - g1[1].length) || g1[0].localeCompare(g2[0]));
  let h = '';
  for (const [gName, xs] of ordered) {
    const ck = keyPrefix + ':' + gName;
    const closed = collapsed.has(ck);
    const maxLvl = Math.max(...xs.map((x) => x.level));
    const near = depth === 0 && mode === 'station' ? nearbyStation(gName) : null;
    h += '<div class="grp' + (depth ? ' sub-grp' : '') + '"><button class="grp-h" data-collapse="' + esc(ck) + '">' +
      '<span class="caret">' + (closed ? '▸' : '▾') + '</span><span class="station">' + esc(gName) + '</span>' +
      '<span class="ct">' + xs.length + '</span>' +
      (maxLvl > 1 ? '<span class="lvl">up to level ' + maxLvl + '</span>' : '') +
      (near ? '<span class="near">nearby' + (near.level ? ', level ' + near.level : '') + ' · ' + fmt(near.dist) + ' m</span>' : '') +
      '</button>';
    if (!closed) h += last ? cards(a, xs) : groupLevel(a, xs, which, levels, depth + 1, ck);
    h += '</div>';
  }
  return h;
}

// Within a section: "Can craft here" first, then "Materials ready", then the rest; then station level, then name.
const READY_ORDER = { now: 0, mats: 1 };

// Crafted items follow the crafting list: category (menu order), then that category's stat sort.
function gameOrder(r1, r2) {
  const t1 = r1[5] || r1[1], t2 = r2[5] || r2[1];
  const i1 = catalog.itemInfo?.[t1], i2 = catalog.itemInfo?.[t2];
  if (!i1 || !i2) return 0;
  const c1 = categoryOf(t1), c2 = categoryOf(t2);
  return (c1.rank - c2.rank) || (c1.sort ? c1.sort(i1, i2) : 0);
}
function readyRank(x) { return READY_ORDER[readyOfX(x)] ?? 2; }

function cards(a, xs) {
  xs.sort((p, q) => (readyRank(p) - readyRank(q)) || gameOrder(p.r, q.r) || ((p.level ?? 0) - (q.level ?? 0)) || reqTitle(p.r).localeCompare(reqTitle(q.r)));
  return '<div class="reqs">' + xs.map((x) => reqCard(a, x)).join('') + '</div>';
}

// Name of the mod that added this requirement's piece/item/creature, or undefined for vanilla
// (dynamic achievements like The Carpenter include every piece the game knows, mod pieces too).
const MOD_TIP = 'Added by this mod. The game still requires it while the mod is installed.';
function modOf(r) { return idx.modded.get(r[1]); }

function reqCard(a, x) {
  const { r, i, have, raw, ok } = x;
  const [kind, , need] = r;
  const valText = need > 1 || have > 1 ? fmt(Math.min(have, need)) + ' / ' + fmt(need) : (ok ? 'done' : 'not yet');
  const chips = kind === 'kill' ? biomeChips(r[1]) :
    a.biomes[i].map((b) => '<span class="biome">' + esc(b) + '</span>').join('') + (kind === 'pickable' ? baitChips(r[5] || r[1]) : '');
  let h = '<div class="req' + (ok ? ' met' : '') + (flashKeys.has(a.i + ':' + i) ? ' flash' : '') + '">' +
    '<div class="req-top"><span class="check">' + (ok ? '✓' : '') + '</span>' +
    '<span class="req-name">' + esc(reqTitle(r)) + '</span><span class="req-kind">' + esc(KIND_LABEL[kind] || kind) + '</span>' +
    (modOf(r) ? '<span class="modtag" title="' + MOD_TIP + '">' + esc(modOf(r)) + '</span>' : '') +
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

// The running count behind a best-ever stat (days survived since your last death, for The Survivor).
const CURRENT_TIP = 'Your current run: it restarts at 0 when you die, and only mornings you see in game count. ' +
  'The count on the right is your best run, which is what the achievement needs.';
function currentRun(r) {
  const now = state.current?.[r[1]];
  return now != null ? '<span class="current" title="' + CURRENT_TIP + '">now ' + fmt(now) + '/' + fmt(r[2]) + '</span>' : '';
}

// Where/how to satisfy a requirement.
function sources(r, path, route) {
  const [kind, key, , , , item] = r;
  const out = [];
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

function invNote(tok) {
  const n = state.inv[tok] || 0;
  return n ? '<div class="src-row muted">You are carrying ' + n + '.</div>' : '';
}

// Recipe / cooking / fermenting rows for an item, with expandable material trees.
// route: 'recipe' = crafting stations only, 'cook' = cooking-type machines only, undefined = everything.
function makeRows(tok, path, depth, forCraft, route) {
  const rows = [];
  for (const rc of route === 'cook' ? [] : catalog.recipes[tok] || []) {
    if (!craftable(rc)) continue; // upgrade-only recipes live on the Upgrade tab
    rows.push('<div class="src-row"><span class="station">' + esc(rc.station ? name(rc.station) : 'Inventory (no station)') + '</span>' +
      (rc.station && rc.level > 1 ? '<span class="lvl">level ' + rc.level + '</span>' : '') +
      (rc.amount > 1 ? '<span class="muted">makes ' + rc.amount + '</span>' : '') +
      '<span class="arrow">←</span>' + (rc.oneOf ? '<span class="muted">any one of</span>' : '') + matChips(craftMats(rc), path + 'm', depth) + '</div>');
  }
  for (const c of route === 'recipe' ? [] : idx.cookBy[tok] || []) {
    rows.push('<div class="src-row"><span class="station">' + esc(name(c.station)) + '</span><span class="lvl">' + fmt(c.secs) + ' s' + (c.fuel ? ', needs fuel' : '') + '</span>' +
      '<span class="arrow">←</span>' + matChips([[c.from, 1]], path + 'c', depth) + '</div>' +
      (forCraft && depth === 0 ? '<div class="note">Credit goes to whoever owns the station. Take the item off a station you placed, or one showing “you own it” under Nearby stations.</div>' : ''));
  }
  for (const f of route === 'recipe' ? [] : idx.fermentBy[tok] || []) {
    rows.push('<div class="src-row"><span class="station">' + esc(name(f.station)) + '</span><span class="lvl">makes ' + f.produced + '</span>' +
      '<span class="arrow">←</span>' + matChips([[f.from, 1]], path + 'f', depth) + '</div>' +
      (forCraft && depth === 0 ? '<div class="note">Fermenter output does not count as crafting.</div>' : ''));
  }
  if (depth > 0) for (const s of idx.smeltBy[tok] || []) {
    rows.push('<div class="src-row"><span class="station">' + esc(name(s.station)) + '</span><span class="arrow">←</span>' + matChips([[s.from, 1]], path + 's', depth) + '</div>');
  }
  return rows;
}

// Materials the game actually asks for at this recipe's station: upgrade-only ones (e.g. battle idols)
// are only used by upgrader stations.
function craftMats(rc) { return rc.mats.filter((m) => !!m[2] === !!rc.upgrader); }

// A recipe you can actually craft (not disabled, not an Upgrade-tab-only recipe).
function craftable(rc) { return rc.enabled && !rc.upgradeOnly; }

function canMake(tok) { return !!(catalog.recipes[tok]?.some(craftable) || idx.cookBy[tok] || idx.fermentBy[tok] || idx.smeltBy[tok]); }

function matChips(mats, path, depth = 0) {
  let h = '';
  const subs = [];
  mats.forEach(([tok, amt], k) => {
    if (amt <= 0) return; // upgrade-only material, not needed for the first craft
    const have = haveCount(tok), inChests = chestCount(tok);
    const key = path + '.' + k;
    const exp = depth < 4 && canMake(tok);
    const open = expanded.has(key);
    h += '<span class="mat ' + (have >= amt ? 'have' : have > 0 ? 'short' : '') + (exp ? ' expand' : '') + '"' + (exp ? ' data-exp="' + esc(key) + '"' : '') + ' title="' + (have - inChests) + ' carried' + (state.avail ? ' + ' + inChests + ' in nearby chests' : '') + '">' +
      (exp ? (open ? '▾ ' : '▸ ') : '') + wiki(tok) + ' <span class="n">' + have + '/' + amt + '</span></span>';
    if (open) subs.push('<div class="sub">' + makeRows(tok, key, depth + 1, false).join('') + '</div>');
  });
  return h + (subs.length ? '</div>' + subs.join('') + '<div class="src-row">' : '');
}

// Total materials for every remaining craft/build requirement (first recipe of each).
function shoppingList(todo) {
  const need = {};
  let count = 0;
  for (const { r } of todo) {
    const tok = r[5] || r[1];
    let mats = null;
    if (r[0] === 'craft') {
      const rc = (catalog.recipes[tok] || []).find(craftable);
      if (rc) mats = rc.oneOf ? craftMats(rc).slice(0, 1) : craftMats(rc);
      else if (idx.cookBy[tok]) mats = [[idx.cookBy[tok][0].from, 1]];
    } else if (r[0] === 'piece') mats = (idx.piecesBy[r[1]] || [])[0]?.mats;
    if (!mats) continue;
    count++;
    for (const [m, amt] of mats) if (amt > 0) need[m] = (need[m] || 0) + amt;
  }
  if (!count) return '';
  const entries = Object.entries(need);
  const short = entries.filter(([tok, amt]) => haveCount(tok) < amt).length;
  const head = '<div class="section-h"><h3>Materials for everything left</h3><span class="ct">' + count + ' items · ' + entries.length + ' materials, ' + short + ' short</span>' +
    '<button class="btn" data-act="toggleShop">' + (shopOpen ? 'Hide' : 'Show') + '</button></div>';
  if (!shopOpen) return head;
  const chips = entries.sort((x, y) => name(x[0]).localeCompare(name(y[0]))).map(([tok, amt]) => {
    const have = haveCount(tok);
    return '<span class="mat ' + (have >= amt ? 'have' : have > 0 ? 'short' : '') + '">' + wiki(tok) + ' <span class="n">' + have + '/' + amt + '</span></span>';
  }).join('');
  return head + '<div class="shopping">' + chips + '</div>';
}

function renderStations() {
  const list = (state.stations || []).slice().sort((x, y) => x.dist - y.dist);
  if (!list.length) { setHtml($('stations'), '<div class="muted">Nothing within 30 m.</div>'); return; }
  setHtml($('stations'), list.map((s) => {
    let h = '<div class="st"><div class="st-top"><b>' + esc(s.name) + '</b>' + (s.level ? '<span class="lvl">level ' + s.level + '</span>' : '') + '<span class="d">' + fmt(s.dist) + ' m</span></div>';
    if (s.type === 'cook') {
      h += '<div class="own ' + (s.owner ? 'yes' : 'no') + '">' + (s.owner ? '✓ You own it, so items taken off here count' : '✗ Owned by ' + esc(s.ownerName || 'another player') + ', so items taken off here count for them, not you') + '</div>';
      if (s.slots?.length) h += '<div class="slots">' + s.slots.map(([it, stt, label]) => '<span class="slot s' + stt + '">' + esc(label || name(it)) + (stt === 1 ? ' ready' : stt === 2 ? ' burnt' : '') + '</span>').join('') + '</div>';
    }
    return h + '</div>';
  }).join(''));
}

function renderFeed() {
  if (!feed.length) return;
  setHtml($('feed'), feed.map((e) => '<li><span class="t">' + esc(e.t0 === e.t ? e.t : e.t0 + '–' + e.t) + '</span>' +
    (e.unlock ? '<span class="unlock">★ ' + esc(e.label) + '</span>' : esc(e.label + (e.delta !== 1 ? ' +' + fmt(e.delta) : '')) + (e.nowMet ? ' ✓' : '') +
      (e.achs.length ? '<div class="a">' + esc(e.achs.join(', ')) + '</div>' : '')) + '</li>').join(''));
}

// ------------------------------------------------------------------ events

document.addEventListener('click', (ev) => {
  if (ev.target.closest('a.wiki')) return; // let the link open; don't also expand the chip
  const t = ev.target.closest('[data-id],[data-act],[data-exp],[data-goto],[data-group],[data-gsort],[data-collapse],[data-biome],#filter button,#listMode button');
  if (!t) return;
  if (t.dataset.f) {
    filter = t.dataset.f; save('filter', filter);
    for (const b of document.querySelectorAll('#filter button')) b.classList.toggle('on', b === t);
  } else if (t.dataset.mode) { setListMode(t.dataset.mode); showDone = false; }
  else if (t.dataset.biome) { selBiome = t.dataset.biome; save('selBiome', selBiome); showDone = false; }
  else if (t.dataset.id) { selected = t.dataset.id; save('sel', selected); showDone = false; }
  else if (t.dataset.goto) { selected = t.dataset.goto; save('sel', selected); setListMode('ach'); showDone = false; }
  else if (t.dataset.exp) { expanded.has(t.dataset.exp) ? expanded.delete(t.dataset.exp) : expanded.add(t.dataset.exp); }
  else if (t.dataset.act === 'pin') { pinned.has(selected) ? pinned.delete(selected) : pinned.add(selected); save('pinned', [...pinned]); }
  else if (t.dataset.act === 'hide') {
    if (hidden.has(selected)) hidden.delete(selected);
    else { hidden.add(selected); if (pinned.delete(selected)) save('pinned', [...pinned]); }
    save('hidden', [...hidden]);
  }
  else if (t.dataset.act === 'toggleDone') showDone = !showDone;
  else if (t.dataset.group) { groupBy = t.dataset.group; save('groupBy', groupBy); }
  else if (t.dataset.gsort) { groupSort = t.dataset.gsort; save('groupSort', groupSort); }
  else if (t.dataset.collapse) { const k = t.dataset.collapse; collapsed.has(k) ? collapsed.delete(k) : collapsed.add(k); save('collapsed', [...collapsed]); }
  else if (t.dataset.act === 'hideUncraftable') { hideUncraftable = !hideUncraftable; save('hideUncraftable', hideUncraftable); }
  else if (t.dataset.act === 'nestCat') { nestCat = !nestCat; save('nestCat', nestCat); }
  else if (t.dataset.act === 'toggleShop') { shopOpen = !shopOpen; save('shopOpen', shopOpen); }
  if (state && catalog) render();
});
$('search').addEventListener('input', () => { if (state && catalog) renderList(); });
for (const b of document.querySelectorAll('#filter button')) b.classList.toggle('on', b.dataset.f === filter);
function setListMode(m) {
  listMode = m; save('listMode', m);
  for (const b of document.querySelectorAll('#listMode button')) b.classList.toggle('on', b.dataset.mode === m);
  $('search').placeholder = m === 'biome' ? 'Search requirements or achievements…' : 'Search achievements or items…';
}
setListMode(listMode);

poll();
