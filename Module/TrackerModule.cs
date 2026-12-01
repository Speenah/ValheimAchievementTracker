// Hot-reloadable logic. The host calls Tick() on the main thread and Handle() from the HTTP thread.
// Handle() must only return prebuilt strings: never touch Unity objects from it.
// Rule of thumb: export raw game data here, do presentation/derivation in the page (web/src).
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using BepInEx.Logging;
using UnityEngine;

namespace AchievementTracker
{
    public partial class TrackerModule
    {
        private readonly ManualLogSource _log;

        private volatile string _catalogJson = "{\"v\":0}";
        private volatile string _stateJson = "{\"ok\":false,\"reason\":\"Starting up\"}";
        private volatile bool _rebuild;

        // Seeded per module load so an open page notices a hot-reloaded catalog.
        private int _catalogVersion = (Environment.TickCount & 0x3FFFFFF) * 16;
        private Player _catalogPlayer;
        private int _catalogShape = -1;

        // Timing, reported in /api/state so the cost is visible.
        private readonly System.Diagnostics.Stopwatch _sw = new();
        private double _lastTickMs, _maxTickMs, _catalogMs;
        private int _ticks;

        // Skip all work when no page has asked for data recently (nobody is watching).
        private long _lastRequestTicks = DateTime.UtcNow.Ticks;
        private static readonly long IdleAfter = TimeSpan.FromSeconds(5).Ticks;

        private sealed class Req
        {
            public string Kind;      // stat, world, worldkey, command, kill, pickup, craft, pickable, food, piece, other
            public string Key;       // raw stat key as stored in the profile
            public float Need;
            public RequirementOperator Op;
            public int Mod;          // kill modifier index
            public Achievement Other;
            public PlayerStatType Stat;
        }

        private sealed class AchRef
        {
            public Achievement A;
            public readonly List<Req> Reqs = [];
        }

        private readonly List<AchRef> _achs = [];

        // The host constructs this with (logger, plugin folder), and Debug builds also by reflection when hot-reloading.
        // Keep the signature even though nothing reads the folder yet: a running host would fail to load a module whose constructor changed.
        // ReSharper disable once UnusedParameter.Local
        public TrackerModule(ManualLogSource log, string pluginDir)
        {
            _log = log;
        }

        public void Dispose() { }

        public string Handle(string path, string query)
        {
            switch (path)
            {
                case "/api/catalog": return _catalogJson;
                case "/api/state": System.Threading.Interlocked.Exchange(ref _lastRequestTicks, DateTime.UtcNow.Ticks); return _stateJson;
                case "/api/rebuild": _rebuild = true; return "{\"ok\":true}";
                default: return null;
            }
        }

        public void Tick()
        {
            var player = Player.m_localPlayer;
            if (player == null || Game.instance == null || Achievements.m_instance == null || ObjectDB.instance == null || ZNetScene.instance == null)
            {
                _stateJson = Json.Write(new NotReady(Ok: false, Reason: "Not in a world yet", CatalogV: _catalogVersion));
                return;
            }
            if (DateTime.UtcNow.Ticks - System.Threading.Interlocked.Read(ref _lastRequestTicks) > IdleAfter)
            {
                // Keep the page's first poll after idling from showing stale data as fresh.
                _stateJson = Json.Write(new NotReady(Ok: false, Reason: "Waking up…", CatalogV: _catalogVersion));
                return;
            }
            _sw.Restart();
            var shape = Shape();
            if (_rebuild || player != _catalogPlayer || shape != _catalogShape)
            {
                _rebuild = false;
                BuildCatalog();
                _catalogPlayer = player;
                _catalogShape = shape;
                _catalogMs = _sw.Elapsed.TotalMilliseconds;
                _sw.Restart();
            }
            UpdateAvailability(player, Game.instance.GetPlayerProfile());
            BuildState(player);
            _lastTickMs = _sw.Elapsed.TotalMilliseconds;
            if (++_ticks > 3) _maxTickMs = Math.Max(_maxTickMs, _lastTickMs);
        }

        // Changes when dynamic achievements get (re)populated, so the catalog follows.
        private static int Shape()
        {
            var n = 0;
            foreach (var list in Achievements.m_instance.m_achievementLists)
                foreach (var a in list.m_achievements)
                    n = n * 31 + a.m_itemCraftTriggers.Count + a.m_piecePlacedTriggers.Count * 7 + a.m_enemyStatsTriggers.Count * 13 + a.m_itemPickupTriggers.Count * 17 + a.m_foodEatenTriggers.Count * 19 + 1;
            return n;
        }

        // ---------------------------------------------------------------- catalog

        private readonly Dictionary<string, string> _names = new();
        private readonly Dictionary<string, ItemDrop> _itemByToken = new();
        // Creature name token -> prefab name, for creatures the game has no translation for.
        private readonly Dictionary<string, string> _creaturePrefab = new();

        private void BuildCatalog()
        {
            _achs.Clear();
            _names.Clear();
            _itemByToken.Clear();
            _pieceByTok = null;
            _stationPrefabs = null;
            _creaturePrefab.Clear();
            foreach (var pf in ZNetScene.instance.m_prefabs)
            {
                var ch = pf ? pf.GetComponent<Character>() : null;
                if (ch != null && !string.IsNullOrEmpty(ch.m_name) && !_creaturePrefab.ContainsKey(ch.m_name)) _creaturePrefab[ch.m_name] = pf.name;
            }
            foreach (var go in ObjectDB.instance.m_items)
            {
                var id = go ? go.GetComponent<ItemDrop>() : null;
                var tok = id?.m_itemData?.m_shared?.m_name;
                if (!string.IsNullOrEmpty(tok) && !_itemByToken.ContainsKey(tok)) _itemByToken[tok] = id;
            }

            // Achievements and their requirements
            var achievements = new List<AchievementInfo>();
            var listIdx = 0;
            foreach (var list in Achievements.m_instance.m_achievementLists)
            {
                foreach (var a in list.m_achievements)
                {
                    if (a == null) continue;
                    var ar = new AchRef { A = a };
                    foreach (var r in a.m_statTrigger) ar.Reqs.Add(new Req { Kind = "stat", Key = r.m_stat.ToString(), Stat = r.m_stat, Need = r.m_amountAboveEquals, Op = RequirementOperator.AboveEquals });
                    AddDict(ar, "world", a.m_knownWorldTriggers);
                    AddDict(ar, "worldkey", a.m_knownWorldKeysTriggers);
                    AddDict(ar, "command", a.m_knownCommandsTriggers);
                    foreach (var r in a.m_enemyStatsTriggers) ar.Reqs.Add(new Req { Kind = "kill", Key = r.m_stat, Need = r.m_amount, Op = r.m_operator, Mod = (int)r.m_modifier });
                    AddDict(ar, "pickup", a.m_itemPickupTriggers);
                    AddDict(ar, "craft", a.m_itemCraftTriggers);
                    AddDict(ar, "pickable", a.m_pickableTriggers);
                    AddDict(ar, "food", a.m_foodEatenTriggers);
                    AddDict(ar, "piece", a.m_piecePlacedTriggers);
                    foreach (var o in a.m_otherAchievementTriggers) if (o != null) ar.Reqs.Add(new Req { Kind = "other", Key = o.m_id, Other = o, Need = 1 });
                    _achs.Add(ar);

                    var reqs = new List<object[]>();
                    foreach (var r in ar.Reqs)
                    {
                        reqs.Add(Rows.Requirement(r.Kind, r.Key, r.Need, (int)r.Op, r.Mod, ItemTokenFor(r)));
                        Name(r.Kind == "other" ? null : r.Key);
                        if (r.Kind == "other") _names["ach:" + r.Key] = Loc(r.Other.m_name);
                    }
                    achievements.Add(new AchievementInfo(
                        Id: a.m_id,
                        Name: Loc(a.m_name),
                        Desc: Loc(a.m_description),
                        Secret: a.m_isSecret,
                        Dynamic: a.m_isDynamicallyPopulated,
                        Lenient: a.m_lenientBuildAchievement,
                        Diff: a.m_difficultyRequirement.ToString(),
                        List: listIdx,
                        Reqs: reqs));
                }
                listIdx++;
            }

            // Crafting recipes (whole ObjectDB so the page can expand material trees)
            var recipes = new Dictionary<string, List<Recipe>>();
            foreach (var r in ObjectDB.instance.m_recipes)
            {
                var tok = r?.m_item?.m_itemData?.m_shared?.m_name;
                if (string.IsNullOrEmpty(tok)) continue;
                if (!recipes.TryGetValue(tok, out var l)) recipes[tok] = l = [];
                l.Add(r);
            }
            var recipeInfo = new Dictionary<string, List<RecipeInfo>>();
            foreach (var kv in recipes)
            {
                Name(kv.Key);
                recipeInfo[kv.Key] = kv.Value.ConvertAll(r => new RecipeInfo(
                    Station: StationTok(r.m_craftingStation),
                    Level: r.m_minStationLevel,
                    Upgrader: r.m_craftingStation != null && r.m_craftingStation.m_upgrader,
                    Amount: r.m_amount,
                    Enabled: r.m_enabled,
                    UpgradeOnly: r.m_noCraftOnlyUpgrade, // listed only on the Upgrade tab, never craftable
                    OneOf: r.m_requireOnlyOneIngredient,
                    Mats: Mats(r.m_resources)));
            }

            // Raw item fields for every crafted item, so the page can categorize them (My Little UI-style tabs).
            var itemInfo = new Dictionary<string, ItemStats>();
            foreach (var tok in recipes.Keys)
            {
                if (!_itemByToken.TryGetValue(tok, out var idrop)) continue;
                var data = idrop.m_itemData;
                var sh = data.m_shared;
                var ap = sh.m_appendToolTip != null ? sh.m_appendToolTip.m_itemData?.m_shared : null;
                var firstRecipe = recipes[tok].Find(x => x.m_enabled) ?? recipes[tok][0];
                itemInfo[tok] = new ItemStats(
                    ItemType: (int)sh.m_itemType,
                    AttachOverride: (int)sh.m_attachOverride,
                    SkillType: (int)sh.m_skillType,
                    AmmoType: sh.m_ammoType ?? "",
                    AttackAnimation: sh.m_attack?.m_attackAnimation ?? "",
                    TotalDamage: sh.m_damages.GetTotalDamage(),
                    Food: [sh.m_food, sh.m_foodStamina, sh.m_foodEitr],
                    HasConsumeEffect: sh.m_consumeStatusEffect != null,
                    // Sort stats used by the crafting list (My Little UI order within a tab), at quality 1.
                    Armor: Safe(data.GetArmor, 0f),
                    Durability: Safe(data.GetMaxDurability, 0f),
                    BlockPower: Safe(data.GetBaseBlockPower, 0f),
                    TimedBlockBonus: sh.m_timedBlockBonus,
                    MaxAdrenaline: sh.m_maxAdrenaline,
                    ListSortWeight: firstRecipe.m_listSortWeight,
                    AppendedFood: ap != null ? [ap.m_food, ap.m_foodStamina, ap.m_foodEitr] : null);
            }

            // Station conversions (cooking counts as crafting; fermenter/smelter output does not)
            var cook = new List<string[]>();
            var ferment = new List<string[]>();
            var smelt = new List<string[]>();
            var drops = new Dictionary<string, HashSet<string>>();
            var pickables = new Dictionary<string, HashSet<string>>();
            foreach (var pf in ZNetScene.instance.m_prefabs)
            {
                if (!pf) continue;
                var stationTok = PieceTok(pf);
                var cs = pf.GetComponent<CookingStation>();
                if (cs != null)
                    foreach (var c in cs.m_conversion)
                        if (c?.m_from && c.m_to)
                            cook.Add(Rows.Cook(Tok(c.m_to), stationTok ?? cs.m_name, Tok(c.m_from), F(c.m_cookTime), cs.m_useFuel, pf.name));
                var fe = pf.GetComponent<Fermenter>();
                if (fe != null)
                    foreach (var c in fe.m_conversion)
                        if (c?.m_from && c.m_to)
                            ferment.Add(Rows.Ferment(Tok(c.m_to), stationTok ?? fe.m_name, Tok(c.m_from), c.m_producedItems.ToString(), pf.name));
                var sm = pf.GetComponent<Smelter>();
                if (sm != null)
                    foreach (var c in sm.m_conversion)
                        if (c?.m_from && c.m_to)
                            smelt.Add(Rows.Smelt(Tok(c.m_to), stationTok ?? sm.m_name, Tok(c.m_from), pf.name));
                var cd = pf.GetComponent<CharacterDrop>();
                var ch = pf.GetComponent<Character>();
                if (cd != null && ch != null)
                    foreach (var d in cd.m_drops)
                    {
                        var di = d?.m_prefab ? d.m_prefab.GetComponent<ItemDrop>() : null;
                        if (di == null) continue;
                        var t = Tok(di);
                        if (!drops.TryGetValue(t, out var s)) drops[t] = s = [];
                        s.Add(ch.m_name);
                        Name(ch.m_name);
                    }
                var pk = pf.GetComponent<Pickable>();
                if (pk != null && pk.m_itemPrefab)
                {
                    var key = pk.m_itemPrefab.name;
                    if (!pickables.TryGetValue(key, out var s)) pickables[key] = s = [];
                    s.Add(pf.name);
                }
            }
            // cook: [out, station, in, seconds, usesFuel, stationPrefab]; ferment: [out, station, in, produced, stationPrefab];
            // smelt: [out, station, in, stationPrefab]
            foreach (var row in cook) NameRow(row);
            foreach (var row in ferment) NameRow(row);
            foreach (var row in smelt) NameRow(row);
            foreach (var s in pickables.Values) foreach (var prefab in s) Name(prefab);

            // Creature biomes: natural world spawns and raid events, keyed by creature prefab (rules in SpawnBiomes.cs).
            // Flags are Heightmap.Biome values; the page maps them to names and fills gaps (bosses, dungeons).
            var spawners = new List<Spawner>();
            var raidSpawns = new List<RaidSpawn>();
            try
            {
                var ss = ZoneSystem.instance?.m_zoneCtrlPrefab ? ZoneSystem.instance.m_zoneCtrlPrefab.GetComponent<SpawnSystem>() : null;
                if (ss != null)
                    foreach (var list in ss.m_spawnLists)
                        if (list != null)
                            foreach (var sd in list.m_spawners)
                                if (sd?.m_prefab && sd.m_enabled && !sd.m_devDisabled)
                                    spawners.Add(new Spawner(sd.m_prefab.name, (int)sd.m_biome,
                                        SpawnBiomes.IsGated(sd.m_requiredPersistentEvent, sd.m_requiredGlobalKey)));
                if (RandEventSystem.instance != null)
                    foreach (var ev in RandEventSystem.instance.m_events)
                        if (ev is { m_enabled: true })
                            foreach (var sd in ev.m_spawn)
                                if (sd?.m_prefab) raidSpawns.Add(new RaidSpawn(sd.m_prefab.name, (int)ev.m_biome, ev.m_name));
            }
            catch (Exception e) { _log.LogWarning("Creature biome scan: " + e.Message); }
            var natural = SpawnBiomes.Natural(spawners);
            var raidNames = new Dictionary<string, HashSet<string>>();
            var raid = SpawnBiomes.Raids(raidSpawns, raidNames);

            var creatures = new Dictionary<string, object[]>();
            foreach (var pf in ZNetScene.instance.m_prefabs)
            {
                var ch = pf ? pf.GetComponent<Character>() : null;
                if (ch == null || string.IsNullOrEmpty(ch.m_name) || ch is Player || creatures.ContainsKey(pf.name)) continue;
                natural.TryGetValue(pf.name, out var nat);
                raid.TryGetValue(pf.name, out var rd);
                creatures[pf.name] = Rows.Creature(ch.m_name, pf.name, nat, rd, ch.IsBoss(), raidNames.TryGetValue(pf.name, out var names) ? names : []);
            }

            // Biomes of non-creature progress, for the page's By-biome view (Heightmap.Biome flags):
            // fish by name token (natural spawns) and tree-chop stats by stat name (zone vegetation).
            var fishBiomes = new Dictionary<string, int>();
            var treeBiomes = new Dictionary<string, int>();
            void Or(Dictionary<string, int> d, string k, int f) => d[k] = (d.TryGetValue(k, out var o) ? o : 0) | f;
            try
            {
                foreach (var kv in natural)
                {
                    var go = ZNetScene.instance.GetPrefab(kv.Key);
                    var fish = go ? go.GetComponent<Fish>() : null;
                    if (fish != null && !string.IsNullOrEmpty(fish.m_name)) Or(fishBiomes, fish.m_name, kv.Value);
                }
                if (ZoneSystem.instance != null)
                    foreach (var v in ZoneSystem.instance.m_vegetation)
                    {
                        var tb = v is { m_enable: true } && v.m_prefab ? v.m_prefab.GetComponent<TreeBase>() : null;
                        if (tb != null) Or(treeBiomes, tb.m_treeStatType.ToString(), (int)v.m_biome);
                    }
            }
            catch (Exception e) { _log.LogWarning("Fish/tree biome scan: " + e.Message); }
            // The bait each fish bites on, by fish name token, likeliest first. Every Fish prefab, so fish with no
            // world spawn (Tetra) get theirs too.
            var fishBaits = new Dictionary<string, List<string>>();
            try
            {
                foreach (var pf in ZNetScene.instance.m_prefabs)
                {
                    var fish = pf ? pf.GetComponent<Fish>() : null;
                    if (fish == null || string.IsNullOrEmpty(fish.m_name) || fishBaits.ContainsKey(fish.m_name)) continue;
                    var baits = fish.m_baits.Where(b => b != null && b.m_bait).OrderByDescending(b => b.m_chance)
                        .Select(b => Tok(b.m_bait)).Distinct().ToList();
                    if (baits.Count > 0) fishBaits[fish.m_name] = baits;
                }
            }
            catch (Exception e) { _log.LogWarning("Fish bait scan: " + e.Message); }
            // Build pieces: tool, category, required station, materials
            var pieces = new Dictionary<string, PieceInfo>();
            foreach (var tool in _itemByToken.Values)
            {
                var table = tool.m_itemData.m_shared.m_buildPieces;
                if (table == null) continue;
                var toolTok = Tok(tool);
                Name(toolTok);
                foreach (var go in table.m_pieces)
                {
                    var p = go ? go.GetComponent<Piece>() : null;
                    if (p == null || string.IsNullOrEmpty(p.m_name) || pieces.ContainsKey(go.name)) continue;
                    Name(p.m_name);
                    pieces[go.name] = new PieceInfo(
                        Name: p.m_name,
                        Tool: toolTok,
                        Cat: p.m_category.ToString(),
                        Station: StationTok(p.m_craftingStation),
                        Enabled: p.m_enabled,
                        Mats: Mats(p.m_resources));
                }
            }

            // Display names for every key referenced above, plus every item (chests and inventory can hold any of them)
            foreach (var tok in _itemByToken.Keys) Name(tok);
            _catalogJson = Json.Write(new Catalog(
                V: ++_catalogVersion,
                Built: DateTime.Now.ToString("HH:mm:ss", CultureInfo.InvariantCulture),
                Achievements: achievements,
                Modded: ModdedRequirements(),
                Recipes: recipeInfo,
                ItemInfo: itemInfo,
                Cook: cook,
                Ferment: ferment,
                Smelt: smelt,
                Drops: drops,
                Pickables: pickables,
                Creatures: creatures,
                FishBiomes: fishBiomes,
                FishBaits: fishBaits,
                TreeBiomes: treeBiomes,
                Pieces: pieces,
                Names: _names));
            _log.LogInfo($"Catalog v{_catalogVersion}: {_achs.Count} achievements, {recipes.Count} crafted items, {cook.Count} cooking conversions");
        }

        private static void AddDict(AchRef ar, string kind, List<Achievement.DictStatRequirement> list)
        {
            foreach (var r in list) ar.Reqs.Add(new Req { Kind = kind, Key = r.m_stat, Need = r.m_amount, Op = r.m_operator });
        }

        // The item token a requirement is about (pickables are stored by item prefab name).
        private static string ItemTokenFor(Req r)
        {
            switch (r.Kind)
            {
                case "craft": case "food": case "pickup": case "pickable":
                    if (r.Key == null) return null;
                    if (r.Key.StartsWith("$")) return r.Key;
                    var go = ObjectDB.instance.GetItemPrefab(r.Key);
                    var id = go ? go.GetComponent<ItemDrop>() : null;
                    return id != null ? Tok(id) : null;
                default: return null;
            }
        }

        private List<object[]> Mats(Piece.Requirement[] res)
        {
            var mats = new List<object[]>();
            if (res != null)
                foreach (var m in res)
                {
                    if (m?.m_resItem == null) continue;
                    var t = Tok(m.m_resItem);
                    Name(t);
                    mats.Add(Rows.Material(t, m.m_amount, m.m_upgraderResource));
                }
            return mats;
        }

        // Conversion rows start with [out, station, in, ...].
        private void NameRow(string[] row)
        {
            Name(row[0]); Name(row[1]); Name(row[2]);
        }

        private string StationTok(CraftingStation cs)
        {
            if (cs == null) return null;
            Name(cs.m_name);
            return cs.m_name;
        }

        private static string PieceTok(GameObject go)
        {
            var p = go.GetComponent<Piece>();
            return p != null && !string.IsNullOrEmpty(p.m_name) ? p.m_name : null;
        }

        private static string Tok(ItemDrop id) => id?.m_itemData?.m_shared?.m_name ?? id?.name;

        // Resolve a display name for a token ($item_x) or a prefab name.
        private void Name(string key)
        {
            if (string.IsNullOrEmpty(key) || _names.ContainsKey(key)) return;
            string n = null;
            if (key.StartsWith("$"))
            {
                // Untranslated tokens fall back to the creature's or item's prefab name (see DisplayNames.ForToken).
                _creaturePrefab.TryGetValue(key, out var creature);
                var item = _itemByToken.TryGetValue(key, out var itemDrop) && itemDrop ? itemDrop.name : null;
                n = DisplayNames.ForToken(key, Loc(key), creature, item);
            }
            else
            {
                var item = ObjectDB.instance.GetItemPrefab(key);
                var id = item ? item.GetComponent<ItemDrop>() : null;
                if (id != null) n = Loc(id.m_itemData.m_shared.m_name);
                else
                {
                    var pf = ZNetScene.instance.GetPrefab(key);
                    if (pf)
                    {
                        var p = pf.GetComponent<Piece>();
                        var c = pf.GetComponent<Character>();
                        var pk = pf.GetComponent<Pickable>();
                        if (p != null && !string.IsNullOrEmpty(p.m_name)) n = Loc(p.m_name);
                        else if (c != null && !string.IsNullOrEmpty(c.m_name)) n = Loc(c.m_name);
                        else if (pk != null && !string.IsNullOrEmpty(pk.m_overrideName)) n = Loc(pk.m_overrideName);
                    }
                }
            }
            _names[key] = string.IsNullOrEmpty(n) ? key : n;
        }

        private static string Loc(string s)
        {
            if (string.IsNullOrEmpty(s)) return s ?? "";
            try
            {
                var r = Localization.instance != null ? Localization.instance.Localize(s) : s;
                return string.IsNullOrEmpty(r) ? s : DisplayNames.StripRichText(r);
            }
            catch { return s; }
        }

        private static string F(float f) => f.ToString("0.###", CultureInfo.InvariantCulture);

        // ---------------------------------------------------------------- state

        private void BuildState(Player player)
        {
            var prof = Game.instance.GetPlayerProfile();
            // Per achievement (Rows.Achievement): values, and raw values where they differ.
            var ach = new List<object[]>();
            var current = new Dictionary<string, float>();
            foreach (var ar in _achs)
            {
                var di = (int)ar.A.m_difficultyRequirement;
                var ps = di >= 0 && di < prof.m_playerStats.Length ? prof.m_playerStats[di] : prof.m_playerStats[1];
                var raw = prof.m_playerStats[0];
                var values = new float[ar.Reqs.Count];
                var diffs = new Dictionary<int, float>();
                for (var i = 0; i < ar.Reqs.Count; i++)
                {
                    var r = ar.Reqs[i];
                    float v = Value(ps, r), rv = r.Kind == "other" ? v : Value(raw, r);
                    values[i] = v;
                    if (r.Kind == "stat" && RunningStat.TryGetValue(r.Stat, out var run))
                        current[r.Key] = ps.m_stats.TryGetValue(run, out var now) ? now : 0f;
                    // Exact on purpose: the page wants every req whose raw stat differs, and a tolerance would hide small ones.
                    // ReSharper disable once CompareOfFloatsByEqualityOperator
                    if (rv != v) diffs[i] = rv;
                }
                ach.Add(Rows.Achievement(ar.A.m_unlocked, values, diffs));
            }

            // Inventory counts by item token
            var inv = new Dictionary<string, int>();
            foreach (var it in player.GetInventory().GetAllItems())
            {
                var t = it?.m_shared?.m_name;
                if (t == null) continue;
                inv.TryGetValue(t, out var c);
                inv[t] = c + it.m_stack;
            }

            // Item token -> metres from you (now) to the nearest chest holding it, for chests in the last availability check.
            var chestDist = new Dictionary<string, float>();
            var ppos = player.transform.position;
            foreach (var kv in _chestsByTok)
            {
                var best = float.MaxValue;
                foreach (var c in kv.Value)
                    if (c) best = Mathf.Min(best, Vector3.Distance(ppos, c.transform.position));
                if (best < float.MaxValue) chestDist[kv.Key] = Mathf.Round(best * 10f) / 10f;
            }

            _stateJson = Json.Write(new State(
                Ok: true,
                CatalogV: _catalogVersion,
                Time: DateTime.Now.ToString("HH:mm:ss", CultureInfo.InvariantCulture),
                Player: prof.GetName(),
                World: ZNet.instance != null ? ZNet.instance.GetWorldName() : "",
                CurrentDiff: Safe(() => Achievements.GetCurrentAchievementDifficulty().ToString(), "?"),
                Cheat: new CheatInfo(
                    CanGet: Safe(() => Achievements.CanGetAchievements(), true),
                    UsedCheats: prof.m_usedCheats,
                    CheatedItem: Safe(() => player.GetInventory().AnyCheatedItem(), false),
                    Modded: Game.isModded),
                Ach: ach,
                Current: current,
                Inv: inv,
                Stations: Stations(player),
                Avail: _avail,
                ChestDist: chestDist,
                Known: _known,
                // Bytes is the size of the previous state: this one's isn't known until it's written.
                Perf: new Perf(TickMs: (float)_lastTickMs, MaxTickMs: (float)_maxTickMs, CatalogMs: (float)_catalogMs,
                    AvailMs: (float)_availMs, Bytes: _stateJson.Length)));
        }

        // Best-ever stats and the running stat they keep the maximum of, so the page can show where the current run stands.
        private static readonly Dictionary<PlayerStatType, PlayerStatType> RunningStat = new()
        {
            [PlayerStatType.ConsecutiveDaysSurvivedMax] = PlayerStatType.ConsecutiveDaysSurvived,
        };

        private static float Value(PlayerProfile.PlayerStats ps, Req r)
        {
            Dictionary<string, float> d;
            switch (r.Kind)
            {
                case "stat": return ps.m_stats.TryGetValue(r.Stat, out var s) ? s : 0f;
                case "world": d = ps.m_knownWorlds; break;
                case "worldkey": d = ps.m_knownWorldKeys; break;
                case "command": d = ps.m_knownCommands; break;
                case "kill": d = r.Mod >= 0 && r.Mod < ps.m_enemyStats.Length ? ps.m_enemyStats[r.Mod] : null; break;
                case "pickup": d = ps.m_itemPickupStats; break;
                case "craft": d = ps.m_itemCraftStats; break;
                case "pickable": d = ps.m_pickableStats; break;
                case "food": d = ps.m_foodEatenStats; break;
                case "piece": d = ps.m_piecesPlacedStats; break;
                case "other": return r.Other != null && r.Other.m_unlocked ? 1f : 0f;
                default: return 0f;
            }
            return d != null && r.Key != null && d.TryGetValue(r.Key, out var v) ? v : 0f;
        }

        // Nearby stations; for cooking stations, whether this client owns them (owner gets craft credit).
        // Loaded station objects, refreshed every few seconds. (A physics sweep missed stations in big bases:
        // its collider buffer filled up with walls and floors.)
        private List<Component> _stationCache = [];
        private float _nextStationScan;

        // Prefab hashes of every station type, built once per catalog.
        private HashSet<int> _stationPrefabs;
        private static readonly System.Reflection.FieldInfo InstancesField =
            typeof(ZNetScene).GetField(nameof(ZNetScene.m_instances), System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic);

        private List<Component> StationObjects()
        {
            if (Time.unscaledTime < _nextStationScan) return _stationCache;
            _nextStationScan = Time.unscaledTime + 5f;
            if (_stationPrefabs == null)
            {
                _stationPrefabs = [];
                foreach (var pf in ZNetScene.instance.m_prefabs)
                    if (pf && (pf.GetComponent<CookingStation>() || pf.GetComponent<CraftingStation>() || pf.GetComponent<Fermenter>()))
                        _stationPrefabs.Add(pf.name.GetStableHashCode());
            }
            // Walk the loaded network objects (cheap int compare per object) instead of FindObjectsOfType.
            var list = new List<Component>();
            if (InstancesField?.GetValue(ZNetScene.instance) is Dictionary<ZDO, ZNetView> inst)
                foreach (var kv in inst)
                {
                    if (kv.Key == null || !_stationPrefabs.Contains(kv.Key.GetPrefab()) || !kv.Value) continue;
                    Component c = kv.Value.GetComponent<CookingStation>();
                    if (!c) c = kv.Value.GetComponent<CraftingStation>();
                    if (!c) c = kv.Value.GetComponent<Fermenter>();
                    if (c) list.Add(c);
                }
            _stationCache = list;
            return list;
        }

        private string _ownerLookupError;

        private List<StationInfo> Stations(Player player)
        {
            var stations = new List<StationInfo>();
            var pos = player.transform.position;
            // Owner session id -> who that is. A player's character object is created by
            // (and carries the session id of) that player.
            var myId = ZDOMan.GetSessionID();
            var who = new Dictionary<long, string>();
            try
            {
                var players = new List<KeyValuePair<long, string>>();
                foreach (var pi in ZNet.instance.GetPlayerList())
                    if (pi.m_characterID != ZDOID.None) players.Add(new KeyValuePair<long, string>(pi.m_characterID.UserID, pi.m_name));
                var server = ZNet.instance.GetServerPeer();
                who = StationOwners.Names(players, server?.m_uid);
                _ownerLookupError = null;
            }
            catch (Exception e)
            {
                // Without the player list the panel just shows no owner names. Log once per distinct error, not every tick.
                if (e.Message != _ownerLookupError) _log.LogWarning("Station owner lookup: " + e.Message);
                _ownerLookupError = e.Message;
            }
            var seen = new HashSet<int>();
            foreach (var c in StationObjects())
            {
                if (!c || (c.transform.position - pos).sqrMagnitude > 30f * 30f) continue;
                var cs = c as CookingStation;
                var cr = c as CraftingStation;
                var fe = c as Fermenter;
                // An object that is both (e.g. a cooking station with a crafting component) is listed once, as cooking.
                if (cr != null && cr.GetComponent<CookingStation>() != null) continue;
                if (!seen.Add(c.gameObject.GetInstanceID())) continue;
                var nv = c.GetComponentInParent<ZNetView>();
                if (nv == null || !nv.IsValid()) continue;
                var zdo = nv.GetZDO();
                List<object[]> slots = null;
                if (cs != null && cs.m_slots != null)
                {
                    slots = [];
                    for (var s = 0; s < cs.m_slots.Length; s++)
                    {
                        var item = zdo.GetString("slot" + s);
                        if (string.IsNullOrEmpty(item)) continue;
                        // Slots store prefab names, e.g. "StaffFrostOrbsUncooked".
                        var slotGo = ObjectDB.instance.GetItemPrefab(item);
                        var slotDrop = slotGo ? slotGo.GetComponent<ItemDrop>() : null;
                        slots.Add(Rows.Slot(item, zdo.GetInt("slotstatus" + s), slotDrop != null ? Loc(slotDrop.m_itemData.m_shared.m_name) : item));
                    }
                }
                var ownerId = zdo.GetOwner();
                stations.Add(new StationInfo(
                    Type: cs != null ? "cook" : cr != null ? "craft" : "ferment",
                    Name: Loc(PieceTok(c.gameObject) ?? (cr != null ? cr.m_name : cs != null ? cs.m_name : fe != null ? fe.m_name : c.name)),
                    Prefab: Utils.GetPrefabName(c.gameObject),
                    Dist: Mathf.Round(Vector3.Distance(pos, c.transform.position) * 10f) / 10f,
                    Owner: nv.IsOwner(),
                    OwnerName: StationOwners.Label(ownerId, myId, who),
                    Level: cr != null ? cr.GetLevel() : null,
                    Slots: slots));
            }
            return stations;
        }

        private static T Safe<T>(Func<T> f, T fallback)
        {
            try { return f(); } catch { return fallback; }
        }
    }
}
