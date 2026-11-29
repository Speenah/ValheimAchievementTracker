# Builds a Vortex/manual-install zip: dist\AchievementTracker-<version>.zip
# Layout (matches what Vortex deploys into BepInEx\plugins):
#   AchievementTracker\AchievementTracker.dll
#   AchievementTracker\AchievementTracker.Module.bin
#   AchievementTracker\web\...
#   AchievementTracker\README.md, LICENSE
# Builds into bin\Release only; nothing is copied into the game folder.
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot

foreach ($proj in 'Host', 'Module') {
    dotnet build (Join-Path $root $proj) -c Release --nologo -v q
    if ($LASTEXITCODE -ne 0) { throw "$proj build failed" }
}

# The version MinVer gave the build (from the git tag), without the '+<commit>' the SDK appends.
$version = (Get-Item (Join-Path $root 'Host\bin\Release\AchievementTracker.dll')).VersionInfo.ProductVersion.Split('+')[0]

$stage = Join-Path $root 'dist\stage'
$out = Join-Path $stage 'AchievementTracker'
if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
New-Item -ItemType Directory -Force $out | Out-Null

Copy-Item (Join-Path $root 'Host\bin\Release\AchievementTracker.dll') $out
Copy-Item (Join-Path $root 'Module\bin\Release\AchievementTracker.Module.dll') (Join-Path $out 'AchievementTracker.Module.bin')
Copy-Item (Join-Path $root 'web') (Join-Path $out 'web') -Recurse
Copy-Item (Join-Path $root 'README.md') $out
Copy-Item (Join-Path $root 'LICENSE') $out

$zip = Join-Path $root "dist\AchievementTracker-$version.zip"
if (Test-Path $zip) { Remove-Item $zip -Force }
# Not Compress-Archive: on Windows PowerShell 5.1 it writes '\' into entry names, which other tools misread.
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
$archive = [System.IO.Compression.ZipFile]::Open($zip, 'Create')
try {
    Get-ChildItem $out -Recurse -File | ForEach-Object {
        $entry = 'AchievementTracker/' + $_.FullName.Substring($out.Length + 1).Replace('\', '/')
        [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, $_.FullName, $entry, 'Optimal') | Out-Null
    }
} finally { $archive.Dispose() }
Remove-Item $stage -Recurse -Force
Write-Host "Packaged $zip"
