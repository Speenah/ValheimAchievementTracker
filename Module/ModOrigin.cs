// Which mod added a piece/item/creature/pickable that an achievement requires.
//
// Dynamic achievements (The Carpenter, The Artisan, ...) are filled by the game from everything it knows,
// so mod content becomes real requirements. A game object counts as mod-added when:
//   - its component (Piece, ItemDrop, ...) or its GameObject was created at runtime. Unity gives runtime-made
//     objects negative instance IDs, while assets loaded from disk get positive ones. This catches mods that
//     add a Piece to a vanilla prefab (Plant Everything) and mods that clone prefabs (Jotunn).
//   - or its prefab is in an asset bundle that a mod holds.
// The mod's name comes from (strongest first): a Jotunn-style SourceMod on the object that holds it, the
// asset bundle's owner, or the plugin whose static data references it.
using System;
using System.Collections.Generic;
using System.Reflection;
using BepInEx.Bootstrap;
using UnityEngine;

namespace AchievementTracker
{
    public partial class TrackerModule
    {
        // What the walk (ObjectWalk.cs) found: game objects and asset bundles that mods hold.
        private sealed class ModScan : IWalkVisitor
        {
            public readonly Dictionary<int, string> Strong = new(); // GameObject id -> SourceMod name
            public readonly Dictionary<int, string> Weak = new();   // GameObject id -> plugin holding it
            public readonly List<KeyValuePair<AssetBundle, string>> Bundles = [];
            public readonly HashSet<Assembly> PluginAsms = [];
            public readonly ObjectWalk Walk;

            public ModScan() { Walk = new ObjectWalk(this, PluginAsms); }

            public bool Enter(object v, string plugin, string source)
            {
                if (v is not UnityEngine.Object uo) return true;
                if (!uo) return false; // destroyed
                if (v is GameObject go) { Claim(go, plugin, source); return false; }
                if (v is AssetBundle ab)
                {
                    if (Walk.FirstVisit(v)) Bundles.Add(new KeyValuePair<AssetBundle, string>(ab, source ?? plugin));
                    return false;
                }
                if (v is Component c) Claim(c.gameObject, plugin, source);
                // Only look inside the mod's own Unity objects (its plugin, its ScriptableObjects).
                return Walk.IsModType(v.GetType());
            }

            // The first claim on an object wins.
            private void Claim(GameObject go, string plugin, string source)
            {
                var id = go.GetInstanceID();
                if (source != null) { if (!Strong.ContainsKey(id)) Strong[id] = source; }
                else if (!Weak.ContainsKey(id)) Weak[id] = plugin;
            }

            // Jotunn's CustomPiece/CustomItem/CustomPrefab etc. carry the registering mod as SourceMod (a BepInPlugin).
            public string SourceOf(object o)
            {
                try
                {
                    var p = o.GetType().GetProperty("SourceMod", BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic);
                    return (p?.GetValue(o, null) as BepInEx.BepInPlugin)?.Name;
                }
                catch { return null; }
            }
        }

        private List<KeyValuePair<FieldInfo, string>> _staticFields;

        private ModScan ScanMods()
        {
            var scan = new ModScan();
            var plugins = new List<KeyValuePair<Assembly, string>>();
            var self = typeof(TrackerModule).Assembly;
            foreach (var info in Chainloader.PluginInfos.Values)
            {
                var asm = info?.Instance ? info.Instance.GetType().Assembly : null;
                if (asm == null || !scan.PluginAsms.Add(asm)) continue;
                if (info.Metadata.GUID == "speenah.achievementtracker" || asm == self) continue;
                plugins.Add(new KeyValuePair<Assembly, string>(asm, info.Metadata.Name));
            }
            if (_staticFields == null)
            {
                // Reflection over every plugin type is the slow part; the set of fields doesn't change.
                _staticFields = [];
                foreach (var p in plugins)
                {
                    Type[] types;
                    try { types = p.Key.GetTypes(); }
                    catch (ReflectionTypeLoadException e) { types = e.Types; }
                    catch { continue; }
                    foreach (var t in types)
                    {
                        if (t == null || t.IsGenericTypeDefinition) continue;
                        FieldInfo[] fields;
                        try { fields = t.GetFields(BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly); }
                        catch { continue; }
                        foreach (var f in fields)
                            if (!f.IsLiteral && ObjectWalk.Worth(f.FieldType)) _staticFields.Add(new KeyValuePair<FieldInfo, string>(f, p.Value));
                    }
                }
            }
            foreach (var kv in _staticFields)
            {
                object v;
                try { v = kv.Key.GetValue(null); } catch { continue; }
                scan.Walk.Walk(v, kv.Value, null);
            }
            return scan;
        }

        // Name of the mod that added this object, or null when it's vanilla.
        private static string ModOf(ModScan s, GameObject go, Component c)
        {
            if (!go) return null;
            var id = go.GetInstanceID();
            var runtime = id < 0 || (c != null && c.GetInstanceID() < 0);
            string bundleOwner = null;
            foreach (var b in s.Bundles)
            {
                bool has;
                try { has = b.Key && b.Key.Contains(go.name); } catch { has = false; }
                if (has) { bundleOwner = b.Value; break; }
            }
            s.Strong.TryGetValue(id, out var sourceMod);
            s.Weak.TryGetValue(id, out var plugin);
            return ModNames.Pick(runtime, sourceMod, bundleOwner, plugin);
        }

        // Requirement key -> mod name, for requirements whose piece/item/creature/pickable a mod added.
        private Dictionary<string, string> ModdedRequirements()
        {
            var result = new Dictionary<string, string>();
            var sw = System.Diagnostics.Stopwatch.StartNew();
            var cold = _staticFields == null;
            ModScan scan;
            try { scan = ScanMods(); }
            catch (Exception e) { _log.LogWarning("Mod scan: " + e.Message); return result; }

            // Every build piece by token (a token can have several prefabs; any mod one counts).
            var piecesByTok = new Dictionary<string, List<Piece>>();
            foreach (var tool in _itemByToken.Values)
            {
                var table = tool.m_itemData.m_shared.m_buildPieces;
                if (table == null) continue;
                foreach (var go in table.m_pieces)
                {
                    var p = go ? go.GetComponent<Piece>() : null;
                    if (p == null || string.IsNullOrEmpty(p.m_name)) continue;
                    if (!piecesByTok.TryGetValue(p.m_name, out var l)) piecesByTok[p.m_name] = l = [];
                    l.Add(p);
                }
            }

            foreach (var ar in _achs)
                foreach (var r in ar.Reqs)
                {
                    if (string.IsNullOrEmpty(r.Key) || result.ContainsKey(r.Key)) continue;
                    string mod = null;
                    try
                    {
                        switch (r.Kind)
                        {
                            case "piece":
                                if (piecesByTok.TryGetValue(r.Key, out var ps))
                                    foreach (var p in ps) if ((mod = ModOf(scan, p.gameObject, p)) != null) break;
                                break;
                            case "craft": case "food": case "pickup":
                                if (_itemByToken.TryGetValue(ItemTokenFor(r) ?? r.Key, out var id)) mod = ModOf(scan, id.gameObject, id);
                                break;
                            case "kill":
                                if (_creaturePrefab.TryGetValue(r.Key, out var cp))
                                {
                                    var pf = ZNetScene.instance.GetPrefab(cp);
                                    if (pf) mod = ModOf(scan, pf, pf.GetComponent<Character>());
                                }
                                break;
                            case "pickable":
                                var pk = ZNetScene.instance.GetPrefab(r.Key);
                                if (pk) mod = ModOf(scan, pk, pk.GetComponent<Pickable>());
                                break;
                        }
                    }
                    catch { mod = null; }
                    if (mod != null) result[r.Key] = mod;
                }

            var byMod = new Dictionary<string, int>();
            foreach (var m in result.Values) byMod[m] = (byMod.TryGetValue(m, out var c) ? c : 0) + 1;
            var summary = new List<string>();
            foreach (var kv in byMod) summary.Add(kv.Key + " " + kv.Value);
            _log.LogInfo($"Mod-added requirements: {result.Count} ({string.Join(", ", summary)}); scanned {scan.Walk.Visits} objects, " +
                $"{scan.Bundles.Count} bundles in {sw.ElapsedMilliseconds} ms" + (cold ? " (first scan)" : ""));
            return result;
        }
    }
}
