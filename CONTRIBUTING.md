# Contributing

## Building from source

Needs the .NET SDK (8 or later) and a git clone with its tags, since the version comes from the latest `vX.Y.Z` tag.
No game install is needed: the build compiles against NuGet reference packages.

```powershell
.\package.ps1                  # -> dist\AchievementTracker-<version>.zip
dotnet test Tests -c Release   # C# unit tests (needs Mono off Windows)
node --test                    # page unit tests (needs Node.js)
```

## Layout

- `Host/`: the actual BepInEx plugin.
  - Designed to change rarely to avoid restarting the game during development.
  - Runs a small web server on localhost and loads the Module.
- `Module/`, shipped as `AchievementTracker.Module.bin`:
  - Reads achievements, recipes, inventory and nearby stations from the game, and serves them as JSON to the web page.
  - Hot-reloaded when the file changes, so no restart is needed.
- `web/`: plain HTML, CSS and JavaScript.
  - Presents requirements, routes, biomes and what you can craft now.
- `Tests/`: automated unit tests.
  - Covers the logic that doesn't need the game.
