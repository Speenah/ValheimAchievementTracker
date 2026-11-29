using System;
using System.Collections.Generic;
using System.Reflection;
using Xunit;

namespace AchievementTracker.Tests
{
    // The mod scan's walk over plain C# object graphs. The test assembly plays the mod's assembly,
    // Target plays a game object, and Registered plays a Jotunn object that names its mod.
    public class ObjectWalkTests
    {
        private sealed class Target { }

        // ObjectWalk reads these fields by reflection, which ReSharper can't see.
        // ReSharper disable NotAccessedField.Local
        private sealed class Holder
        {
            public object A;
            public object B;
        }

        private sealed class Registered
        {
            public string Mod;
            public object Content;
        }

        private class Base
        {
            public object InBase;
        }

        private sealed class Derived : Base
        {
            public object InDerived;
        }
        // ReSharper restore NotAccessedField.Local

        private sealed class Visitor : IWalkVisitor
        {
            public readonly List<(Target target, string plugin, string source)> Found = [];

            public bool Enter(object o, string plugin, string source)
            {
                if (o is not Target t) return true;
                Found.Add((t, plugin, source));
                return false;
            }

            public string SourceOf(object o) => (o as Registered)?.Mod;
        }

        private static readonly HashSet<Assembly> ModAsms = [typeof(ObjectWalkTests).Assembly];

        private static Visitor Walk(object root, int maxDepth = 5, int maxVisits = 1000, int maxPerCollection = 1000)
        {
            var v = new Visitor();
            new ObjectWalk(v, ModAsms, maxDepth, maxVisits, maxPerCollection).Walk(root, "Plugin", null);
            return v;
        }

        [Fact]
        public void FindsTargetsInFieldsListsAndDictionaries()
        {
            Target a = new(), b = new(), c = new();
            var root = new Holder
            {
                A = new List<object> { a, new Holder { B = b } },
                B = new Dictionary<string, object> { ["key"] = c },
            };
            var found = Walk(root).Found;
            Assert.Equal([a, b, c], found.ConvertAll(f => f.target));
            Assert.All(found, f => Assert.Equal("Plugin", f.plugin));
        }

        [Fact]
        public void ACycleEndsAndEachObjectIsLookedInsideOnce()
        {
            var t = new Target();
            var x = new Holder { B = t };
            var y = new Holder { A = x, B = t };
            x.A = y;
            var v = new Visitor();
            var walk = new ObjectWalk(v, ModAsms);
            walk.Walk(x, "Plugin", null);
            Assert.Equal(2, walk.Visits);
            // The visitor still hears about a game object each time it's referenced: the first claim wins there.
            Assert.Equal(2, v.Found.Count);
        }

        [Fact]
        public void StopsBelowMaxDepth()
        {
            var t = new Target();
            object chain = t;
            for (var i = 0; i < 4; i++) chain = new Holder { A = chain };
            Assert.Single(Walk(chain, maxDepth: 4).Found);
            Assert.Empty(Walk(chain, maxDepth: 3).Found);
        }

        [Fact]
        public void StopsAfterMaxPerCollection()
        {
            var list = new List<object>();
            for (var i = 0; i < 10; i++) list.Add(new Target());
            Assert.Equal(3, Walk(list, maxPerCollection: 3).Found.Count);
        }

        [Fact]
        public void StopsAfterMaxVisits()
        {
            var list = new List<object>();
            for (var i = 0; i < 10; i++) list.Add(new Holder { A = new Target() });
            // The list and the first holder use up the 2 visits. The second holder still gets looked inside
            // (the check comes before the visit counts), and the walk stops before its target.
            Assert.Single(Walk(list, maxVisits: 2).Found);
            Assert.Equal(10, Walk(list, maxVisits: 100).Found.Count);
        }

        [Fact]
        public void DoesntLookInsidePlainObjectsFromOtherAssemblies()
        {
            // Tuple is a framework class: its fields could be anything, so the walk leaves it alone.
            Assert.Empty(Walk(new Holder { A = Tuple.Create<object>(new Target()) }).Found);
        }

        [Fact]
        public void WalksFieldsDeclaredInModBaseClasses()
        {
            var found = Walk(new Derived { InBase = new Target(), InDerived = new Target() }).Found;
            Assert.Equal(2, found.Count);
        }

        [Fact]
        public void ASourceModAppliesToEverythingBelowIt()
        {
            Target mine = new(), nested = new(), other = new();
            var root = new Holder
            {
                A = new Registered { Mod = "Jotunn Mod", Content = new Holder { A = mine, B = new List<object> { nested } } },
                B = other,
            };
            var found = Walk(root).Found;
            Assert.Equal("Jotunn Mod", found.Find(f => f.target == mine).source);
            Assert.Equal("Jotunn Mod", found.Find(f => f.target == nested).source);
            Assert.Null(found.Find(f => f.target == other).source);
        }

        [Fact]
        public void FirstVisitIsTrueOnce()
        {
            var walk = new ObjectWalk(new Visitor(), ModAsms);
            var o = new object();
            Assert.True(walk.FirstVisit(o));
            Assert.False(walk.FirstVisit(o));
        }

        [Theory]
        [InlineData(typeof(string), false)]
        [InlineData(typeof(int), false)]
        [InlineData(typeof(DayOfWeek), false)]
        [InlineData(typeof(Action), false)]
        [InlineData(typeof(Type), false)]
        [InlineData(typeof(MethodInfo), false)]
        [InlineData(typeof(object), true)]
        [InlineData(typeof(List<object>), true)]
        public void WorthSkipsTypesThatCantHoldGameObjects(Type t, bool worth)
        {
            Assert.Equal(worth, ObjectWalk.Worth(t));
        }

        [Theory]
        [InlineData(false, null, null, null, null)]               // a vanilla asset
        [InlineData(false, "Jotunn Mod", null, "Plugin", null)]   // claims don't make a vanilla asset modded
        [InlineData(true, "Jotunn Mod", "Bundle Mod", "Plugin", "Jotunn Mod")]
        [InlineData(true, null, "Bundle Mod", "Plugin", "Bundle Mod")]
        [InlineData(false, null, "Bundle Mod", "Plugin", "Bundle Mod")]
        [InlineData(true, null, null, "Plugin", "Plugin")]
        [InlineData(true, null, null, null, "Unknown mod")]
        public void PickNamesTheStrongestEvidence(bool runtime, string sourceMod, string bundleOwner, string plugin, string expected)
        {
            Assert.Equal(expected, ModNames.Pick(runtime, sourceMod, bundleOwner, plugin));
        }
    }
}
