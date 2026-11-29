// Part of /api/state. Property names become camelCase JSON keys (see Json.cs), in this order.
// Compact rows stay arrays (object[]) because the page reads them by position; their layouts are in Rows.cs.
using System.Collections.Generic;

namespace AchievementTracker
{
    // Recipe and piece unlocks, refreshed everywhere (not just at a station).
    internal sealed record KnownRecipes(
        Dictionary<string, object[]> Items,   // item token -> [known, [undiscovered materials], stationLevelKnown]
        Dictionary<string, object[]> Pieces); // piece token -> [known, [undiscovered materials]]
}
