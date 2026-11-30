# Builds one zip for Thunderstore (r2modman), Nexus (Vortex) and manual install: dist\AchievementTracker-<version>.zip
# Layout (Thunderstore's package format):
#   manifest.json, icon.png, README.md, LICENSE
#   plugins\AchievementTracker\AchievementTracker.dll
#   plugins\AchievementTracker\web\...
# Mod managers copy plugins\ into BepInEx\plugins\ (r2modman under a <team>-AchievementTracker folder).
# The host finds the module and web\ next to its DLL, so the extra folder level doesn't matter.
# Builds into bin\ only; nothing is copied into the game folder.
# -Dev builds Debug instead, whose host hot-reloads the module, and adds the module as
# plugins\AchievementTracker\AchievementTracker.Module.dev.bin: dist\AchievementTracker-<version>-dev.zip. Never upload it to a store.
param([switch]$Dev)
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$config = if ($Dev) { 'Debug' } else { 'Release' }

foreach ($proj in @('Host') + @(if ($Dev) { 'Module' })) {
    dotnet build (Join-Path $root $proj) -c $config --nologo -v q
    if ($LASTEXITCODE -ne 0) { throw "$proj build failed" }
}

# The version MinVer gave the build (from the git tag), without the '+<commit>' the SDK appends.
$version = (Get-Item (Join-Path $root "Host\bin\$config\AchievementTracker.dll")).VersionInfo.ProductVersion.Split('+')[0]

$stage = Join-Path $root 'dist\stage'
$plugin = Join-Path $stage 'plugins\AchievementTracker'
if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
New-Item -ItemType Directory -Force $plugin | Out-Null

Copy-Item (Join-Path $root "Host\bin\$config\AchievementTracker.dll") $plugin
if ($Dev) { Copy-Item (Join-Path $root 'Module\bin\Debug\AchievementTracker.Module.dll') (Join-Path $plugin 'AchievementTracker.Module.dev.bin') }
Copy-Item (Join-Path $root 'web') (Join-Path $plugin 'web') -Recurse
foreach ($file in 'README.md', 'LICENSE') { Copy-Item (Join-Path $root $file) $stage }
# One icon for the store page and the browser tab (index.html links it).
Copy-Item (Join-Path $root 'web\icon.png') $stage

# Thunderstore's manifest. name: letters, digits and '_' only. version_number: Major.Minor.Patch, which a
# pre-release build (1.0.1-alpha.0.2) isn't; Thunderstore only gets tagged builds, so that's fine.
$manifest = [ordered]@{
    name = 'AchievementTracker'
    version_number = $version
    website_url = 'https://github.com/Speenah/ValheimAchievementTracker'
    description = "A live achievement tracker in your browser: what's done, what's left, and how to get each requirement, with craftability for every recipe and piece."
    dependencies = @('denikson-BepInExPack_Valheim-5.4.2360')
}
if ($manifest.description.Length -gt 250) { throw 'manifest description is over 250 characters' }
# UTF-8 without a BOM: Thunderstore rejects a BOM, and Set-Content in Windows PowerShell 5.1 writes one.
$json = (ConvertTo-Json -InputObject $manifest).Replace("`r`n", "`n") + "`n"
[System.IO.File]::WriteAllText((Join-Path $stage 'manifest.json'), $json, (New-Object System.Text.UTF8Encoding $false))

$zip = Join-Path $root "dist\AchievementTracker-$version$(if ($Dev) { '-dev' }).zip"
if (Test-Path $zip) { Remove-Item $zip -Force }
# Not Compress-Archive: on Windows PowerShell 5.1 it writes '\' into entry names, which other tools misread.
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
$archive = [System.IO.Compression.ZipFile]::Open($zip, 'Create')
try {
    Get-ChildItem $stage -Recurse -File | ForEach-Object {
        $entry = $_.FullName.Substring($stage.Length + 1).Replace('\', '/')
        [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, $_.FullName, $entry, 'Optimal') | Out-Null
    }
} finally { $archive.Dispose() }
Remove-Item $stage -Recurse -Force
Write-Host "Packaged $zip"
