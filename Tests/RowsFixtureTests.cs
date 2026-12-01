using System;
using System.Collections.Generic;
using System.IO;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;
using Xunit;

namespace AchievementTracker.Tests
{
    // The positional rows are the most fragile link between the module and the page. This test checks the module
    // still writes Tests/fixtures/rows.json; web/tests/rows.test.ts checks the page still reads that same file.
    // After a deliberate layout change, run once with AT_UPDATE_FIXTURES=1 to rewrite the file, then update the page.
    public class RowsFixtureTests
    {
        private const string Fixture = "Tests/fixtures/rows.json";

        // One of each row, from a small, consistent world: an iron sword at a forge, a troll, a cooking station.
        private static Dictionary<string, object> Sample() => new()
        {
            ["requirement"] = Rows.Requirement("craft", "SwordIron", 2f, (int)RequirementOperator.AboveEquals, (int)KillModifiers.MixedAndTotal, "$item_sword_iron"),
            ["killRequirement"] = Rows.Requirement("kill", "$enemy_troll", 3f, (int)RequirementOperator.AboveEquals, (int)KillModifiers.Ranged, null),
            ["material"] = Rows.Material("$item_iron", 20, false),
            ["upgradeMaterial"] = Rows.Material("$item_battleidol", 1, true),
            ["creature"] = Rows.Creature("$enemy_troll", "Troll", (int)Heightmap.Biome.BlackForest, (int)Heightmap.Biome.Meadows, false, ["hildirboss1"]),
            ["cook"] = Rows.Cook("$item_cookedmeat", "$piece_cookingstation", "$item_meat", "25", false, "piece_cookingstation"),
            ["ferment"] = Rows.Ferment("$item_mead_hp_minor", "$piece_fermenter", "$item_mead_base_hp_minor", "6", "fermenter"),
            ["smelt"] = Rows.Smelt("$item_copper", "$piece_smelter", "$item_copperore", "smelter"),
            ["achievement"] = Rows.Achievement(false, [1f, 1.5f], new Dictionary<int, float> { [1] = 2.5f }),
            ["slot"] = Rows.Slot("SerpentMeat", 1, "Serpent meat"),
            ["availItem"] = Rows.AvailItem(false, true, true, [], 2),
            ["availPiece"] = Rows.AvailPiece(false, false, true, false, ["$item_stone"]),
            ["knownItem"] = Rows.KnownItem(false, ["$item_iron"], 1),
            ["knownPiece"] = Rows.KnownPiece(true, []),
        };

        [Fact]
        public void TheModuleWritesTheRowsThePageReads()
        {
            var actual = JToken.Parse(Json.Write(Sample()));
            var path = Path.Combine(Repo.Root, Fixture);
            if (Environment.GetEnvironmentVariable("AT_UPDATE_FIXTURES") == "1")
                File.WriteAllText(path, Format(actual));
            var expected = JToken.Parse(File.ReadAllText(path));
            Assert.True(JToken.DeepEquals(expected, actual),
                "Rows changed. If on purpose, rerun with AT_UPDATE_FIXTURES=1 and update the page. Now:\n" + Format(actual));
        }

        // One row per line, LF endings, so a layout change reads well in a diff.
        private static string Format(JToken t)
        {
            var lines = new List<string>();
            foreach (var p in ((JObject)t).Properties()) lines.Add("  " + JsonConvert.ToString(p.Name) + ": " + p.Value.ToString(Formatting.None));
            return "{\n" + string.Join(",\n", lines) + "\n}\n";
        }
    }
}
