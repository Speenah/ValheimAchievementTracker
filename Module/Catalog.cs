// The shape of /api/catalog. Property names become camelCase JSON keys (see Json.cs), in this order.
// Compact rows stay arrays (object[]) because the page reads them by position; their layouts are in Rows.cs.
using System.Collections.Generic;
using Newtonsoft.Json;

namespace AchievementTracker
{
    internal sealed record Catalog(
        int V,
        string Built,
        List<AchievementInfo> Achievements,
        Dictionary<string, string> Modded,            // requirement key -> mod that added it
        Dictionary<string, List<RecipeInfo>> Recipes, // item token -> recipes
        Dictionary<string, ItemStats> ItemInfo,       // item token -> stats
        List<string[]> Cook,
        List<string[]> Ferment,
        List<string[]> Smelt,
        Dictionary<string, HashSet<string>> Drops,     // item token -> creatures that drop it
        Dictionary<string, HashSet<string>> Pickables, // item prefab -> pickable prefabs
        Dictionary<string, object[]> Creatures,        // prefab -> row
        Dictionary<string, int> FishBiomes,
        Dictionary<string, List<string>> FishBaits,    // fish token -> bait item tokens, likeliest first
        Dictionary<string, int> TreeBiomes,
        Dictionary<string, PieceInfo> Pieces,          // piece prefab -> piece
        Dictionary<string, string> Names);

    internal sealed record AchievementInfo(
        string Id,
        string Name,
        string Desc,
        bool Secret,
        bool Dynamic,
        bool Lenient,
        string Diff,
        int List,
        List<object[]> Reqs);

    internal sealed record RecipeInfo(
        string Station,
        int Level,
        bool Upgrader,
        int Amount,
        bool Enabled,
        bool UpgradeOnly,
        bool OneOf,
        List<object[]> Mats);

    // Raw item fields the page sorts and categorizes by. Keys are short because there's one per crafted item.
    internal sealed record ItemStats(
        [property: JsonProperty("t")] int ItemType,
        [property: JsonProperty("ao")] int AttachOverride,
        [property: JsonProperty("sk")] int SkillType,
        [property: JsonProperty("am")] string AmmoType,
        [property: JsonProperty("an")] string AttackAnimation,
        [property: JsonProperty("dmg")] float TotalDamage,
        [property: JsonProperty("f")] float[] Food,             // [health, stamina, eitr]
        [property: JsonProperty("se")] bool HasConsumeEffect,
        [property: JsonProperty("arm")] float Armor,
        [property: JsonProperty("dur")] float Durability,
        [property: JsonProperty("blk")] float BlockPower,
        [property: JsonProperty("tbb")] float TimedBlockBonus,
        [property: JsonProperty("adr")] float MaxAdrenaline,
        [property: JsonProperty("lsw")] int ListSortWeight,
        [property: JsonProperty("ap")] float[] AppendedFood);  // food of the item appended to the tooltip, or null

    internal sealed record PieceInfo(
        string Name,
        string Tool,
        string Cat,
        string Station,
        bool Enabled,
        List<object[]> Mats);
}
