// Polls /api/state every second, refetches /api/catalog when its version changes, and renders the page.
import './style.css';
import { loadCatalog } from './lib/catalogIndex';
import { feed, resetChanges, trackChanges } from './lib/feed';
import { esc } from './lib/format';
import { model } from './lib/model';
import { progressOf } from './lib/progress';
import { prefs, save, view, type Filter, type GroupBy } from './lib/view';
import type { Catalog, NotReady, State } from './lib/types';
import { detailHtml } from './render/detail';
import { listHtml } from './render/list';
import { feedHtml, stationsHtml } from './render/side';

const POLL_MS = 1000;

const $ = (id: string) => document.getElementById(id)!;
const search = $('search') as HTMLInputElement;
const rendered = new WeakMap<Element, string>();
// Writes only when the content changed: re-rendering every second used to swallow clicks.
function setHtml(el: Element, html: string) { if (rendered.get(el) !== html) { rendered.set(el, html); el.innerHTML = html; } }

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error((await r.text()) || String(r.status));
  return r.json();
}

async function poll() {
  try {
    const s = await getJson<State | NotReady>('/api/state');
    if (s.ok && (!model.catalog || model.catalog.v !== s.catalogV)) {
      loadCatalog(await getJson<Catalog>('/api/catalog'));
      resetChanges();
    }
    $('live').className = 'dot live';
    if (!s.ok) { model.state = null!; renderOffline(s.reason); }
    else { trackChanges(s); model.state = s; render(); }
  } catch {
    $('live').className = 'dot off';
    let host: { error?: string } | null = null;
    try { host = await getJson('/api/host'); } catch { /* the game isn't running */ }
    renderOffline(host ? ('Tracker module problem: ' + (host.error || 'not loaded')) : 'Game not reachable. Is Valheim running with the tracker installed?');
  }
  setTimeout(poll, POLL_MS);
}

function renderOffline(reason: string) {
  $('who').textContent = reason || 'Waiting for the game…';
  $('banner').hidden = true;
}

function render() {
  const { state, idx } = model;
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
    (prefs.hidden.size ? ' · ' + prefs.hidden.size + ' hidden' : '');

  setHtml($('achList'), listHtml());
  setHtml($('detail'), detailHtml());
  setHtml($('stations'), stationsHtml());
  if (feed.length) setHtml($('feed'), feedHtml(feed));
  view.flashKeys.clear();
}

function toggle(set: Set<string>, k: string) { if (!set.delete(k)) set.add(k); }

document.addEventListener('click', (ev) => {
  const target = ev.target as Element;
  if (target.closest('a.wiki')) return; // let the link open; don't also expand the chip
  const t = target.closest<HTMLElement>('[data-id],[data-act],[data-exp],[data-goto],[data-group],[data-gsort],[data-collapse],[data-biome],#filter button,#listMode button');
  if (!t) return;
  const d = t.dataset;
  if (d.f) {
    prefs.filter = d.f as Filter; save('filter', prefs.filter);
    for (const b of document.querySelectorAll('#filter button')) b.classList.toggle('on', b === t);
  } else if (d.mode) { setListMode(d.mode as 'ach' | 'biome'); view.showDone = false; }
  else if (d.biome) { prefs.selBiome = d.biome; save('selBiome', d.biome); view.showDone = false; }
  else if (d.id) { prefs.selected = d.id; save('sel', d.id); view.showDone = false; }
  else if (d.goto) { prefs.selected = d.goto; save('sel', d.goto); setListMode('ach'); view.showDone = false; }
  else if (d.exp) toggle(view.expanded, d.exp);
  else if (d.act === 'pin' && prefs.selected) { toggle(prefs.pinned, prefs.selected); save('pinned', [...prefs.pinned]); }
  else if (d.act === 'hide' && prefs.selected) {
    if (prefs.hidden.has(prefs.selected)) prefs.hidden.delete(prefs.selected);
    else { prefs.hidden.add(prefs.selected); if (prefs.pinned.delete(prefs.selected)) save('pinned', [...prefs.pinned]); }
    save('hidden', [...prefs.hidden]);
  }
  else if (d.act === 'toggleDone') view.showDone = !view.showDone;
  else if (d.group) { prefs.groupBy = d.group as GroupBy; save('groupBy', d.group); }
  else if (d.gsort) { prefs.groupSort = d.gsort as 'count' | 'name'; save('groupSort', d.gsort); }
  else if (d.collapse) { toggle(prefs.collapsed, d.collapse); save('collapsed', [...prefs.collapsed]); }
  else if (d.act === 'hideUncraftable') { prefs.hideUncraftable = !prefs.hideUncraftable; save('hideUncraftable', prefs.hideUncraftable); }
  else if (d.act === 'nestCat') { prefs.nestCat = !prefs.nestCat; save('nestCat', prefs.nestCat); }
  else if (d.act === 'toggleShop') { prefs.shopOpen = !prefs.shopOpen; save('shopOpen', prefs.shopOpen); }
  if (model.state && model.catalog) render();
});

search.addEventListener('input', () => { view.search = search.value; if (model.state && model.catalog) setHtml($('achList'), listHtml()); });
for (const b of document.querySelectorAll<HTMLElement>('#filter button')) b.classList.toggle('on', b.dataset.f === prefs.filter);

function setListMode(m: 'ach' | 'biome') {
  prefs.listMode = m; save('listMode', m);
  for (const b of document.querySelectorAll<HTMLElement>('#listMode button')) b.classList.toggle('on', b.dataset.mode === m);
  search.placeholder = m === 'biome' ? 'Search requirements or achievements…' : 'Search achievements or items…';
}
setListMode(prefs.listMode);

poll();
