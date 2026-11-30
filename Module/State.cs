// Part of /api/state. Property names become camelCase JSON keys (see Json.cs), in this order.
// Compact rows stay arrays (object[]) because the page reads them by position; their layouts are in Rows.cs.
using System.Collections.Generic;

namespace AchievementTracker
{
    internal sealed record State(
        bool Ok,
        int CatalogV,
        string Time,
        string Player,
        string World,
        string CurrentDiff,
        CheatInfo Cheat,
        List<object[]> Ach,                  // per achievement, in catalog order
        Dictionary<string, float> Current,   // best-ever stat requirement key -> the running stat behind it
        Dictionary<string, int> Inv,         // item token -> count
        List<StationInfo> Stations,
        AvailabilityInfo Avail,              // null until the first check at a station or with a build tool
        Dictionary<string, float> ChestDist, // item token -> metres to the nearest chest holding it
        KnownRecipes Known,
        Perf Perf);

    // Sent while there's no player, before the first full state.
    internal sealed record NotReady(bool Ok, string Reason, int CatalogV);

    internal sealed record CheatInfo(bool CanGet, bool UsedCheats, bool CheatedItem, bool Modded);

    internal sealed record Perf(float TickMs, float MaxTickMs, float CatalogMs, float AvailMs, int Bytes);
}
