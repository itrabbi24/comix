# Runs ./mach inside the MozillaBuild shell, in engine/. Example:
#   scripts/mach.ps1 build          scripts/mach.ps1 run          scripts/mach.ps1 package
$root = Split-Path -Parent $PSScriptRoot
$win = Join-Path $root "engine"
$engine = "/" + $win.Substring(0, 1).ToLower() + ($win.Substring(2) -replace '\\', '/')
$env:USE_MINTTY = "0"
$env:MOZBUILD_STATE_PATH = "$env:USERPROFILE\.mozbuild"
$cmd = "cd '$engine' && ./mach $($args -join ' ')"
cmd /c "C:\mozilla-build\start-shell.bat -c `"$cmd`""
exit $LASTEXITCODE
