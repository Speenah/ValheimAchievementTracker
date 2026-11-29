// Creature biomes from the world's spawn lists and raid events, on plain values so the rules can be tested.
// BuildCatalog copies SpawnSystem and RandEventSystem data into these. Biomes are Heightmap.Biome flags.
using System;
using System.Collections.Generic;

namespace AchievementTracker
{
    // One spawner: the prefab it spawns, its biome flags, and whether a boss kill or a persistent event gates it.
    internal sealed record Spawner(string Prefab, int Biome, bool Gated);

    // One creature a raid event spawns.
    internal sealed record RaidSpawn(string Prefab, int Biome, string Event);

    internal static class SpawnBiomes
    {
        // Spawners gated by a boss kill ("defeated_queen": Seekers in other biomes) or a persistent event
        // (Fimbulvinter) spread creatures beyond their home biome.
        public static bool IsGated(string requiredPersistentEvent, string requiredGlobalKey) =>
            !string.IsNullOrEmpty(requiredPersistentEvent) ||
            (requiredGlobalKey ?? "").StartsWith("defeated_", StringComparison.OrdinalIgnoreCase);

        // Prefab -> biome flags it spawns in. Gated spawners only count for creatures with no other spawn,
        // or every post-boss creature would look multi-biome. A gated spawn in every biome (-1) says nothing.
        public static Dictionary<string, int> Natural(IEnumerable<Spawner> spawners)
        {
            var natural = new Dictionary<string, int>();
            var spread = new Dictionary<string, int>();
            foreach (var s in spawners)
            {
                var d = s.Gated ? spread : natural;
                d[s.Prefab] = (d.TryGetValue(s.Prefab, out var f) ? f : 0) | s.Biome;
            }
            foreach (var kv in spread)
                if (!natural.ContainsKey(kv.Key)) natural[kv.Key] = kv.Value == -1 ? 0 : kv.Value;
            return natural;
        }

        // Prefab -> biome flags of the raids that spawn it, and the raids' names.
        public static Dictionary<string, int> Raids(IEnumerable<RaidSpawn> spawns, Dictionary<string, HashSet<string>> names)
        {
            var raid = new Dictionary<string, int>();
            foreach (var s in spawns)
            {
                raid[s.Prefab] = (raid.TryGetValue(s.Prefab, out var f) ? f : 0) | s.Biome;
                if (!names.TryGetValue(s.Prefab, out var rs)) names[s.Prefab] = rs = [];
                rs.Add(s.Event);
            }
            return raid;
        }
    }
}
