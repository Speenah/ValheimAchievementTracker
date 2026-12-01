using System.Collections.Generic;
using System.Globalization;
using System.Threading;
using Newtonsoft.Json.Linq;
using Xunit;

namespace AchievementTracker.Tests
{
    // The JSON the page reads: number format, property names and the short item keys.
    public class JsonTests
    {
        [Theory]
        [InlineData(12f, "12")]
        [InlineData(0.5f, "0.5")]
        [InlineData(0.12345f, "0.123")]
        [InlineData(-3.25f, "-3.25")]
        [InlineData(float.NaN, "0")]
        [InlineData(float.PositiveInfinity, "0")]
        [InlineData(float.NegativeInfinity, "0")]
        public void FloatsHaveAtMostThreeDecimalsAndNoNaN(float value, string expected)
        {
            Assert.Equal("[" + expected + "]", Json.Write(new[] { value }));
        }

        [Fact]
        public void FloatsIgnoreTheCurrentCulture()
        {
            var old = Thread.CurrentThread.CurrentCulture;
            try
            {
                // German writes "1,5": the page would read that as two numbers, or fail to parse.
                Thread.CurrentThread.CurrentCulture = new CultureInfo("de-DE");
                Assert.Equal("[1.5]", Json.Write(new[] { 1.5f }));
            }
            finally { Thread.CurrentThread.CurrentCulture = old; }
        }

        [Fact]
        public void PropertiesAreCamelCaseButDictionaryKeysStayAsGiven()
        {
            var json = Json.Write(new CheatInfo(CanGet: true, UsedCheats: false, CheatedItem: false, Modded: true));
            Assert.Equal("{\"canGet\":true,\"usedCheats\":false,\"cheatedItem\":false,\"modded\":true}", json);

            var known = Json.Write(new KnownRecipes(
                Items: new Dictionary<string, object[]> { ["$item_SwordIron"] = [true] },
                Pieces: new Dictionary<string, object[]> { ["$piece_Workbench"] = [false] }));
            Assert.Equal("{\"items\":{\"$item_SwordIron\":[true]},\"pieces\":{\"$piece_Workbench\":[false]}}", known);
        }

        [Fact]
        public void ItemStatsUseTheShortKeysThePageReads()
        {
            var stats = new ItemStats(ItemType: 3, AttachOverride: 0, SkillType: 1, AmmoType: "", AttackAnimation: "swing_longsword",
                TotalDamage: 55.5f, Food: [0f, 0f, 0f], HasConsumeEffect: false, Armor: 0f, Durability: 200f, BlockPower: 10f,
                TimedBlockBonus: 1.5f, MaxAdrenaline: 0f, ListSortWeight: 100, AppendedFood: null);
            var o = JObject.Parse(Json.Write(stats));
            // The names the page's item categories (web/src/lib/categories.ts) use.
            Assert.Equal(["t", "ao", "sk", "am", "an", "dmg", "f", "se", "arm", "dur", "blk", "tbb", "adr", "lsw", "ap"],
                PropertyNames(o));
            Assert.Equal(JTokenType.Null, o["ap"]!.Type);
            Assert.Equal("55.5", o["dmg"]!.ToString());
        }

        private static List<string> PropertyNames(JObject o)
        {
            var names = new List<string>();
            foreach (var p in o.Properties()) names.Add(p.Name);
            return names;
        }
    }
}
