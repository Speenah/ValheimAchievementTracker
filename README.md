# Achievement Tracker

A live web page for Valheim achievements.
It shows what's done, what's left, and how to get each requirement.
For crafting, cooking and building it also shows the workstation, the materials,
and whether you can make the item right now.

## Install

- **Mod manager:** install it from your mod manager, or drag and drop the zip onto the mod manager window.
- **Manual:** copy the zip's `plugins\AchievementTracker` folder into `Valheim\BepInEx\plugins\`.
  You should end up with `BepInEx\plugins\AchievementTracker\AchievementTracker.dll`.

Requires BepInEx.
Client-side only.

## Use

Join a world, then open http://localhost:8787/ in a browser.
The page updates every second while you play.

Your pins, hidden achievements and filters are saved in the browser.
Another browser, or another address for the page (`127.0.0.1` instead of `localhost`, or a different port),
starts with fresh settings.

### Notes

- On a server, cooked food counts for whoever *owns* the cooking station or oven,
  not whoever takes the food off.
  The owner is usually whoever placed the station or loaded the area first.
  The "Nearby stations" panel shows the owner.
- The mod only reads your character's stats: it changes nothing and sends nothing anywhere.
  The page is available only on your own PC, so other devices on your network can't open it.

### ValheimPlus Craft From Chest Support

With ValheimPlus's craft-from-chest turned on,
the material counts include the nearby chests that supply materials.

This is tested only with [Grantapher's ValheimPlus fork](https://github.com/Grantapher/ValheimPlus).
Other forks and other craft-from-chest mods may or may not work.
If one isn't counted, the page can show materials as missing when the game would let you craft.

### Options (optional)

`BepInEx\config\speenah.achievementtracker.cfg` is created on first launch:

- `Port` (default 8787): change it if something else already uses that port.
- `RefreshSeconds` (default 1): how often the game data snapshot is rebuilt.

These are also editable with Configuration Manager mod.

## Development

### Building from source

Needs the .NET SDK (8 or later) and a git clone with its tags, since the version comes from the latest `vX.Y.Z` tag.
No game install is needed: the build compiles against NuGet reference packages.

```powershell
.\package.ps1                  # -> dist\AchievementTracker-<version>.zip
dotnet test Tests -c Release   # C# unit tests
node --test                    # page unit tests (needs Node.js)
```

### Layout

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
