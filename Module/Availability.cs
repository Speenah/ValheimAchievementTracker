// "Can I craft/build this now?" answered by the game's own checks, so mods that patch them
// (ValheimPlus craft-from-chest) are included automatically.
// Only runs while the player is at a workstation or holding a build tool, every AvailEvery seconds.
using System;
using System.Collections;
using System.Collections.Generic;
using System.Globalization;
using System.Reflection;
using UnityEngine;

namespace AchievementTracker
{
    public partial class TrackerModule
    {
        private int _ciProbeUnused;
        private const float AvailEvery = 2f;
        private float _nextAvail;
        private AvailabilityInfo _avail;
        private double _availMs;
        private const int VerifyPerCycle = 4;
        private int _verifyCursor, _verified, _mismatches;
        private string _lastMismatch;
        // Item token -> chests holding it (from the last availability check); distances are measured live in state.
        private Dictionary<string, List<Container>> _chestsByTok = new();

        private static readonly MethodInfo HaveRequirementItems = typeof(Player).GetMethod(nameof(Player.HaveRequirementItems),
            BindingFlags.Instance | BindingFlags.NonPublic | BindingFlags.Public, null,
            [typeof(Recipe), typeof(bool), typeof(int), typeof(int)], null);

        // ValheimPlus keeps the chests it crafts from in a static list; read it (if present) for per-material counts.
        private static FieldInfo _vpChestsField;
        private static bool _vpLooked;

        private static IList VpChests()
        {
            if (!_vpLooked)
            {
                _vpLooked = true;
                foreach (var asm in AppDomain.CurrentDomain.GetAssemblies())
                {
                    var t = asm.GetType("ValheimPlus.GameClasses.Inventory_NearbyChests_Cache", false);
                    if (t != null) { _vpChestsField = t.GetField("chests", BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic); break; }
                }
            }
            return _vpChestsField?.GetValue(null) as IList;
        }

        // Call the game's (ValheimPlus-patched) craft check once so ValheimPlus refreshes its chest list if it's due.
        // The patched count runs per material, after the game's station filter, so pick a recipe whose first material
        // passes it: upgrade-only at an upgrader station, normal everywhere else.
        private static void PrimeVpChests(Player player, CraftingStation station)
        {
            VpChests(); // looks the field up
            if (HaveRequirementItems == null || _vpChestsField == null) return;
            var upgrader = station != null && station.m_upgrader;
            foreach (var r in ObjectDB.instance.m_recipes)
            {
                var q = r?.m_resources is { Length: > 0 } ? r.m_resources[0] : null;
                if (q?.m_resItem == null || q.m_upgraderResource != upgrader) continue;
                // Only a nudge for ValheimPlus's cache: if the game's check throws, the spot-check below reports any drift.
                try { HaveRequirementItems.Invoke(player, [r, false, 1, 1]); } catch (TargetInvocationException) { }
                return;
            }
        }

        private void UpdateAvailability(Player player, PlayerProfile prof)
        {
            if (Time.unscaledTime < _nextAvail) return;
            _nextAvail = Time.unscaledTime + AvailEvery;

            var station = player.GetCurrentCraftingStation();
            ItemDrop.ItemData tool = null;
            foreach (var it in player.GetInventory().GetAllItems())
                if (it is { m_equipped: true } && it.m_shared?.m_buildPieces != null) { tool = it; break; }
            var building = tool != null;

            var sw = System.Diagnostics.Stopwatch.StartNew();
            // Recipes and pieces still needed by some achievement.
            var itemToks = new HashSet<string>();
            var pieceToks = new HashSet<string>();
            foreach (var ar in _achs)
            {
                if (ar.A.m_unlocked) continue;
                var di = (int)ar.A.m_difficultyRequirement;
                var ps = di >= 0 && di < prof.m_playerStats.Length ? prof.m_playerStats[di] : prof.m_playerStats[1];
                foreach (var r in ar.Reqs)
                {
                    if (r.Kind != "craft" && r.Kind != "food" && r.Kind != "piece") continue;
                    if (Value(ps, r) >= r.Need) continue;
                    if (r.Kind == "piece") pieceToks.Add(r.Key);
                    else { var t = ItemTokenFor(r); if (t != null) itemToks.Add(t); }
                }
            }

            // Unlock status is cheap (no chest scan), so it refreshes everywhere, not just at a station.
            UpdateKnown(player, itemToks, pieceToks);
            if (station == null && !building) return; // keep the last availability; the page shows its time and place

            // Material counts the game sees: inventory + the chests ValheimPlus crafts from (same sum ValheimPlus adds).
            // ValheimPlus adds chest items under the game's rules, which MaterialCounts mirrors.
            var counts = new MaterialCounts(Game.m_worldLevel);
            var chestCounts = new Dictionary<string, int>();
            var chestsByTok = new Dictionary<string, List<Container>>();
            void Count(ItemDrop.ItemData it) => counts.Add(it.m_shared.m_name, it.m_quality, it.m_stack, it.m_worldLevel);
            foreach (var it in player.GetInventory().GetAllItems())
                if (it?.m_shared?.m_name != null) Count(it);
            // ValheimPlus refreshes its chest list inside the game's check (centred on you or the workbench, every few
            // seconds). Run that check once first, so we count the same chests the spot checks below will see.
            PrimeVpChests(player, station);
            var chests = VpChests();
            if (chests != null)
                foreach (var o in chests)
                {
                    var c = o as Container;
                    if (c == null || !c) continue;
                    var inv = c.GetInventory();
                    if (inv == null) continue;
                    foreach (var it in inv.GetAllItems())
                    {
                        var t = it?.m_shared?.m_name;
                        if (t == null) continue;
                        chestCounts.TryGetValue(t, out var n); chestCounts[t] = n + it.m_stack;
                        Count(it);
                        if (!chestsByTok.TryGetValue(t, out var cl)) chestsByTok[t] = cl = [];
                        if (cl.Count == 0 || cl[cl.Count - 1] != c) cl.Add(c);
                    }
                }
            _chestsByTok = chestsByTok;
            bool MatsOk(Recipe r, CraftingStation st) => counts.CanCraft(MatsOf(r.m_resources), r.m_requireOnlyOneIngredient, Upgrader(st));

            // Crafting: [canCraftHereNow, materialsAvailable] per recipe, keyed by item token.
            var checkedRecipes = new List<KeyValuePair<Recipe, bool>>();
            var items = new Dictionary<string, object[]>();
            foreach (var r in ObjectDB.instance.m_recipes)
            {
                var tok = r?.m_item?.m_itemData?.m_shared?.m_name;
                // Upgrade-only recipes (Upgrade tab, e.g. Nord weapons at the Black Forge) can't craft the item.
                if (tok == null || !r.m_enabled || r.m_noCraftOnlyUpgrade || !itemToks.Contains(tok)) continue;
                // Materials as needed at the recipe's own station.
                var mats = MatsOk(r, r.m_craftingStation);
                var stationOk = Materials.StationOk(r.m_craftingStation != null ? r.m_craftingStation.m_name : null, r.m_minStationLevel,
                    station != null ? station.m_name : null, station != null ? station.GetLevel() : 0);
                var known = player.IsRecipeKnown(tok);
                items[tok] = Rows.AvailItem(known && mats && stationOk, mats, known, UndiscoveredMaterials(player, r, known), KnownStationLevel(player, r));
                checkedRecipes.Add(new KeyValuePair<Recipe, bool>(r, mats));
            }

            // Spot-check a few recipes per cycle against the game's own (mod-patched) check.
            if (HaveRequirementItems != null && checkedRecipes.Count > 0)
                for (var k = 0; k < VerifyPerCycle; k++)
                {
                    var kv = checkedRecipes[_verifyCursor++ % checkedRecipes.Count];
                    bool game;
                    try { game = (bool)HaveRequirementItems.Invoke(player, [kv.Key, false, 1, 1]); }
                    catch { continue; }
                    _verified++;
                    var ours = MatsOk(kv.Key, station); // the game evaluates against the station you're at
                    if (game != ours)
                    {
                        _mismatches++;
                        _lastMismatch = Loc(kv.Key.m_item.m_itemData.m_shared.m_name) + " (game says " + (game ? "yes" : "no") + ")";
                    }
                }

            // Building: [canBuildNow, stationInRange] per piece token.
            var pieces = new Dictionary<string, object[]>();
            foreach (var tok in pieceToks)
            {
                var p = FindPiece(tok);
                if (p == null) continue;
                var inRange = p.m_craftingStation == null || CraftingStation.HaveBuildStationInRange(p.m_craftingStation.m_name, player.transform.position);
                var mats = counts.CanBuild(MatsOf(p.m_resources));
                var known = player.IsRecipeKnown(p.m_name);
                pieces[tok] = Rows.AvailPiece(known && mats && inRange, inRange, mats, known, UndiscoveredMaterials(player, p, known));
            }

            _avail = new AvailabilityInfo(
                Time: DateTime.Now.ToString("HH:mm:ss", CultureInfo.InvariantCulture),
                Station: station != null ? Loc(station.m_name) : null,
                StationTok: station != null ? station.m_name : null,
                Level: station != null ? station.GetLevel() : 0,
                Tool: building ? Loc(tool.m_shared.m_name) : null,
                Items: items,
                Pieces: pieces,
                Chests: chests?.Count ?? -1,
                ChestInv: chestCounts,
                Verify: new VerifyInfo(Checked: _verified, Mismatches: _mismatches, Last: _lastMismatch),
                Ms: (float)sw.Elapsed.TotalMilliseconds);
            _availMs = sw.Elapsed.TotalMilliseconds;
        }

        private KnownRecipes _known;

        // Plain copies of a recipe's or piece's materials, for MaterialCounts and Materials.
        private static List<Mat> MatsOf(Piece.Requirement[] res)
        {
            var list = new List<Mat>();
            if (res != null)
                foreach (var q in res)
                {
                    if (q?.m_resItem == null) continue;
                    var sh = q.m_resItem.m_itemData.m_shared;
                    list.Add(new Mat(sh.m_name, q.m_amount, q.m_upgraderResource, sh.m_maxQuality));
                }
            return list;
        }

        // Whether a station is an upgrader, or null for no station.
        private static bool? Upgrader(CraftingStation st) => st != null ? st.m_upgrader : null;

        private void UpdateKnown(Player player, HashSet<string> itemToks, HashSet<string> pieceToks)
        {
            var items = new Dictionary<string, object[]>();
            foreach (var r in ObjectDB.instance.m_recipes)
            {
                var tok = r?.m_item?.m_itemData?.m_shared?.m_name;
                // The first enabled recipe for an item wins.
                if (tok == null || !r.m_enabled || r.m_noCraftOnlyUpgrade || !itemToks.Contains(tok) || items.ContainsKey(tok)) continue;
                var known = player.IsRecipeKnown(tok);
                items[tok] = Rows.KnownItem(known, UndiscoveredMaterials(player, r, known), KnownStationLevel(player, r));
            }
            var pieces = new Dictionary<string, object[]>();
            foreach (var tok in pieceToks)
            {
                var p = FindPiece(tok);
                if (p == null) continue;
                var known = player.IsRecipeKnown(p.m_name);
                pieces[tok] = Rows.KnownPiece(known, UndiscoveredMaterials(player, p, known));
            }
            _known = new KnownRecipes(Items: items, Pieces: pieces);
        }

        // Materials of a locked recipe or piece that the player hasn't discovered yet (none once it's known).
        private static List<string> UndiscoveredMaterials(Player player, Recipe r, bool known)
        {
            var list = new List<string>();
            if (!known)
                foreach (var m in MatsOf(r.m_resources))
                    if (Materials.Needed(m, Upgrader(r.m_craftingStation)) && !player.IsKnownMaterial(m.Token))
                        list.Add(m.Token);
            return list;
        }

        private static List<string> UndiscoveredMaterials(Player player, Piece p, bool known)
        {
            var list = new List<string>();
            if (!known)
                foreach (var m in MatsOf(p.m_resources))
                    if (m.Amount > 0 && !player.IsKnownMaterial(m.Token))
                        list.Add(m.Token);
            return list;
        }

        // Highest level of the recipe's station the player has discovered; 99 for recipes that need no station.
        private static int KnownStationLevel(Player player, Recipe r) =>
            r.m_craftingStation != null ? KnownStationLevel(player, r.m_craftingStation.m_name) : 99;

        private static readonly FieldInfo KnownStationsField = typeof(Player).GetField(nameof(Player.m_knownStations), BindingFlags.Instance | BindingFlags.NonPublic | BindingFlags.Public);

        // Highest level of this station the player has discovered (0 = never).
        private static int KnownStationLevel(Player player, string station)
        {
            return KnownStationsField?.GetValue(player) is IDictionary<string, int> d && d.TryGetValue(station, out var lvl) ? lvl : 0;
        }

        private Dictionary<string, Piece> _pieceByTok;

        private Piece FindPiece(string tok)
        {
            if (_pieceByTok == null)
            {
                _pieceByTok = new Dictionary<string, Piece>();
                foreach (var tool in _itemByToken.Values)
                {
                    var table = tool.m_itemData.m_shared.m_buildPieces;
                    if (table == null) continue;
                    foreach (var go in table.m_pieces)
                    {
                        var p = go ? go.GetComponent<Piece>() : null;
                        if (p != null && !string.IsNullOrEmpty(p.m_name) && !_pieceByTok.ContainsKey(p.m_name)) _pieceByTok[p.m_name] = p;
                    }
                }
            }
            return _pieceByTok.TryGetValue(tok, out var pc) ? pc : null;
        }
    }
}
