# Builds Comix. First build is a full compile (hours); -Faster rebuilds only UI/JS/CSS (minutes).
param([switch]$Faster)
$ErrorActionPreference = "Stop"
& (Join-Path $PSScriptRoot "apply.ps1")
if ($Faster) { & (Join-Path $PSScriptRoot "mach.ps1") build faster } else { & (Join-Path $PSScriptRoot "mach.ps1") build }
exit $LASTEXITCODE
