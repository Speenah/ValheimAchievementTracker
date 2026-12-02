// The chips on a requirement card: biomes where it can be progressed; for kills the creature's biomes, raids and
// boss flag; for fishing the bait it bites on (catalog.fishBaits, likeliest first).
import { creatureInfo } from './biomes';
import { chestCount } from './crafting';
import { fmt } from './format';
import { model, name } from './model.svelte';
import type { Req } from './types';

export interface ChipInfo { text: string; tone?: string; tip?: string }

export function cardChips(r: Req, biomes: string[]): ChipInfo[] {
  if (r[0] === 'kill') {
    const c = creatureInfo(r[1]);
    const out: ChipInfo[] = c.biomes.map((b) => ({ text: b }));
    const realRaids = c.raids.filter((x) => !x.startsWith('Hildir'));
    if (realRaids.length) out.push({ text: c.biomes.length ? 'also in raids' : 'Raids only', tone: 'raid', tip: realRaids.join(', ') });
    if (c.boss) out.push({ text: 'Boss', tone: 'boss' });
    if (!c.known && !realRaids.length) out.push({ text: 'Biome unknown', tone: 'unk' });
    return out;
  }
  const out: ChipInfo[] = biomes.map((b) => ({ text: b }));
  if (r[0] === 'pickable') out.push(...baitChips(r[5] || r[1]));
  return out;
}

// Bait you carry is ticked; bait in a nearby chest says so, like "Materials ready".
function baitChips(tok: string): ChipInfo[] {
  return (model.catalog.fishBaits?.[tok] || []).map((b) => {
    if (model.state.inv[b]) return { text: '✓ ' + name(b), tone: 'bait have', tip: 'Bait, in your inventory' };
    if (chestCount(b)) {
      const d = model.state.chestDist?.[b];
      return { text: name(b) + ' · in a nearby chest' + (d != null ? ', ' + fmt(d) + ' m' : ''), tone: 'bait chest', tip: 'Bait, in a nearby chest' };
    }
    return { text: name(b), tone: 'bait', tip: 'Bait' };
  });
}
