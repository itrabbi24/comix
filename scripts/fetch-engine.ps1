# Fetches the Firefox source (release branch by default) into engine/ and records its version.
# Usage: scripts/fetch-engine.ps1 [-Branch release]
param([string]$Branch = "release")
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$engine = Join-Path $root "engine"
if (Test-Path $engine) { throw "engine/ already exists. Rename or remove it first to fetch a new engine." }
git -c core.autocrlf=false -c core.longpaths=true clone --depth 1 --branch $Branch --single-branch https://github.com/mozilla-firefox/firefox $engine
git -C $engine config core.autocrlf false
git -C $engine config core.longpaths true
$v = (Get-Content (Join-Path $engine "browser\config\version.txt")).Trim()
$rev = (git -C $engine rev-parse HEAD).Trim()
Set-Content -Path (Join-Path $root "ENGINE_VERSION") -Value "Firefox $v ($Branch @ $rev)" -Encoding ascii
Write-Host "Engine: Firefox $v"
