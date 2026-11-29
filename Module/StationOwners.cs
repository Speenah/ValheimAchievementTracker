// Who owns a station, as the station panel names it. On a server, cooked or forged output is credited to the
// station's owner, so this tells the player whether the food they take off will count for them.
using System.Collections.Generic;

namespace AchievementTracker
{
    internal static class StationOwners
    {
        // Session id -> name, from the player list (a player's character carries that player's id) and the server.
        public static Dictionary<long, string> Names(IEnumerable<KeyValuePair<long, string>> players, long? serverId)
        {
            var who = new Dictionary<long, string>();
            foreach (var p in players) who[p.Key] = p.Value;
            if (serverId is { } id && !who.ContainsKey(id)) who[id] = "the server";
            return who;
        }

        // The owner's label: 0 is nobody, then you, then a known name, else the raw id.
        public static string Label(long ownerId, long myId, IReadOnlyDictionary<long, string> names) =>
            ownerId == 0 ? "nobody" : ownerId == myId ? "you" : names.TryGetValue(ownerId, out var n) ? n : "unknown (" + ownerId + ")";
    }
}
