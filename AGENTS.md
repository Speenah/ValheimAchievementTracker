# AGENTS.md

This file provides guidance to AI coding agents working with code in this repository.

A client-side BepInEx plugin for Valheim that serves a live achievement-tracker web page on
`http://localhost:8787/`. README.md is the player-facing readme; it also ships in the zip and becomes the
Thunderstore page, so keep developer docs in CONTRIBUTING.md (not shipped).

## Commands

```powershell
dotnet build Host -c Release -t:Package
                                   # builds Host (Release) -> dist/AchievementTracker-<version>.zip
dotnet build Host -c Debug -t:Package
                                   # Debug build with hot reload, plus Module as AchievementTracker.Module.dev.bin
                                   # -> dist/AchievementTracker-<version>-dev.zip (for development; never upload it)
dotnet build Module -c Release     # output stays in Module\bin\Release
dotnet build Host -c Release
dotnet test Tests -c Release       # unit tests (xUnit, net48; off Windows under Mono)
cd web; npm ci                     # once, and after package-lock.json changes (the Package target runs it too)
npm test                           # page unit tests (web/tests/*.test.ts, Vitest)
npm run check                      # page type check (svelte-check) and lint (ESLint), .ts and .svelte
npm run dev                        # page dev server with hot reload on http://localhost:5173/, /api passed to the game on 8787
dotnet tool restore                # once: installs jb from .config/dotnet-tools.json
dotnet jb inspectcode AchievementTracker.sln -o=<scratch>\inspect.sarif -e=WARNING --no-swea
                                   # ReSharper inspections, the same ones Rider shows (SARIF output)
```

The C# linter is ReSharper, with its default settings.
`AchievementTracker.sln.DotSettings` (Rider's "Solution team-shared" layer) pins the few style rules that matter here:
explicit `private` and `internal`, and `var` everywhere. Pinning them means a JetBrains default change can't quietly change them.
Rider shows the same inspections, and `jb inspectcode` runs them on the command line, on Windows and Linux.
The repo is kept at zero warnings; hints and suggestions are fine to leave.
Suppress a false positive with a scoped `// ReSharper disable <Id>` comment that says why.
The jb version is pinned at 2026.2.x because 2026.3 needs the .NET 10 SDK.
inspectcode exits 0 even when it finds something, so a script has to check its SARIF output.
The page is TypeScript; `npm run check` runs svelte-check and ESLint (typescript-eslint type-checked rules, eslint-plugin-svelte), both with zero warnings allowed.
The unit tests run outside the game, and no game code can run there:
the Valheim reference package holds reference assemblies only, so touching a game type fails to load.
Logic worth testing takes plain inputs (records, strings, numbers), and a thin adapter in the module fills them from game objects.
Fakes are fine when they let a test exercise real mod logic.
A test that only checks a fake returns what it was given is not worth writing.
Game enum values still compile into a test as constants, so a test can compare them with numbers the page hard-codes.
The page tests import the page's modules, set the catalog and state to small hand-made values (`web/tests/page.ts`),
and call the page's functions. Component tests render with `svelte/server` (`renderHtml` in `web/tests/page.ts`) and check the HTML.

Verify a change against the running game too:
open `http://localhost:8787/` in a browser and inspect `/api/state`, `/api/catalog` and `/api/host`.
The game log is `BepInEx\LogOutput.log` in the game folder ("Catalog vN: ...", and "Loaded tracker module #N" on Debug hot reloads).

The builds need no game install: they compile against NuGet reference packages (`NuGet.config` adds
BepInEx's feed). `Directory.Build.props` has BepInEx.BaseLib and UnityEngine.Modules, Host has Mono.Cecil 0.10.4 (Debug only)
(the version in `BepInEx\core`),
and Module has Newtonsoft.Json 13.0.2 (the game's copy in `valheim_Data\Managed`)
and `Digitalroot.Valheim.Common.References` (stripped, publicized game assemblies; its release notes name the game version).
Host has the module's references too, since it compiles the module's sources.
After a game update, bump that package and
UnityEngine.Modules (match "Running under Unity v..." in the log).

CI (`.github/workflows/build.yml`) runs the Package target, a check of the zip layout, the unit tests, ReSharper inspections (failing on any warning)
and the page's type check and tests on every branch push and PR.
Its unit tests run on Windows only. Off Windows, `dotnet test` swaps its test host for xUnit's console runner under Mono
(`Tests/MonoTest.targets`, needs `mono-devel`), and skips the `[WindowsTheory]` cases that test Windows path rules.
It doesn't run on tags.
Releases come from `.github/workflows/release.yml`: pushing a `vX.Y.Z` tag runs build.yml as a reusable workflow,
which keeps the zip only then, and a second job publishes a GitHub Release with that zip.
Then the `nexus` and `thunderstore` jobs upload it to both stores; each skips a version the store already has, so they're safe to re-run.
Thunderstore uploads go through `tcli` (a local dotnet tool) with `thunderstore.toml` (keep its categories matching the Thunderstore page),
and need `THUNDERSTORE_TOKEN` (a team service account token) in the `thunderstore` environment.
Release builds write `CHANGELOG.md` into the zip (Thunderstore's Changelog tab), and the `nexus` job posts the same entries for the new version.
A version's entries are its list in `.github/changelog.json` when it has one, otherwise the titles of its PRs labeled `feature` or `bug`;
versions with neither are left out. To word a release by hand, add its version to that file before tagging.
Dependabot opens a PR when the Valheim reference package updates, so a game update that breaks
compilation shows up as a failing build.
A green build doesn't prove the mod works on the new game version: check it in game too.

Endpoints: `/api/catalog`, `/api/state`, `/api/host` (module loaded, load count, last error), `/api/reload`
(Debug builds: reload the module now) and `/api/rebuild` (force a catalog rebuild).
The log line "Mod-added requirements: N (...)" shows the mod scan's result and time.

Decompile game or mod types to check behavior with `ilspycmd -t <Type> <dll> -o <dir>`
(`dotnet tool install -g ilspycmd`). `Localization` lives in assembly_guiutils.dll, not assembly_valheim.dll.
Keep decompiled output outside the repo, and never commit decompiled game or mod code.

## Install workflow

Nothing builds into the game folder.
Every change is installed from the `dist` zip, so the packaged artifact is what gets tested.
Don't add copy-to-plugins build steps.

Mod managers usually can't deploy while the game is running.
You may install the zip by hand instead: extract it and copy the changed files from `plugins\AchievementTracker\` into the installed mod folder.
Do it only in a way that a later reinstall through the mod manager overwrites completely.
The installed page reloads from disk on F5. With a `-dev` zip installed, so does the module (copy in a new `AchievementTracker.Module.dev.bin`);
the host DLL needs a game restart, and so does switching between a release and a `-dev` install.
Mod managers that deploy with hard links (Vortex does) share those files with their staging folder,
so delete a file before copying its replacement in, or the copy also rewrites the staged one.

When a change touches `web/`, tell the user that open browser tabs need a reload (F5) to pick it up.
For page work, `npm run dev` in `web/` serves the source with hot module reload and passes `/api` to the running game, so nothing needs installing.
The version comes only from git tags, through MinVer (`Directory.Build.props`): never write a version into the code.
The tagged commit builds as X.Y.Z, and N commits after it as X.Y.(Z+1)-alpha.0.N; with no tags, or no git, it's 0.0.0-alpha.0.
To release, tag the commit `vX.Y.Z` and push the tag.
`[BepInPlugin]` uses `BuildInfo.Version`, which Host.csproj generates into `obj\` with Major.Minor.Patch only,
because BepInEx parses it as `System.Version`. The Package target names the zip from MinVer's full version.
One zip serves Thunderstore, Nexus/Vortex and manual installs. It uses Thunderstore's layout:
`manifest.json` (written by the Package target), `icon.png` (256x256, copied from `web/public/icon.png`, which is also the page's favicon), `README.md` and `LICENSE` at the root,
and the mod under `plugins/AchievementTracker/`. Entry names use forward slashes.
Packaging is MSBuild only (`Package.targets`, imported by Host.csproj), so it runs the same on Windows and Linux.
The manifest's `dependencies` pins a BepInExPack_Valheim version; bump it when a new pack is needed.

## Architecture: three layers, ordered by how often they need a game restart

1. **Host** (`Host/HostPlugin.cs`, assembly `AchievementTracker.dll`): the only BepInEx plugin.
   - A minimal HTTP server on raw `TcpListener`s, on the two loopback addresses only.
     There is no LAN mode: the page and API have no password, so they stay off the network.
     It deliberately avoids `HttpListener`: under Mono, `HttpListener` rejected IPv4 clients sending
     `Host: localhost` with "Invalid host".
   - It serves `web\` from disk on every request.
   - Request parsing and the path, Host and cross-site checks are in `Host/Http.cs`, which has no Unity types, so it has unit tests.
   - It compiles in the module's sources (`Host.csproj` links `Module/*.cs`), so releases ship one DLL and run that built-in copy.
   - Release builds must not load assemblies at run time: Thunderstore sends any mod that does to manual review.
     CI fails a release zip with any DLL or .bin besides the plugin.
   - Debug builds hot-load `AchievementTracker.Module.dev.bin` in place of the built-in copy (`Host/DevModuleLoader.cs`,
     all inside `#if DEBUG`, as are its calls in `HostPlugin.cs`).
     It polls the file's modified time every 2 s, renames the assembly with Mono.Cecil so every load is unique,
     calls `Assembly.Load(bytes)`, and binds `Tick`, `Handle` and `Dispose` by reflection.
   - Changing the host needs a game restart, so keep it small and generic.
2. **Module** (`Module/*.cs`): built into the host DLL, and by `Module.csproj` as `AchievementTracker.Module.dev.bin`
   for Debug hot reload (named `.bin` so the BepInEx chainloader skips it).
   - It must not reference Host code, so `Module.csproj` builds on its own. Tests reference only Host, which already contains it.
   - `Tick()` runs on the Unity main thread and does all game access.
   - `Handle()` runs on the HTTP thread and may only return prebuilt JSON strings.
   - Never add Harmony patches here: they stack up on every reload.
   - Read private game members via reflection, naming them with `nameof(...)` so a game update that
     renames one breaks the build.
     The reference package is publicized, so the compiler won't stop direct access; don't rely on it.
   - JSON is written by Newtonsoft.Json, which the game ships, through `Json.Write` (Json.cs: camelCase names,
     floats to 3 decimals, NaN as 0).
     The output's shape is declared as records in Catalog.cs and State.cs
     (plus StationInfo.cs, AvailabilityInfo.cs and KnownRecipes.cs, which State references).
     Compact rows the page reads by position stay `object[]`, built only by `Module/Rows.cs`.
     `Tests/fixtures/rows.json` has a sample of each row: the C# tests check the module writes it, and the page tests check the page reads it.
     `web/src/lib/types.ts` mirrors these records for the page: change both together.
     Don't bundle a JSON library: it would clash with the game's copy.
3. **Page** (`web/`, Svelte 5 and TypeScript built by Vite into `web/dist`, which the Package target zips): all presentation and derivation logic.
   - `src/lib/` holds the logic, with no DOM: progress, biomes, categories, crafting readiness, and the hand-maintained tables.
     `model.svelte.ts` and `view.svelte.ts` hold the reactive state (catalog and state from the game, the viewer's choices).
   - `src/components/` are the Svelte components (`list/` and `detail/` for the two main panes); `src/main.ts` mounts `App.svelte` and polls the API.
     Shared pieces (`Chip`, `Button`, `Segmented`, `WikiLink`, `ProgressBar`, `CollapsibleGroup`, `Card`) keep the look consistent:
     use them rather than repeating their markup. Clicks go through the actions in `view.svelte.ts`, which also save the viewer's choices.
   - The built page carries a Content-Security-Policy meta tag (`vite.config.ts`): scripts and styles only from the page itself,
     and no inline style attributes. Set dynamic styles with `style:` directives, never `style="..."`.
   - The module exports raw game data, and the page derives requirements, routes, categories, biomes and
     readiness. Prefer page-only changes.
   - The state is replaced every second. Keep DOM writes to what changed (Svelte does this; don't use `{@html}`):
     re-rendering everything every second used to swallow clicks.

### Data flow

- **`/api/catalog`**: static data built once per world. It holds the achievements with their requirement
  tuples `[kind, key, need, op, mod, itemToken]`, plus recipes, conversions (cook, ferment, smelt), drops,
  pickables, creatures, fish and tree-stat biomes, fish baits, pieces, item info and localized names.
  - It carries a version number, and the page refetches when the version changes.
  - The version is seeded per module load, so a reloaded module forces a refetch.
- **`/api/state`**: rebuilt every `RefreshSeconds` (default 1 s). It holds per-achievement values, `current`
  (the running count behind a best-ever stat, like days survived since the last death), inventory, nearby stations, `avail` (craftability), `known` (recipe unlocks) and `perf`.
  - The module idles if no `/api/state` request has arrived in 5 s, so it costs nothing with no page open.
- **`Module/Availability.cs`**: computes craft and build readiness every 2 s.
  - Unlock status (`known`) is refreshed every cycle.
  - Material counts are computed only at a station or with a build tool equipped.
  - Counts come from one pass over inventory plus ValheimPlus's chest cache
    (`ValheimPlus.GameClasses.Inventory_NearbyChests_Cache.chests`, via reflection; optional).
  - The material rules themselves (quality levels, world level, upgrade-only materials) are in `Module/Materials.cs`,
    on plain values, with unit tests.
  - Each cycle it also spot-checks 4 recipes against the game's own `Player.HaveRequirementItems`, and the
    page shows any mismatch.
  - Calling that check for every recipe is too slow (about 75 ms).

### Game rules the code depends on

- Progress values come from `profile.m_playerStats[(int)achievement.m_difficultyRequirement]`. Pickable stats
  are keyed by prefab name; everything else is keyed by token.
- Dynamic achievements (The Carpenter, The Artisan, ...) are filled by the game from everything it knows,
  so mod-added pieces and items become real requirements. `Module/ModOrigin.cs` builds the catalog's
  `modded` map (requirement key -> mod name):
  - Mod-added means the component or GameObject has a negative instance ID (created at runtime, e.g. Plant
    Everything adding a `Piece` to a vanilla prefab, or Jotunn clones), or the prefab is in a mod's asset bundle.
  - The name comes from a Jotunn-style `SourceMod`, else the bundle's owner, else the plugin whose static data
    references the object (found by walking every BepInEx plugin's static fields).
  - The walk (`Module/ObjectWalk.cs`) and the naming rule have no Unity types, so they have unit tests.
  - Token-based detection was tried and dropped: some vanilla pieces (`$piece_darkwoodbeam67`) have no translation.
- Upgrade-only materials (battle idols) count only at upgrader stations:
  `st == null ? !q.m_upgraderResource : st.m_upgrader == q.m_upgraderResource`.
- Recipes with `m_noCraftOnlyUpgrade` can't craft the item (Upgrade tab only). Both the module and the page
  exclude them.
- On a server, cooked or forged output is credited to the station's ZDO owner, not to whoever takes it off.
  The station panel shows the owner. Ownership (`ZDOMan.ReleaseNearbyZDOS`): a new piece belongs to whoever
  placed it, and passes to another nearby player only when the owner leaves range or disconnects.
- Creature biomes come from the zone spawn lists, plus `LOCATION_SPAWNS` in `web/src/lib/tables.ts` for creatures that spawn in
  locations and dungeons. It's maintained by hand: location and dungeon prefabs are soft references, and
  loading them all to read their spawners takes over a minute, which is too slow to do at startup.
  Raid events are flagged for every biome, so only their names are used, and only for creatures with no other spawn.
  `CREATURE_OVERRIDES` there covers summons, quest creatures and the Kall fight's Aspects.
  Spawners gated by a `defeated_*` global key or a persistent event (Seekers everywhere after the Queen,
  Fimbulvinter) only count for creatures that have no other spawn; otherwise every post-boss creature looks
  multi-biome.
- The By-biome list (`reqBiomes` in `web/src/lib/biomes.ts`) puts each requirement in one biome, "Multiple biomes" or "Anywhere".
  Kills use creature biomes, trophies their droppers' biomes, fish `fishBiomes`, tree stats `treeBiomes`
  (`TreeBase.m_treeStatType` of zone vegetation), and other stats the `STAT_BIOMES` table.
- Item categories recreate My Little UI's craft sort rules (`CATEGORY_RULES` in `web/src/lib/categories.ts`) without depending
  on that mod.

## Repo conventions

- LF line endings everywhere, enforced by `.gitattributes`. Scripted rewrites must not write CRLF.
