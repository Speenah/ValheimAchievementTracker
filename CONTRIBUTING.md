# Contributing

## Building from source

Needs the .NET SDK (8 or later), Node.js (22.12 or later), and a git clone with its tags, since the version comes from the latest `vX.Y.Z` tag.
No game install is needed: the build compiles against NuGet reference packages.

```sh
dotnet build Host -c Release -t:Package   # -> dist/AchievementTracker-<version>.zip
dotnet test Tests -c Release              # C# unit tests (needs Mono off Windows)
cd web && npm ci && npm test               # page unit tests
npm run check                             # type check, ESLint and Knip (unused exports, files, dependencies)
```

## Layout

- `Host/`: the actual BepInEx plugin.
  - Designed to change rarely to avoid restarting the game during development.
  - Runs a small web server on localhost and runs the Module, which is compiled into it.
- `Module/`, compiled into the Host DLL:
  - Reads achievements, recipes, inventory and nearby stations from the game, and serves them as JSON to the web page.
  - For development, `dotnet build Host -c Debug -t:Package` makes a Debug zip that also has it as `AchievementTracker.Module.dev.bin`.
    The Debug host loads that file instead and reloads it when it changes, so module changes need no restart.
    Release builds load nothing at run time.
- `web/`: the page, in TypeScript, built with Vite. `npm run dev` there serves it with hot reload against the running game.
  - Presents requirements, routes, biomes and what you can craft now.
- `Tests/`: automated unit tests.
  - Covers the logic that doesn't need the game.
