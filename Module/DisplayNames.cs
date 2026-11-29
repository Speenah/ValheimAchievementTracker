// Display names for game tokens and prefab names, on plain strings so the fallbacks can be tested.
// TrackerModule.Name() does the game lookups and passes their results here.
using System;
using System.Text.RegularExpressions;

namespace AchievementTracker
{
    internal static class DisplayNames
    {
        private static readonly Regex RichText =
            new("</?(color|b|i|size|material|quad|sprite)(=[^>]*)?>", RegexOptions.IgnoreCase);

        private static readonly Regex CamelHump = new("([a-z])([A-Z])");

        // Some names carry Unity rich-text tags, e.g. "<color=orange>Brenna</color>" for Hildir's minibosses.
        public static string StripRichText(string s) => RichText.Replace(s, "");

        // The game returns a missing translation as the token itself, or "[token]".
        public static bool IsUntranslated(string token, string localized) =>
            string.IsNullOrEmpty(localized) || localized == token || localized.StartsWith("[");

        // A token's name: its translation, else (untranslated, e.g. $spiritcaller_boar) its creature's prefab name,
        // else its item's prefab name split at camel case ("TankardDvergr" -> "Tankard Dvergr").
        // The prefab names are null when the token isn't a creature or an item. Null means no name was found.
        public static string ForToken(string token, string localized, string creaturePrefab, string itemPrefab)
        {
            if (!IsUntranslated(token, localized)) return localized;
            if (creaturePrefab != null) return PrettyPrefab(creaturePrefab);
            if (itemPrefab != null) return CamelHump.Replace(PrettyPrefab(itemPrefab), "$1 $2");
            return localized;
        }

        // "Boar_spiritcaller" -> "Spirit Boar (Spirit Caller summon)"; otherwise underscores to spaces.
        public static string PrettyPrefab(string prefab)
        {
            const string sc = "_spiritcaller";
            if (prefab.Length > sc.Length && prefab.EndsWith(sc, StringComparison.OrdinalIgnoreCase))
            {
                var animal = prefab.Substring(0, prefab.Length - sc.Length);
                return "Spirit " + char.ToUpperInvariant(animal[0]) + animal.Substring(1) + " (Spirit Caller summon)";
            }
            return prefab.Replace('_', ' ');
        }
    }
}
