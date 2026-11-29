using Xunit;

namespace AchievementTracker.Tests
{
    // The material rules behind the "can craft / can build" badges, which mirror the game's own checks.
    public class MaterialsTests
    {
        private const string Wood = "$item_wood", Bronze = "$item_bronze", Idol = "$item_battleidol";

        private static MaterialCounts Counts(int worldLevel = 0) => new(worldLevel);

        [Fact]
        public void CraftingTakesTheBestSingleQualityLevel()
        {
            var c = Counts();
            c.Add(Bronze, quality: 1, stack: 3, itemWorldLevel: 0);
            c.Add(Bronze, quality: 2, stack: 4, itemWorldLevel: 0);
            Assert.Equal(4, c.Best(Bronze, maxQuality: 4));
            // 3 + 4 would be enough, but the game never mixes quality levels in one craft.
            Assert.False(c.CanCraft([new Mat(Bronze, 5, false, 4)], oneOf: false, stationUpgrader: false));
        }

        [Fact]
        public void CraftingIgnoresQualityLevelsOutsideOneToMax()
        {
            var c = Counts();
            c.Add(Wood, quality: 0, stack: 50, itemWorldLevel: 0);
            c.Add(Wood, quality: 2, stack: 50, itemWorldLevel: 0);
            c.Add(Wood, quality: 1, stack: 5, itemWorldLevel: 0);
            Assert.Equal(5, c.Best(Wood, maxQuality: 1));
        }

        [Fact]
        public void BuildingTotalsEveryQualityLevel()
        {
            var c = Counts();
            c.Add(Bronze, quality: 1, stack: 3, itemWorldLevel: 0);
            c.Add(Bronze, quality: 2, stack: 4, itemWorldLevel: 0);
            Assert.Equal(7, c.Total(Bronze));
            Assert.True(c.CanBuild([new Mat(Bronze, 7, false, 4)]));
            Assert.False(c.CanBuild([new Mat(Bronze, 8, false, 4)]));
        }

        [Fact]
        public void ItemsFromALowerWorldLevelDontCount()
        {
            var c = Counts(worldLevel: 2);
            c.Add(Wood, quality: 1, stack: 10, itemWorldLevel: 1);
            c.Add(Wood, quality: 1, stack: 4, itemWorldLevel: 2);
            c.Add(Wood, quality: 1, stack: 1, itemWorldLevel: 3);
            Assert.Equal(5, c.Best(Wood, maxQuality: 1));
            Assert.Equal(5, c.Total(Wood));
        }

        [Fact]
        public void UnknownItemsCountAsZero()
        {
            Assert.Equal(0, Counts().Best(Wood, 1));
            Assert.Equal(0, Counts().Total(Wood));
        }

        [Fact]
        public void AllMaterialsAreNeededUnlessTheRecipeIsOneOf()
        {
            var c = Counts();
            c.Add(Wood, 1, 10, 0);
            Mat[] mats = [new(Wood, 5, false, 1), new(Bronze, 1, false, 1)];
            Assert.False(c.CanCraft(mats, oneOf: false, stationUpgrader: false));
            Assert.True(c.CanCraft(mats, oneOf: true, stationUpgrader: false));
        }

        [Fact]
        public void AZeroAmountMaterialSatisfiesAOneOfRecipe()
        {
            // The game checks have >= amount, so a 0 amount passes even with none carried.
            Assert.True(Counts().CanCraft([new Mat(Wood, 0, false, 1)], oneOf: true, stationUpgrader: false));
        }

        [Fact]
        public void OneOfWithNoUsableMaterialsCantCraft()
        {
            var c = Counts();
            c.Add(Idol, 1, 5, 0);
            // The only material is upgrade-only, so a normal station sees none, and "one of" finds nothing.
            Assert.False(c.CanCraft([new Mat(Idol, 1, true, 1)], oneOf: true, stationUpgrader: false));
            Assert.True(c.CanCraft([new Mat(Idol, 1, true, 1)], oneOf: false, stationUpgrader: false));
        }

        [Fact]
        public void UpgradeOnlyMaterialsCountOnlyAtUpgraderStations()
        {
            Mat[] mats = [new(Bronze, 2, false, 1), new(Idol, 1, true, 1)];
            var c = Counts();
            c.Add(Bronze, 1, 2, 0);
            // No idol: a normal station and no station skip it; an upgrader skips the bronze and wants the idol.
            Assert.True(c.CanCraft(mats, false, stationUpgrader: false));
            Assert.True(c.CanCraft(mats, false, stationUpgrader: null));
            Assert.False(c.CanCraft(mats, false, stationUpgrader: true));
            c.Add(Idol, 1, 1, 0);
            Assert.True(c.CanCraft(mats, false, stationUpgrader: true));
        }

        [Theory]
        [InlineData(false, null, true)]
        [InlineData(false, false, true)]
        [InlineData(false, true, false)]
        [InlineData(true, null, false)]
        [InlineData(true, false, false)]
        [InlineData(true, true, true)]
        public void UsedAtMatchesUpgradeOnlyToTheStation(bool upgradeOnly, bool? stationUpgrader, bool used)
        {
            Assert.Equal(used, Materials.UsedAt(new Mat(Wood, 1, upgradeOnly, 1), stationUpgrader));
        }

        [Fact]
        public void NeededSkipsZeroAmounts()
        {
            Assert.False(Materials.Needed(new Mat(Wood, 0, false, 1), null));
            Assert.True(Materials.Needed(new Mat(Wood, 1, false, 1), null));
            Assert.False(Materials.Needed(new Mat(Idol, 1, true, 1), null));
        }

        [Theory]
        [InlineData(null, 0, null, 0, true)]             // no station needed
        [InlineData(null, 0, "$piece_forge", 1, true)]
        [InlineData("$piece_forge", 2, null, 0, false)]  // not at a station
        [InlineData("$piece_forge", 2, "$piece_workbench", 5, false)]
        [InlineData("$piece_forge", 2, "$piece_forge", 1, false)]
        [InlineData("$piece_forge", 2, "$piece_forge", 2, true)]
        public void StationOkNeedsTheRightStationAndLevel(string needed, int minLevel, string at, int atLevel, bool ok)
        {
            Assert.Equal(ok, Materials.StationOk(needed, minLevel, at, atLevel));
        }
    }
}
