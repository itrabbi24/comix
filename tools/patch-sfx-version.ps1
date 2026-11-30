# Rewrites the VERSIONINFO (file properties) of the 7-Zip installer stub so the
# outer Comix-x.y.z-Setup.exe says Comix / Rotexit instead of Firefox / Mozilla.
# With -Icon it also replaces the stub icon (stock one is a Firefox-style gift box).
# Usage: patch-sfx-version.ps1 -In <7zSD.Win32.sfx> -Out <copy.sfx> -Version 1.0.0 [-Icon comix.ico]
param([Parameter(Mandatory)] [string]$In, [Parameter(Mandatory)] [string]$Out, [Parameter(Mandatory)] [string]$Version, [string]$Icon)
$ErrorActionPreference = "Stop"
$rcExe = Join-Path $env:USERPROFILE ".mozbuild\clang\bin\llvm-rc.exe"
if (-not (Test-Path $rcExe)) { throw "llvm-rc not found at $rcExe" }

$p = ($Version.Split(".") + @("0", "0", "0", "0"))[0..3] -join ","
$tmp = Join-Path ([IO.Path]::GetTempPath()) ("comix-sfx-" + [guid]::NewGuid())
New-Item -ItemType Directory $tmp | Out-Null
$rc = @"
LANGUAGE 9, 1
1 VERSIONINFO
  FILEVERSION $p
  PRODUCTVERSION $p
  FILEOS 0x40004
  FILETYPE 0x1
BEGIN
  BLOCK "StringFileInfo"
  BEGIN
    BLOCK "040904b0"
    BEGIN
      VALUE "CompanyName", "Rotexit"
      VALUE "FileDescription", "Comix Setup"
      VALUE "FileVersion", "$Version"
      VALUE "InternalName", "Comix Setup"
      VALUE "LegalCopyright", "Comix by Rotexit (rotexit.com). Based on Mozilla Firefox source code, MPL 2.0."
      VALUE "OriginalFilename", "Comix-$Version-Setup.exe"
      VALUE "ProductName", "Comix"
      VALUE "ProductVersion", "$Version"
    END
  END
  BLOCK "VarFileInfo"
  BEGIN
    VALUE "Translation", 0x409, 1200
  END
END
"@
if ($Icon) { $rc += "`n1 ICON `"" + ((Resolve-Path $Icon).Path -replace '\\', '/') + "`"`n" }
[IO.File]::WriteAllText("$tmp\v.rc", $rc, (New-Object System.Text.UTF8Encoding $false))
& $rcExe /fo "$tmp\v.res" "$tmp\v.rc"
if ($LASTEXITCODE -ne 0) { throw "llvm-rc failed" }

# Collect the resources (type, ordinal name, data) from the .res file.
$b = [IO.File]::ReadAllBytes("$tmp\v.res")
$pos = 0; $entries = @()
while ($pos + 8 -le $b.Length) {
  $dataSize = [BitConverter]::ToInt32($b, $pos); $hdrSize = [BitConverter]::ToInt32($b, $pos + 4)
  if ($dataSize -gt 0 -and [BitConverter]::ToUInt16($b, $pos + 8) -eq 0xFFFF -and [BitConverter]::ToUInt16($b, $pos + 12) -eq 0xFFFF) {
    $entries += [pscustomobject]@{ Type = [BitConverter]::ToUInt16($b, $pos + 10); Name = [BitConverter]::ToUInt16($b, $pos + 14)
      Data = [byte[]]$b[($pos + $hdrSize)..($pos + $hdrSize + $dataSize - 1)] }
  }
  $pos += $hdrSize + $dataSize; $pos = ($pos + 3) -band -4
}
if (-not ($entries | Where-Object Type -eq 16)) { throw "VERSIONINFO not found in .res" }

Add-Type -Namespace Comix -Name Res -MemberDefinition @"
[DllImport("kernel32.dll", SetLastError=true, CharSet=CharSet.Unicode)] public static extern IntPtr BeginUpdateResource(string f, bool del);
[DllImport("kernel32.dll", SetLastError=true)] public static extern bool UpdateResource(IntPtr h, IntPtr type, IntPtr name, ushort lang, byte[] data, uint size);
[DllImport("kernel32.dll", SetLastError=true)] public static extern bool EndUpdateResource(IntPtr h, bool discard);
"@
Copy-Item -Force $In $Out
$h = [Comix.Res]::BeginUpdateResource((Resolve-Path $Out).Path, $false)
if ($h -eq [IntPtr]::Zero) { throw "BeginUpdateResource failed" }
foreach ($e in $entries) {
  if (-not [Comix.Res]::UpdateResource($h, [IntPtr][int]$e.Type, [IntPtr][int]$e.Name, 1033, $e.Data, $e.Data.Length)) { throw "UpdateResource failed (type $($e.Type))" }
}
if (-not [Comix.Res]::EndUpdateResource($h, $false)) { throw "EndUpdateResource failed" }
Remove-Item -Recurse -Force $tmp
Write-Host "Patched version info -> $Out"
