// Numbers and orders from game enums. Tests/GameEnumTests.cs checks them against the game.

export const KILL_MODS = ['', 'unarmed', 'with magic', 'ranged', 'melee'];
// Heightmap.Biome flags, in progression order.
export const BIOMES: [number, string][] = [[1, 'Meadows'], [8, 'Black Forest'], [2, 'Swamp'], [4, 'Mountains'], [16, 'Plains'], [512, 'Mistlands'], [32, 'Ashlands'], [64, 'Deep North'], [256, 'Ocean']];
export const IT = { Material: 1, Consumable: 2, Helmet: 6, Chest: 7, Legs: 11, Misc: 16, Shoulder: 17, Utility: 18, Tool: 19, AmmoNonEquipable: 23, Trinket: 24 };
export const SK = { Swords: 1, Knives: 2, Clubs: 3, Polearms: 4, Spears: 5, Blocking: 6, Axes: 7, Bows: 8, ElementalMagic: 9, BloodMagic: 10, Unarmed: 11, Pickaxes: 12, Crossbows: 14, Fishing: 104, Farming: 106 };

// RequirementOperator.
export function met(op: number, have: number, need: number): boolean {
  switch (op) { case 1: return have <= need; case 2: return have === need; case 3: return have !== need; default: return have >= need; }
}
