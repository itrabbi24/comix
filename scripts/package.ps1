# Packages the built Comix into a zip and a Windows installer, copied to dist/ with the Comix version in the name.
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$version = (Get-Content (Join-Path $root "VERSION") -Raw).Trim()
& (Join-Path $PSScriptRoot "mach.ps1") package
if ($LASTEXITCODE -ne 0) { throw "mach package failed" }
& (Join-Path $PSScriptRoot "mach.ps1") build installer
if ($LASTEXITCODE -ne 0) { throw "mach build installer failed" }
$dist = Join-Path $root "dist"
New-Item -ItemType Directory -Force $dist | Out-Null
$objdist = Join-Path $root "engine\obj-comix\dist"
$zip = Get-ChildItem $objdist -Filter "comix-*.zip" | Sort-Object LastWriteTime | Select-Object -Last 1
$exe = Get-ChildItem (Join-Path $objdist "install\sea") -Filter "*.exe" -ErrorAction SilentlyContinue | Sort-Object LastWriteTime | Select-Object -Last 1
if ($zip) { Copy-Item -Force $zip.FullName (Join-Path $dist "Comix-$version-win64.zip") }
if ($exe) { Copy-Item -Force $exe.FullName (Join-Path $dist "Comix-$version-Setup.exe") }
Get-ChildItem $dist
