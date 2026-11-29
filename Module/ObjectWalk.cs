// The walk behind the mod scan (ModOrigin.cs): from every plugin's static fields through the mod's own objects
// and collections, bounded so a huge or cyclic object graph can't stall the game.
// It knows no Unity types: the visitor decides what a game object is and what to do with it, so it can be tested.
using System;
using System.Collections;
using System.Collections.Generic;
using System.Reflection;

namespace AchievementTracker
{
    internal interface IWalkVisitor
    {
        // Called for each object before the walk looks inside it. False: don't look inside (handled, or not the mod's).
        bool Enter(object o, string plugin, string source);

        // The mod that registered this object, if it names one (Jotunn's SourceMod), else null.
        string SourceOf(object o);
    }

    internal sealed class ObjectWalk
    {
        private readonly IWalkVisitor _visitor;
        private readonly HashSet<Assembly> _modAsms;
        private readonly int _maxDepth, _maxVisits, _maxPerCollection;
        private readonly HashSet<object> _seen = new(ReferenceComparer.Instance);

        public ObjectWalk(IWalkVisitor visitor, HashSet<Assembly> modAsms, int maxDepth = 5, int maxVisits = 300000, int maxPerCollection = 20000)
        {
            _visitor = visitor;
            _modAsms = modAsms;
            _maxDepth = maxDepth;
            _maxVisits = maxVisits;
            _maxPerCollection = maxPerCollection;
        }

        // Objects looked inside so far.
        public int Visits { get; private set; }

        // True the first time an object is seen, for visitors that handle an object only once.
        public bool FirstVisit(object o) => _seen.Add(o);

        public bool IsModType(Type t) => _modAsms.Contains(t.Assembly);

        // Skip field types that can't lead to game objects, so the walk stays small.
        public static bool Worth(Type t) =>
            !(t.IsPrimitive || t.IsEnum || t == typeof(string) || t == typeof(decimal) || t == typeof(DateTime) ||
              typeof(Delegate).IsAssignableFrom(t) || t.IsPointer || t == typeof(Type) || typeof(MemberInfo).IsAssignableFrom(t));

        // plugin: the plugin whose static field this came from. source: the nearest SourceMod above it, or null.
        public void Walk(object v, string plugin, string source, int depth = 0)
        {
            if (v == null || depth > _maxDepth || Visits > _maxVisits) return;
            var t = v.GetType();
            if (!t.IsClass || !Worth(t)) return;
            if (!_visitor.Enter(v, plugin, source)) return;
            if (!_seen.Add(v)) return;
            Visits++;
            if (v is IDictionary dict)
            {
                var n = 0;
                foreach (DictionaryEntry e in dict) { if (++n > _maxPerCollection) break; Walk(e.Value, plugin, source, depth + 1); }
                return;
            }
            if (v is IEnumerable en)
            {
                var n = 0;
                foreach (var e in en) { if (++n > _maxPerCollection) break; Walk(e, plugin, source, depth + 1); }
                return;
            }
            // Plain objects: only types from mod assemblies (e.g. PE's PieceDB, Jotunn's CustomPiece).
            if (!IsModType(t)) return;
            var src = _visitor.SourceOf(v) ?? source;
            for (var tt = t; tt != null && tt != typeof(object) && IsModType(tt); tt = tt.BaseType)
            {
                FieldInfo[] fields;
                try { fields = tt.GetFields(BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly); }
                catch { continue; }
                foreach (var f in fields)
                {
                    if (!Worth(f.FieldType)) continue;
                    object fv;
                    try { fv = f.GetValue(v); } catch { continue; }
                    Walk(fv, plugin, src, depth + 1);
                }
            }
        }
    }

    internal static class ModNames
    {
        // The mod that added an object, or null when it's vanilla. An object counts as mod-added when it was made
        // at runtime (negative instance ID) or a mod's asset bundle holds it. The name comes from (strongest first)
        // a SourceMod above it, the bundle's owner, or the plugin whose static data references it.
        public static string Pick(bool runtime, string sourceMod, string bundleOwner, string plugin)
        {
            if (!runtime && bundleOwner == null) return null;
            return sourceMod ?? bundleOwner ?? plugin ?? "Unknown mod";
        }
    }
}
