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
  - Runs a small web server on localhost and runs the Module, which is compiled into it.
- `Module/`, compiled into the Host DLL:
  - Reads achievements, recipes, inventory and nearby stations from the game, and serves them as JSON to the web page.
  - For development, `.\package.ps1 -Dev` makes a Debug zip that also has it as `AchievementTracker.Module.dev.bin`.
    The Debug host loads that file instead and reloads it when it changes, so module changes need no restart.
    Release builds load nothing at run time.
- `web/`: plain HTML, CSS and JavaScript.
  - Presents requirements, routes, biomes and what you can craft now.
- `Tests/`: automated unit tests.
  - Covers the logic that doesn't need the game.
