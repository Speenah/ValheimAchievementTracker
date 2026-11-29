using Xunit;

namespace AchievementTracker.Tests
{
    // How the catalog names things the game has no translation for.
    public class DisplayNamesTests
    {
        [Theory]
        [InlineData("<color=orange>Brenna</color>", "Brenna")]
        [InlineData("<b>Bold</b> and <i>italic</i>", "Bold and italic")]
        [InlineData("<SIZE=20>Big</SIZE>", "Big")]
        [InlineData("Less < more > equal", "Less < more > equal")]
        [InlineData("<unknown>tag</unknown>", "<unknown>tag</unknown>")]
        public void StripRichTextRemovesUnityTagsOnly(string s, string expected)
        {
            Assert.Equal(expected, DisplayNames.StripRichText(s));
        }

        [Theory]
        [InlineData("$enemy_boar", "Boar", false)]
        [InlineData("$enemy_boar", "$enemy_boar", true)]
        [InlineData("$enemy_boar", "[$enemy_boar]", true)]
        [InlineData("$enemy_boar", "", true)]
        [InlineData("$enemy_boar", null, true)]
        public void IsUntranslatedSpotsTheGamesMissingTranslationForms(string token, string localized, bool untranslated)
        {
            Assert.Equal(untranslated, DisplayNames.IsUntranslated(token, localized));
        }

        [Fact]
        public void ATranslationWinsOverPrefabNames()
        {
            Assert.Equal("Boar", DisplayNames.ForToken("$enemy_boar", "Boar", "Boar", "Boar"));
        }

        [Fact]
        public void AnUntranslatedCreatureUsesItsPrefabName()
        {
            Assert.Equal("Spirit Boar (Spirit Caller summon)",
                DisplayNames.ForToken("$spiritcaller_boar", "[$spiritcaller_boar]", "Boar_spiritcaller", null));
        }

        [Fact]
        public void AnUntranslatedItemUsesItsPrefabNameSplitAtCamelCase()
        {
            Assert.Equal("Tankard Dvergr", DisplayNames.ForToken("$item_tankard_dvergr", "$item_tankard_dvergr", null, "TankardDvergr"));
        }

        [Fact]
        public void ACreatureNameWinsOverAnItemName()
        {
            Assert.Equal("Troll", DisplayNames.ForToken("$x", "$x", "Troll", "TrollHide"));
        }

        [Fact]
        public void WithNoPrefabTheGamesAnswerIsKept()
        {
            // TrackerModule.Name() then falls back to the token when this is empty.
            Assert.Equal("[$x]", DisplayNames.ForToken("$x", "[$x]", null, null));
            Assert.Equal("", DisplayNames.ForToken("$x", "", null, null));
        }

        [Theory]
        [InlineData("Boar_spiritcaller", "Spirit Boar (Spirit Caller summon)")]
        [InlineData("wolf_SpiritCaller", "Spirit Wolf (Spirit Caller summon)")]
        [InlineData("Skeleton_Poison", "Skeleton Poison")]
        [InlineData("_spiritcaller", " spiritcaller")] // no animal: plain replacement instead of an index error
        [InlineData("", "")]
        public void PrettyPrefabNamesSpiritCallerSummons(string prefab, string expected)
        {
            Assert.Equal(expected, DisplayNames.PrettyPrefab(prefab));
        }
    }
}
