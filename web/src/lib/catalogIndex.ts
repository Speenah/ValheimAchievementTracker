import { biomeGroupOf, reqBiomes } from './biomes';
import { clearCategoryCache } from './categories';
import { model, type Cook, type Ferment, type Piece, type Smelt } from './model.svelte';
import { categorize, reqTitle } from './progress';
import type { Catalog } from './types';

// Sets a new catalog and rebuilds the lookup tables derived from it.
export function loadCatalog(catalog: Catalog) {
  model.catalog = catalog;
  clearCategoryCache();
  const cookBy: Record<string, Cook[]> = {}, fermentBy: Record<string, Ferment[]> = {}, smeltBy: Record<string, Smelt[]> = {}, piecesBy: Record<string, Piece[]> = {};
  for (const r of catalog.cook) (cookBy[r[0]] ||= []).push({ station: r[1], from: r[2], secs: +r[3], fuel: r[4] === '1', prefab: r[5] });
  for (const r of catalog.ferment) (fermentBy[r[0]] ||= []).push({ station: r[1], from: r[2], produced: +r[3] });
  for (const r of catalog.smelt) (smeltBy[r[0]] ||= []).push({ station: r[1], from: r[2] });
  for (const [prefab, p] of Object.entries(catalog.pieces)) (piecesBy[p.name] ||= []).push({ prefab, ...p });
  const achs = catalog.achievements.map((a, i) => ({ ...a, i, cat: categorize(a), search: '', biomes: [] as string[][], bgroup: [] as string[] }));
  for (const a of achs) a.search = [a.name, a.desc, ...a.reqs.map(reqTitle)].join(' ').toLowerCase();
  model.idx = { cookBy, fermentBy, smeltBy, piecesBy, achs, modded: new Map(Object.entries(catalog.modded || {})), byId: Object.fromEntries(achs.map((a) => [a.id, a])) };
  for (const a of achs) { a.biomes = a.reqs.map(reqBiomes); a.bgroup = a.biomes.map(biomeGroupOf); }
}
