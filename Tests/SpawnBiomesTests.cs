using System.Collections.Generic;
using Xunit;
using Biome = Heightmap.Biome;

namespace AchievementTracker.Tests
{
    // Which biomes the catalog says a creature lives in, from spawn lists and raids.
    public class SpawnBiomesTests
    {
        private const int Meadows = (int)Biome.Meadows, Forest = (int)Biome.BlackForest, Swamp = (int)Biome.Swamp,
            Mistlands = (int)Biome.Mistlands, Plains = (int)Biome.Plains;

        [Theory]
        [InlineData(null, null, false)]
        [InlineData("", "", false)]
        [InlineData(null, "defeated_queen", true)]
        [InlineData(null, "Defeated_Bonemass", true)]
        [InlineData(null, "killed_troll", false)]
        [InlineData("fimbulvinter", null, true)]
        public void IsGatedByABossKillOrAPersistentEvent(string persistentEvent, string globalKey, bool gated)
        {
            Assert.Equal(gated, SpawnBiomes.IsGated(persistentEvent, globalKey));
        }

        [Fact]
        public void SpawnersForOneCreatureCombineTheirBiomes()
        {
            var n = SpawnBiomes.Natural([new Spawner("Greydwarf", Meadows, false), new Spawner("Greydwarf", Forest, false)]);
            Assert.Equal(Meadows | Forest, n["Greydwarf"]);
        }

        [Fact]
        public void GatedSpawnersDontAddBiomesToACreatureThatSpawnsAnyway()
        {
            // Seekers spawn in the Mistlands; after the Queen they also roam other biomes.
            var n = SpawnBiomes.Natural([
                new Spawner("Seeker", Mistlands, false),
                new Spawner("Seeker", Plains, true),
                new Spawner("Seeker", Meadows, true),
            ]);
            Assert.Equal(Mistlands, n["Seeker"]);
        }

        [Fact]
        public void GatedSpawnersCountForACreatureWithNoOtherSpawn()
        {
            var n = SpawnBiomes.Natural([new Spawner("Wolf_Fimbul", Meadows, true), new Spawner("Wolf_Fimbul", Swamp, true)]);
            Assert.Equal(Meadows | Swamp, n["Wolf_Fimbul"]);
        }

        [Fact]
        public void AGatedSpawnInEveryBiomeSaysNothing()
        {
            var n = SpawnBiomes.Natural([new Spawner("Everywhere", -1, true)]);
            Assert.Equal(0, n["Everywhere"]);
        }

        [Fact]
        public void OrderDoesntMatter()
        {
            var a = SpawnBiomes.Natural([new Spawner("Seeker", Plains, true), new Spawner("Seeker", Mistlands, false)]);
            Assert.Equal(Mistlands, a["Seeker"]);
        }

        [Fact]
        public void RaidsCombineBiomesAndCollectEventNames()
        {
            var names = new Dictionary<string, HashSet<string>>();
            var raid = SpawnBiomes.Raids([
                new RaidSpawn("Skeleton", Meadows, "army_bonemass"),
                new RaidSpawn("Skeleton", Forest, "army_bonemass"),
                new RaidSpawn("Skeleton", Swamp, "hildirboss1"),
                new RaidSpawn("Troll", Forest, "army_theelder"),
            ], names);
            Assert.Equal(Meadows | Forest | Swamp, raid["Skeleton"]);
            Assert.True(names["Skeleton"].SetEquals(["army_bonemass", "hildirboss1"]));
            Assert.True(names["Troll"].SetEquals(["army_theelder"]));
        }
    }
}
