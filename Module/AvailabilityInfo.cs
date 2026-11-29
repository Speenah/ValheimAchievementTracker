// Part of /api/state. Property names become camelCase JSON keys (see Json.cs), in this order.
// Compact rows stay arrays (object[]) because the page reads them by position; their layouts are in Rows.cs.
using System.Collections.Generic;

namespace AchievementTracker
{
    // Craft and build readiness, from Availability.cs.
    internal sealed record AvailabilityInfo(
        string Time,
        string Station,
        string StationTok,
        int Level,
        string Tool,
        Dictionary<string, object[]> Items,  // item token -> row
        Dictionary<string, object[]> Pieces, // piece token -> row
        int Chests,
        Dictionary<string, int> ChestInv,
        VerifyInfo Verify,
        float Ms);

    internal sealed record VerifyInfo(int Checked, int Mismatches, string Last);
}
