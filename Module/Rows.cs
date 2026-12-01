// The compact rows in /api/catalog and /api/state. The page reads them by position, so each layout is
// written once, here. Tests/fixtures/rows.json holds a sample of every row: the C# tests check the module
// still writes it, and the page tests check the page still reads it. Change a layout in all three places.
using System.Collections.Generic;

namespace AchievementTracker
{
    internal static class Rows
    {
        // Catalog: an achievement requirement. op is RequirementOperator; mod is KillModifiers;
        // itemToken is the item a craft/food/pickup/pickable requirement is about, or null.
        public static object[] Requirement(string kind, string key, float need, int op, int mod, string itemToken) =>
            [kind, key, need, op, mod, itemToken];

        // Catalog: a recipe or piece material. Upgrade-only materials (battle idols) are only used by upgrader stations.
        public static object[] Material(string token, int amount, bool upgradeOnly) => [token, amount, upgradeOnly ? 1 : 0];

        // Catalog: a creature. Biomes are Heightmap.Biome flags.
        public static object[] Creature(string token, string prefab, int naturalBiomes, int raidBiomes, bool boss, HashSet<string> raids) =>
            [token, prefab, naturalBiomes, raidBiomes, boss, raids];

        // Catalog: conversions, keyed [out, station, in, ...] like every conversion row.
        public static string[] Cook(string output, string station, string input, string seconds, bool fuel, string prefab) =>
            [output, station, input, seconds, fuel ? "1" : "0", prefab];

        public static string[] Ferment(string output, string station, string input, string produced, string prefab) =>
            [output, station, input, produced, prefab];

        public static string[] Smelt(string output, string station, string input, string prefab) => [output, station, input, prefab];

        // State: one achievement. values follow the catalog's requirements; raw holds the profile-wide value
        // where it differs from the difficulty's.
        public static object[] Achievement(bool unlocked, float[] values, Dictionary<int, float> raw) => [unlocked, values, raw];

        // State: a cooking station slot. status is 0 cooking, 1 done, 2 burnt.
        public static object[] Slot(string itemPrefab, int status, string displayName) => [itemPrefab, status, displayName];

        // State, avail: a recipe at the current station.
        public static object[] AvailItem(bool canCraftNow, bool materials, bool known, List<string> undiscovered, int stationLevelKnown) =>
            [canCraftNow, materials, known, undiscovered, stationLevelKnown];

        // State, avail: a piece with the build tool.
        public static object[] AvailPiece(bool canBuildNow, bool stationInRange, bool materials, bool known, List<string> undiscovered) =>
            [canBuildNow, stationInRange, materials, known, undiscovered];

        // State, known: recipe and piece unlocks.
        public static object[] KnownItem(bool known, List<string> undiscovered, int stationLevelKnown) => [known, undiscovered, stationLevelKnown];

        public static object[] KnownPiece(bool known, List<string> undiscovered) => [known, undiscovered];
    }
}
