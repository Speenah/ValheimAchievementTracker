// The hand-maintained tables: a typo in a biome name drops that biome without any error.
import { expect, test } from 'vitest';
import { BIOME_GROUPS } from '../src/lib/biomes';
import { BIOMES } from '../src/lib/gameEnums';
import { CREATURE_OVERRIDES, FISH_FALLBACK, LOCATION_SPAWNS, STAT_BIOMES } from '../src/lib/tables';
import { BIOME_DESC } from '../src/render/detail';

const biomes = new Set(BIOMES.map(([, n]) => n));

function expectBiomes(table: string, list: string[], where: string) {
  for (const b of list) expect(biomes.has(b), `${table}: '${b}' (${where}) is not a biome in BIOMES`).toBe(true);
}

test('CREATURE_OVERRIDES uses known biomes and has a hint for every creature', () => {
  for (const [tok, o] of Object.entries(CREATURE_OVERRIDES)) {
    expect(tok.startsWith('$'), `CREATURE_OVERRIDES: '${tok}' is not a token`).toBe(true);
    expectBiomes('CREATURE_OVERRIDES', o.b, tok);
    expect(o.how, `CREATURE_OVERRIDES: '${tok}' has no 'how'`).toBeTypeOf('string');
  }
});

test('LOCATION_SPAWNS uses known biomes', () => {
  for (const [tok, list] of Object.entries(LOCATION_SPAWNS)) {
    expect(tok.startsWith('$'), `LOCATION_SPAWNS: '${tok}' is not a token`).toBe(true);
    expect(list.length, `LOCATION_SPAWNS: '${tok}' has no biomes`).toBeGreaterThan(0);
    expectBiomes('LOCATION_SPAWNS', list, tok);
  }
});

test('STAT_BIOMES and FISH_FALLBACK use known biomes', () => {
  for (const [stat, list] of Object.entries(STAT_BIOMES)) expectBiomes('STAT_BIOMES', list, stat);
  for (const [tok, list] of Object.entries(FISH_FALLBACK)) expectBiomes('FISH_FALLBACK', list, tok);
});

test('BIOME_DESC describes only biome groups', () => {
  for (const g of Object.keys(BIOME_DESC)) expect(BIOME_GROUPS, `BIOME_DESC: '${g}' is not a biome group`).toContain(g);
});
