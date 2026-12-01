using System.Collections.Generic;
using System.Text.RegularExpressions;
using Xunit;
using ItemType = ItemDrop.ItemData.ItemType;
using SkillType = Skills.SkillType;
using Biome = Heightmap.Biome;

namespace AchievementTracker.Tests
{
    // web/src/lib/gameEnums.ts hard-codes numbers from game enums. A game update that renumbers one still compiles,
    // but the page would quietly sort items into the wrong category or read the wrong biome.
    // The enum values below compile into this test as constants, so no game code runs.
    public class GameEnumTests
    {
        private static readonly string App = Repo.Read("web/src/lib/gameEnums.ts");

        [Fact]
        public void ItemTypesMatchTheGame()
        {
            var game = new Dictionary<string, int>
            {
                [nameof(ItemType.Material)] = (int)ItemType.Material,
                [nameof(ItemType.Consumable)] = (int)ItemType.Consumable,
                [nameof(ItemType.Helmet)] = (int)ItemType.Helmet,
                [nameof(ItemType.Chest)] = (int)ItemType.Chest,
                [nameof(ItemType.Legs)] = (int)ItemType.Legs,
                [nameof(ItemType.Misc)] = (int)ItemType.Misc,
                [nameof(ItemType.Shoulder)] = (int)ItemType.Shoulder,
                [nameof(ItemType.Utility)] = (int)ItemType.Utility,
                [nameof(ItemType.Tool)] = (int)ItemType.Tool,
                [nameof(ItemType.AmmoNonEquipable)] = (int)ItemType.AmmoNonEquipable,
                [nameof(ItemType.Trinket)] = (int)ItemType.Trinket,
            };
            AssertSame(game, ObjectTable("IT"), "IT");
        }

        [Fact]
        public void SkillTypesMatchTheGame()
        {
            var game = new Dictionary<string, int>
            {
                [nameof(SkillType.Swords)] = (int)SkillType.Swords,
                [nameof(SkillType.Knives)] = (int)SkillType.Knives,
                [nameof(SkillType.Clubs)] = (int)SkillType.Clubs,
                [nameof(SkillType.Polearms)] = (int)SkillType.Polearms,
                [nameof(SkillType.Spears)] = (int)SkillType.Spears,
                [nameof(SkillType.Blocking)] = (int)SkillType.Blocking,
                [nameof(SkillType.Axes)] = (int)SkillType.Axes,
                [nameof(SkillType.Bows)] = (int)SkillType.Bows,
                [nameof(SkillType.ElementalMagic)] = (int)SkillType.ElementalMagic,
                [nameof(SkillType.BloodMagic)] = (int)SkillType.BloodMagic,
                [nameof(SkillType.Unarmed)] = (int)SkillType.Unarmed,
                [nameof(SkillType.Pickaxes)] = (int)SkillType.Pickaxes,
                [nameof(SkillType.Crossbows)] = (int)SkillType.Crossbows,
                [nameof(SkillType.Fishing)] = (int)SkillType.Fishing,
                [nameof(SkillType.Farming)] = (int)SkillType.Farming,
            };
            AssertSame(game, ObjectTable("SK"), "SK");
        }

        [Fact]
        public void BiomeFlagsMatchTheGame()
        {
            // The page's display names differ from the enum names ("Mountains" is Biome.Mountain).
            var game = new Dictionary<string, int>
            {
                ["Meadows"] = (int)Biome.Meadows,
                ["Black Forest"] = (int)Biome.BlackForest,
                ["Swamp"] = (int)Biome.Swamp,
                ["Mountains"] = (int)Biome.Mountain,
                ["Plains"] = (int)Biome.Plains,
                ["Mistlands"] = (int)Biome.Mistlands,
                ["Ashlands"] = (int)Biome.AshLands,
                ["Deep North"] = (int)Biome.DeepNorth,
                ["Ocean"] = (int)Biome.Ocean,
            };
            var line = Match(@"const BIOMES: [^=]* = \[([^\n]*)\];");
            var page = new Dictionary<string, int>();
            foreach (Match m in Regex.Matches(line, @"\[(\d+), '([^']+)'\]")) page[m.Groups[2].Value] = int.Parse(m.Groups[1].Value);
            AssertSame(game, page, "BIOMES");
        }

        [Fact]
        public void RequirementOperatorsMatchTheGame()
        {
            // met(op, have, need): a case per operator, and >= as the default.
            var body = Match(@"function met\(op: number, have: number, need: number\): boolean \{(.*?)\n\}");
            var page = new Dictionary<string, int>();
            foreach (Match m in Regex.Matches(body, @"case (\d+): return have (\S+) need")) page[m.Groups[2].Value] = int.Parse(m.Groups[1].Value);
            Assert.Matches(@"default: return have >= need", body);
            page[">="] = (int)RequirementOperator.AboveEquals;
            var game = new Dictionary<string, int>
            {
                [">="] = (int)RequirementOperator.AboveEquals,
                ["<="] = (int)RequirementOperator.BelowEquals,
                ["==="] = (int)RequirementOperator.Equals,
                ["!=="] = (int)RequirementOperator.NotEquals,
            };
            AssertSame(game, page, "met()");
        }

        [Fact]
        public void KillModifierLabelsMatchTheGame()
        {
            // KILL_MODS is indexed by the requirement's KillModifiers value.
            var line = Match(@"const KILL_MODS = \[([^\n]*)\];");
            var labels = new List<string>();
            foreach (Match m in Regex.Matches(line, @"'([^']*)'")) labels.Add(m.Groups[1].Value);
            var page = new Dictionary<string, int>();
            for (var i = 0; i < labels.Count; i++) page[labels[i]] = i;
            var game = new Dictionary<string, int>
            {
                [""] = (int)KillModifiers.MixedAndTotal,
                ["unarmed"] = (int)KillModifiers.Unarmed,
                ["with magic"] = (int)KillModifiers.Magic,
                ["ranged"] = (int)KillModifiers.Ranged,
                ["melee"] = (int)KillModifiers.Melee,
            };
            AssertSame(game, page, "KILL_MODS");
        }

        // A one-line object literal of numbers: const NAME = { Key: 1, Other: 2 };
        private static Dictionary<string, int> ObjectTable(string name)
        {
            var body = Match(@"const " + name + @" = \{([^\n]*)\};");
            var table = new Dictionary<string, int>();
            foreach (Match m in Regex.Matches(body, @"(\w+): (\d+)")) table[m.Groups[1].Value] = int.Parse(m.Groups[2].Value);
            return table;
        }

        private static string Match(string pattern)
        {
            var m = Regex.Match(App, pattern, RegexOptions.Singleline);
            Assert.True(m.Success, "Not found in gameEnums.ts: " + pattern);
            return m.Groups[1].Value;
        }

        // Same keys and values; a key only on one side means the table in this test or in gameEnums.ts needs updating.
        private static void AssertSame(Dictionary<string, int> game, Dictionary<string, int> page, string table)
        {
            Assert.NotEmpty(page);
            foreach (var kv in page)
            {
                Assert.True(game.ContainsKey(kv.Key), $"{table}: '{kv.Key}' is in gameEnums.ts but not in this test");
                Assert.True(game[kv.Key] == kv.Value, $"{table}: '{kv.Key}' is {kv.Value} in gameEnums.ts but {game[kv.Key]} in the game");
            }
            foreach (var key in game.Keys) Assert.True(page.ContainsKey(key), $"{table}: '{key}' is in this test but not in gameEnums.ts");
        }
    }
}
