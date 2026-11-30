# Packages the built Comix into a zip and a full Windows installer (setup .exe),
# copied to dist/ with the Comix version in the name.
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$version = (Get-Content (Join-Path $root "VERSION") -Raw).Trim()
$obj = Join-Path $root "engine\obj-comix"

# 1) zip of the app (dist/comix-<engine>.en-US.win64.zip)
& (Join-Path $PSScriptRoot "mach.ps1") package
if ($LASTEXITCODE -ne 0) { throw "mach package failed" }
$zip = Get-ChildItem (Join-Path $obj "dist") -Filter "comix-*.win64.zip" | Where-Object { $_.Name -notlike "*xpt*" } | Sort-Object LastWriteTime | Select-Object -Last 1
if (-not $zip) { throw "package zip not found" }

# 1b) Comix Bangla language pack (v1.5.1). The official pack is cached in
#     langpacks/ (gitignored); tools/make-langpack.py renames Firefox/Mozilla to
#     Comix/Rotexit. It goes in <install>/distribution/extensions so new profiles
#     get it on first run; switch language in about:comix.
$engineBase = ((Get-Content (Join-Path $root "ENGINE_VERSION") -Raw) -replace '^\D*(\d+\.\d+).*$', '$1').Trim()
$lpDir = Join-Path $root "langpacks"
New-Item -ItemType Directory -Force $lpDir | Out-Null
$lpIn = Join-Path $lpDir "bn-$engineBase.xpi"
if (-not (Test-Path $lpIn)) {
  Invoke-WebRequest -UseBasicParsing "https://archive.mozilla.org/pub/firefox/releases/$engineBase/win64/xpi/bn.xpi" -OutFile $lpIn
}
$lpOut = Join-Path $lpDir "comix-bn.xpi"
python -I (Join-Path $root "tools\make-langpack.py") $lpIn $lpOut
if ($LASTEXITCODE -ne 0) { throw "make-langpack failed" }
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
$za = [System.IO.Compression.ZipFile]::Open($zip.FullName, "Update")
try {
  $entryName = "comix/distribution/extensions/langpack-bn@firefox.mozilla.org.xpi"
  $old = $za.GetEntry($entryName); if ($old) { $old.Delete() }
  [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($za, $lpOut, $entryName) | Out-Null
} finally { $za.Dispose() }

# 2) setup.exe (NSIS) via the installer makefile
$env:USE_MINTTY = "0"
$objUnix = "/" + $obj.Substring(0, 1).ToLower() + ($obj.Substring(2) -replace '\\', '/')
cmd /c "C:\mozilla-build\start-shell.bat -c `"cd '$objUnix/browser/installer/windows' && export PATH=`$HOME/.mozbuild/mozmake:`$HOME/.mozbuild/nsis:`$PATH && mozmake instgen/setup.exe`""
$setup = Join-Path $obj "browser\installer\windows\instgen\setup.exe"
if (-not (Test-Path $setup)) { throw "setup.exe was not built" }

# 3) full installer = sfx stub + setup.exe + app zip
$dist = Join-Path $root "dist"
New-Item -ItemType Directory -Force $dist | Out-Null
$out = Join-Path $dist "Comix-$version-Setup.exe"
# Stub copy with Comix/Rotexit file properties (the stock one says Firefox/Mozilla)
& (Join-Path $root "tools\patch-sfx-version.ps1") -In (Join-Path $root "engine\other-licenses\7zstub\firefox\7zSD.Win32.sfx") `
  -Out (Join-Path $obj "comix-7zSD.Win32.sfx") -Version $version `
  -Icon (Join-Path $root "branding\generated\firefox.ico")
& (Join-Path $PSScriptRoot "mach.ps1") repackage installer `
  --tag "browser/installer/windows/app.tag" `
  --setupexe "obj-comix/browser/installer/windows/instgen/setup.exe" `
  --package "obj-comix/dist/$($zip.Name)" `
  --package-name "comix" `
  --sfx-stub "obj-comix/comix-7zSD.Win32.sfx" `
  --output "obj-comix/dist/Comix-$version-Setup.exe"
if ($LASTEXITCODE -ne 0) { throw "mach repackage installer failed" }
Copy-Item -Force (Join-Path $obj "dist\Comix-$version-Setup.exe") $out
Copy-Item -Force $zip.FullName (Join-Path $dist "Comix-$version-win64.zip")
Get-ChildItem $dist | Select-Object Name, @{n = "MB"; e = { [math]::Round($_.Length / 1MB, 1) } }
