// Part of /api/state. Property names become camelCase JSON keys (see Json.cs), in this order.
// Compact rows stay arrays (object[]) because the page reads them by position; their layouts are in Rows.cs.
using System.Collections.Generic;
using Newtonsoft.Json;

namespace AchievementTracker
{
    internal sealed record StationInfo(
        string Type,
        string Name,
        string Prefab,
        float Dist,
        bool Owner,
        string OwnerName,
        [property: JsonProperty(NullValueHandling = NullValueHandling.Ignore)] int? Level,            // crafting stations only
        [property: JsonProperty(NullValueHandling = NullValueHandling.Ignore)] List<object[]> Slots); // cooking stations only
}
