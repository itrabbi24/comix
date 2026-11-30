# Applies all Comix changes onto the Firefox source in engine/. Safe to re-run:
# it restores the Firefox files it edits from git first, then re-applies.
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$engine = Join-Path $root "engine"
if (-not (Test-Path (Join-Path $engine "mach"))) { throw "engine/ not found. Run scripts/fetch-engine.ps1 first." }
$version = (Get-Content (Join-Path $root "VERSION") -Raw).Trim()
$gen = Join-Path $root "branding\generated"
$utf8 = New-Object System.Text.UTF8Encoding $false
function Write-Utf8($path, $text) { [IO.File]::WriteAllText($path, $text, $utf8) }

# 0) Restore Firefox files we patch, so re-running never double-patches.
$patched = @("browser/base/jar.mn", "browser/base/content/browser.xhtml",
  "browser/components/about/AboutRedirector.cpp", "browser/components/about/components.conf",
  "browser/moz.configure", "browser/app/module.ver", "browser/app/pbproxy/module.ver")
git -C $engine checkout -- $patched

# 0b) Vendor = Rotexit in comix.exe file properties and application.ini.
#     Note: the vendor is part of the profile path (%APPDATA%\Rotexit\Comix).
$mc = Join-Path $engine "browser\moz.configure"
Write-Utf8 $mc ((Get-Content $mc -Raw) -replace 'imply_option\("MOZ_APP_VENDOR", "Mozilla"\)', 'imply_option("MOZ_APP_VENDOR", "Rotexit")')
foreach ($mv in "browser\app\module.ver", "browser\app\pbproxy\module.ver") {
  $f = Join-Path $engine $mv
  $t = Get-Content $f -Raw -Encoding Default
  $t = $t -replace 'WIN32_MODULE_COMPANYNAME=[^\r\n]*', 'WIN32_MODULE_COMPANYNAME=Rotexit'
  $t = $t -replace 'WIN32_MODULE_COPYRIGHT=[^\r\n]*', 'WIN32_MODULE_COPYRIGHT=Comix by Rotexit. Based on Mozilla Firefox source code, MPL 2.0.'
  $t = $t -replace 'WIN32_MODULE_TRADEMARKS=[^\r\n]*', 'WIN32_MODULE_TRADEMARKS=Comix is developed by Rotexit.'
  Write-Utf8 $f $t
}

# 1) Branding folder: start from Firefox's "unofficial", then overlay Comix files.
$brand = Join-Path $engine "browser\branding\comix"
if (Test-Path $brand) { Remove-Item -Recurse -Force $brand }
Copy-Item -Recurse (Join-Path $engine "browser\branding\unofficial") $brand
Copy-Item -Recurse -Force (Join-Path $root "src\branding\comix\*") $brand

# Icons and images
foreach ($s in 16, 22, 24, 32, 48, 64, 128, 256) { Copy-Item -Force "$gen\default$s.png" "$brand\default$s.png" }
foreach ($i in "firefox.ico", "firefox64.ico", "document.ico", "document_pdf.ico", "pbmode.ico", "newwindow.ico", "newtab.ico") { Copy-Item -Force "$gen\$i" "$brand\$i" }
foreach ($i in "wizHeader.bmp", "wizHeaderRTL.bmp", "wizWatermark.bmp", "VisualElements_150.png", "VisualElements_70.png", "PrivateBrowsing_150.png", "PrivateBrowsing_70.png") { Copy-Item -Force "$gen\$i" "$brand\$i" }
foreach ($i in "about-logo.png", "about-logo@2x.png", "about-logo-private.png", "about-logo-private@2x.png", "about.png") { Copy-Item -Force "$gen\$i" "$brand\content\$i" }
Copy-Item -Force "$root\branding\logo\comix-logo.svg" "$brand\content\about-logo.svg"
Copy-Item -Force "$root\branding\logo\comix-wordmark.svg" "$brand\content\about-wordmark.svg"
Copy-Item -Force "$root\branding\logo\comix-wordmark.svg" "$brand\content\firefox-wordmark.svg"

# Installer names (branding.nsi)
$nsi = Get-Content "$brand\branding.nsi" -Raw
$nsi = $nsi -replace '!define BrandFullNameInternal "[^"]*"', '!define BrandFullNameInternal "Comix"'
$nsi = $nsi -replace '!define BrandFullName\s+"[^"]*"', '!define BrandFullName         "Comix"'
$nsi = $nsi -replace '!define CompanyName\s+"[^"]*"', '!define CompanyName           "Rotexit"'
$nsi = $nsi -replace '!define URLInfoAbout\s+"[^"]*"', '!define URLInfoAbout          "https://rotexit.com/"'
$nsi = $nsi -replace '!define HelpLink\s+"[^"]*"', '!define HelpLink              "https://rotexit.com/"'
$nsi = $nsi -replace '!define Channel "[^"]*"', '!define Channel "release"'
$nsi = $nsi -replace '!define CertNameDownload\s+"[^"]*"', '!define CertNameDownload   "Rotexit"'
Write-Utf8 "$brand\branding.nsi" $nsi

# Version pref so Comix's own version is visible in about:config / welcome page
Add-Content -Path "$brand\pref\firefox-branding.js" -Value "pref(`"comix.version`", `"$version`");" -Encoding ascii

# 2) Comix UI files -> chrome://browser/content/comix/
$ui = Join-Path $engine "browser\base\content\comix"
if (Test-Path $ui) { Remove-Item -Recurse -Force $ui }
Copy-Item -Recurse (Join-Path $root "src\browser\comix") $ui
$wjs = Join-Path $ui "welcome.js"
Write-Utf8 $wjs ((Get-Content $wjs -Raw) -replace '@COMIX_VERSION@', $version)

$jar = Join-Path $engine "browser\base\jar.mn"
$lines = Get-Content $jar
$entries = Get-ChildItem $ui -File | ForEach-Object { "        content/browser/comix/$($_.Name)    (content/comix/$($_.Name))" }
$idx = [Array]::FindIndex($lines, [Predicate[string]] { param($l) $l -match 'content/browser/browser\.js\s' })
if ($idx -lt 0) { throw "Could not find browser.js entry in browser/base/jar.mn" }
$lines = $lines[0..($idx - 1)] + $entries + $lines[$idx..($lines.Count - 1)]
Write-Utf8 $jar (($lines -join "`n") + "`n")

# 3) Load the Comix skin + Tab Sleep in every browser window
$xhtml = Join-Path $engine "browser\base\content\browser.xhtml"
$x = Get-Content $xhtml -Raw
$anchor = '<script src="chrome://browser/content/browser-main.js"></script>'
if (-not $x.Contains($anchor)) { throw "Anchor not found in browser.xhtml" }
$x = $x.Replace($anchor, $anchor + "`n  <link rel=`"stylesheet`" href=`"chrome://browser/content/comix/comix-ui.css`" />`n  <script src=`"chrome://browser/content/comix/comix-tabsleep.js`"></script>")
Write-Utf8 $xhtml $x

# 4) Register about:comix (settings) and about:comix-welcome (first-run page)
$cpp = Join-Path $engine "browser\components\about\AboutRedirector.cpp"
$c = Get-Content $cpp -Raw
$anchor = '    {"policies", "chrome://browser/content/policies/aboutPolicies.html",'
if (-not $c.Contains($anchor)) { throw "Anchor not found in AboutRedirector.cpp" }
$entry = @'
    {"comix", "chrome://browser/content/comix/settings.html",
     nsIAboutModule::ALLOW_SCRIPT | nsIAboutModule::IS_SECURE_CHROME_UI},
    {"comix-welcome", "chrome://browser/content/comix/welcome.html",
     nsIAboutModule::ALLOW_SCRIPT | nsIAboutModule::IS_SECURE_CHROME_UI},

'@
Write-Utf8 $cpp ($c.Replace($anchor, $entry.Replace("`r`n", "`n") + $anchor))
$conf = Join-Path $engine "browser\components\about\components.conf"
$c = Get-Content $conf -Raw
if ($c -notmatch "    'policies',") { throw "Anchor not found in components.conf" }
Write-Utf8 $conf ($c.Replace("    'policies',", "    'comix',`n    'comix-welcome',`n    'policies',"))

# 5) Build config
Copy-Item -Force (Join-Path $root "mozconfig") (Join-Path $engine "mozconfig")

Write-Host "Comix $version applied to engine."
