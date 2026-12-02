// Clicks inside the HTML that list.ts and detail.ts render, found by their data- attributes. Goes away with them.
import { prefs, save, view, type GroupBy } from '../lib/view.svelte';

function toggle(set: Set<string>, k: string) { if (!set.delete(k)) set.add(k); }

export function handleBridgeClick(ev: MouseEvent) {
  const target = ev.target as Element;
  if (target.closest('a.wiki')) return; // let the link open; don't also expand the chip
  const t = target.closest<HTMLElement>('[data-id],[data-act],[data-exp],[data-goto],[data-group],[data-gsort],[data-collapse],[data-biome]');
  if (!t) return;
  const d = t.dataset;
  if (d.biome) { prefs.selBiome = d.biome; save('selBiome', d.biome); view.showDone = false; }
  else if (d.id) { prefs.selected = d.id; save('sel', d.id); view.showDone = false; }
  else if (d.goto) { prefs.selected = d.goto; save('sel', d.goto); prefs.listMode = 'ach'; save('listMode', 'ach'); view.showDone = false; }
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
}
