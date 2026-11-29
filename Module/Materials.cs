// The craft and build material rules, on plain values so they can be tested without the game.
// Availability.cs copies game objects into these; the rules mirror Player.HaveRequirementItems
// (crafting) and Player.HaveRequirements (building).
using System.Collections.Generic;

namespace AchievementTracker
{
    // One recipe or piece material: Piece.Requirement plus the item's max quality.
    internal sealed record Mat(string Token, int Amount, bool UpgradeOnly, int MaxQuality);

    // Item counts per quality level, from inventory and the chests ValheimPlus crafts from.
    internal sealed class MaterialCounts
    {
        private readonly int _worldLevel;
        private readonly Dictionary<string, Dictionary<int, int>> _byQuality = new();

        public MaterialCounts(int worldLevel) { _worldLevel = worldLevel; }

        // Like the game, items from a lower world level don't count.
        public void Add(string token, int quality, int stack, int itemWorldLevel)
        {
            if (itemWorldLevel < _worldLevel) return;
            if (!_byQuality.TryGetValue(token, out var byQ)) _byQuality[token] = byQ = new Dictionary<int, int>();
            byQ.TryGetValue(quality, out var n);
            byQ[quality] = n + stack;
        }

        // Crafting counts each quality level separately and takes the best one, quality 1..maxQuality.
        public int Best(string token, int maxQuality)
        {
            if (!_byQuality.TryGetValue(token, out var byQ)) return 0;
            var best = 0;
            foreach (var kv in byQ)
                if (kv.Key >= 1 && kv.Key <= maxQuality && kv.Value > best) best = kv.Value;
            return best;
        }

        // Building totals every quality level.
        public int Total(string token)
        {
            if (!_byQuality.TryGetValue(token, out var byQ)) return 0;
            var sum = 0;
            foreach (var v in byQ.Values) sum += v;
            return sum;
        }

        // Whether the materials for a recipe are there, at a station that is an upgrader or not (null: no station).
        // Like the game, a zero-amount material still counts, and satisfies a "one of" recipe.
        public bool CanCraft(IEnumerable<Mat> mats, bool oneOf, bool? stationUpgrader)
        {
            bool any = false, all = true;
            foreach (var m in mats)
            {
                if (!Materials.UsedAt(m, stationUpgrader)) continue;
                var ok = Best(m.Token, m.MaxQuality) >= m.Amount;
                any |= ok;
                all &= ok;
            }
            return oneOf ? any : all;
        }

        public bool CanBuild(IEnumerable<Mat> mats)
        {
            foreach (var m in mats)
                if (m.Amount > 0 && Total(m.Token) < m.Amount) return false;
            return true;
        }
    }

    internal static class Materials
    {
        // The game's rule: upgrade-only materials (battle idols) are used only at upgrader stations,
        // and normal materials everywhere else. No station counts as a normal one.
        public static bool UsedAt(Mat m, bool? stationUpgrader) => m.UpgradeOnly == (stationUpgrader ?? false);

        // A material the player still has to bring for the recipe at its own station.
        public static bool Needed(Mat m, bool? stationUpgrader) => m.Amount > 0 && UsedAt(m, stationUpgrader);

        // Whether the station you're at (null: none) can craft a recipe that needs this station (null: none) and level.
        public static bool StationOk(string needed, int minLevel, string at, int atLevel) =>
            needed == null || (at != null && at == needed && atLevel >= minLevel);
    }
}
