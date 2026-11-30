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
  "browser/moz.configure", "browser/app/module.ver", "browser/app/pbproxy/module.ver",
  "browser/themes/addons/jar.mn", "browser/themes/BuiltInThemeConfig.sys.mjs",
  "toolkit/content/aboutNetError.mjs")
git -C $engine checkout -- $patched

# 0b) Vendor = Rotexit in comix.exe file properties and application.ini.
#     Note: the vendor is part of the profile path (%APPDATA%\Rotexit\Comix).
$mc = Join-Path $engine "browser\moz.configure"
Write-Utf8 $mc ((Get-Content $mc -Raw) -replace 'imply_option\("MOZ_APP_VENDOR", "Mozilla"\)', 'imply_option("MOZ_APP_VENDOR", "Rotexit")')
foreach ($mv in "browser\app\module.ver", "browser\app\pbproxy\module.ver") {
  $f = Join-Path $engine $mv
  $t = Get-Content $f -Raw -Encoding Default
  $t = $t -replace 'WIN32_MODULE_COMPANYNAME=[^\r\n]*', 'WIN32_MODULE_COMPANYNAME=Rotexit'
  $t = $t -replace 'WIN32_MODULE_COPYRIGHT=[^\r\n]*', 'WIN32_MODULE_COPYRIGHT=Comix by rotexit. Based on Mozilla Firefox source code, MPL 2.0.'
  $t = $t -replace 'WIN32_MODULE_TRADEMARKS=[^\r\n]*', 'WIN32_MODULE_TRADEMARKS=Comix is developed by rotexit.'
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
$nsi = $nsi -replace '!define CompanyName\s+"[^"]*"', '!define CompanyName           "rotexit"'
$nsi = $nsi -replace '!define URLInfoAbout\s+"[^"]*"', '!define URLInfoAbout          "https://rotexit.com/"'
$nsi = $nsi -replace '!define HelpLink\s+"[^"]*"', '!define HelpLink              "https://rotexit.com/"'
$nsi = $nsi -replace '!define Channel "[^"]*"', '!define Channel "release"'
$nsi = $nsi -replace '!define CertNameDownload\s+"[^"]*"', '!define CertNameDownload   "rotexit"'
Write-Utf8 "$brand\branding.nsi" $nsi

# Version pref so Comix's own version is visible in about:config / welcome page
Add-Content -Path "$brand\pref\firefox-branding.js" -Value "pref(`"comix.version`", `"$version`");" -Encoding ascii

# 1a) Installer in Comix colours (v1.7.1, user: "use Firefox's installer but add our design pattern").
#     Welcome/Finish pages and the top header become the dark Comix canvas with white text;
#     the white page body in between stays as Windows draws it. Restored from git first (idempotent).
git -C $engine checkout -- browser/installer/windows/nsis/installer.nsi browser/installer/windows/nsis/uninstaller.nsi
foreach ($n in "installer.nsi", "uninstaller.nsi") {
  $f = Join-Path $engine "browser/installer/windows/nsis/$n"
  $t = Get-Content $f -Raw
  $t = $t -replace '!define MUI_BGCOLOR SYSCLR:WINDOW', '!define MUI_BGCOLOR 14102A'
  $t = $t -replace 'SetCtlColors \$0 SYSCLR:WINDOWTEXT SYSCLR:WINDOW', 'SetCtlColors $$0 FFFFFF 14102A'
  $t = $t -replace 'SetCtlColors \$0 SYSCLR:HOTLIGHT SYSCLR:WINDOW', 'SetCtlColors $$0 B8ADFF 14102A'
  Write-Utf8 $f $t
}

# 1b) No foxes: every Firefox fox/"Kit" mascot picture becomes Comi (the Comix mascot),
#     small fox/Firefox icons become the Comix logo. Restored from git first (idempotent).
$foxFiles = git -C $engine ls-files | Where-Object {
  # v1.7: also kit.svg/kit.png/kit.gif, *-kit.svg and .gif doodles (Kit looked like a cat to the user)
  # $_ -match '(kit-|fox|firefox-mascot|firefox-motion|preferences/mozilla-logo)[^/]*\.(svg|png)$' -and
  $_ -match '(kit-|[/-]kit|fox|firefox-mascot|firefox-motion|preferences/mozilla-logo)[^/]*\.(svg|png|gif)$' -and
  $_ -notmatch 'test|stories|/docs/|third_party|devtools|flatpak|branding/(aurora|nightly|official|unofficial)/'
}
git -C $engine checkout -- $foxFiles
$smallIcons = 'mozilla-logo\.svg$|firefox-view\.svg$|window-firefox\.svg$|sidebar/firefox\.svg$|sidebar/foxy\.svg$|avatar-fox|smiling-fox-icon|newtab/data/content/assets/firefox\.svg$|share-firefox|firefox-enterprise'
foreach ($f in $foxFiles) {
  $dst = Join-Path $engine $f
  if ($f -like "*.png" -or $f -like "*.gif") { Copy-Item -Force "$gen\comix-mascot.png" $dst }
  elseif ($f -match $smallIcons) { Copy-Item -Force "$root\branding\logo\comix-logo.svg" $dst }
  else { Copy-Item -Force "$root\branding\logo\comix-mascot.svg" $dst }
}

# 1b1) v1.7: Firefox-style scene illustrations become Comix ones (Comi offline / empty).
$swap = @{
  "toolkit/themes/shared/illustrations/no-connection.svg" = "src\browser\comix\comix-offline.svg";
  "browser/extensions/newtab/data/content/assets/lists-empty-state-light.svg" = "src\browser\comix\comix-empty.svg";
  "browser/extensions/newtab/data/content/assets/lists-empty-state-dark.svg" = "src\browser\comix\comix-empty.svg";
  "browser/themes/shared/addons/extensions-panel-empty-onboarding.svg" = "src\browser\comix\comix-empty.svg";
  "browser/themes/shared/illustrations/tab-groups.svg" = "src\browser\comix\comix-empty.svg";
  # v1.7.5: the "address doesn't look right" page still showed a fox, plus other Firefox scene art
  "toolkit/themes/shared/illustrations/error-malformed-url.svg" = "src\browser\comix\comix-offline.svg";
  "toolkit/themes/shared/illustrations/security-error.svg" = "branding\logo\comix-mascot.svg";
  "browser/themes/shared/fxa/sync-illustration.svg" = "branding\logo\comix-mascot.svg";
  "browser/themes/shared/fxa/sync-illustration-issue.svg" = "branding\logo\comix-mascot.svg"
}
git -C $engine checkout -- @($swap.Keys)
foreach ($k in $swap.Keys) { Copy-Item -Force (Join-Path $root $swap[$k]) (Join-Path $engine $k) }

# 1b2) No "Firefox" in visible text: English UI strings (.ftl/.properties/.dtd) say Comix.
#      Case-sensitive whole word, so ids like "-firefox-home" or "shareFirefoxLink" stay intact.
#      Comment lines are left alone. Files are restored from git first (idempotent).
$l10nDirs = "browser/locales/en-US", "toolkit/locales/en-US", "dom/locales/en-US",
  "security/manager/locales/en-US", "devtools/client/locales/en-US"
# (Comix's own brand.ftl is not swept; since v1.5.1 its credit says "Built on the open-source Gecko engine".)
git -C $engine checkout -- $l10nDirs
$l10nFiles = foreach ($d in $l10nDirs) {
  Get-ChildItem (Join-Path $engine $d) -Recurse -File -Include *.ftl, *.properties, *.dtd -ErrorAction SilentlyContinue |
    Select-String -Pattern '\b(Firefox|Mozilla)\b' -CaseSensitive -List | ForEach-Object { $_.Path }
}
foreach ($f in $l10nFiles) {
  $lines = [IO.File]::ReadAllLines($f)
  for ($i = 0; $i -lt $lines.Count; $i++) {
    if ($lines[$i] -match '^\s*#') { continue }
    $lines[$i] = $lines[$i] -creplace '\bMozilla Firefox\b', 'Comix' -creplace '\bFirefox\b', 'Comix' `
      -creplace '\bMozilla(?! Public License)\b', 'rotexit'
  }
  [IO.File]::WriteAllText($f, ($lines -join "`n") + "`n", $utf8)
}

# 1b3) (v1.5.1) Offline help pages shown from network-error pages are plain HTML,
#      not .ftl, so sweep them too. HTML comments (license header) stay as they are.
$helpPages = "toolkit/content/neterror/supportpages/connection-not-secure.html",
  "toolkit/content/neterror/supportpages/time-errors.html"
git -C $engine checkout -- $helpPages
foreach ($rel in $helpPages) {
  $f = Join-Path $engine $rel
  $lines = [IO.File]::ReadAllLines($f)
  $inComment = $false
  for ($i = 0; $i -lt $lines.Count; $i++) {
    if ($lines[$i] -match '<!--') { $inComment = $true }
    if (-not $inComment) {
      $lines[$i] = $lines[$i] -creplace '\bMozilla Firefox\b', 'Comix' -creplace '\bFirefox\b', 'Comix' `
        -creplace '\bMozilla(?! Public License)\b', 'rotexit'
    }
    if ($lines[$i] -match '-->') { $inComment = $false }
  }
  [IO.File]::WriteAllText($f, ($lines -join "`n") + "`n", $utf8)
}

# 1c) Comix built-in themes (src/themes/*) -> resource://builtin-themes/comix-<name>/
$themeJar = Join-Path $engine "browser\themes\addons\jar.mn"
$themeCfg = Join-Path $engine "browser\themes\BuiltInThemeConfig.sys.mjs"
$jarText = Get-Content $themeJar -Raw
$cfgText = Get-Content $themeCfg -Raw
foreach ($t in Get-ChildItem (Join-Path $root "src\themes") -Directory) {
  $name = "comix-" + $t.Name
  $dst = Join-Path $engine "browser\themes\addons\$name"
  if (Test-Path $dst) { Remove-Item -Recurse -Force $dst }
  Copy-Item -Recurse $t.FullName $dst
  $man = Get-Content (Join-Path $t.FullName "manifest.json") -Raw | ConvertFrom-Json
  $jarText = $jarText.TrimEnd() + "`n`n  content/builtin-themes/$name                 ($name/*.svg)`n  content/builtin-themes/$name/manifest.json   ($name/manifest.json)`n"
  $entry = "  [`n    `"$($man.browser_specific_settings.gecko.id)`",`n    {`n      version: `"$($man.version)`",`n      path: `"resource://builtin-themes/$name/`",`n    },`n  ],`n"
  $cfgText = $cfgText.Replace("export const BuiltInThemeConfig = new Map([`n", "export const BuiltInThemeConfig = new Map([`n" + $entry)
}
if ($cfgText -notmatch "comix-aurora@rotexit.com") { throw "Could not add Comix themes to BuiltInThemeConfig" }
Write-Utf8 $themeJar $jarText
Write-Utf8 $themeCfg $cfgText

# 2) Comix UI files -> chrome://browser/content/comix/
$ui = Join-Path $engine "browser\base\content\comix"
if (Test-Path $ui) { Remove-Item -Recurse -Force $ui }
Copy-Item -Recurse (Join-Path $root "src\browser\comix") $ui
Copy-Item -Force (Join-Path $root "branding\logo\comix-mascot.svg") $ui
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
$x = $x.Replace($anchor, $anchor + "`n  <link rel=`"stylesheet`" href=`"chrome://browser/content/comix/comix-ui.css`" />`n  <script src=`"chrome://browser/content/comix/comix-tabsleep.js`"></script>`n  <script src=`"chrome://browser/content/comix/comix-commandbar.js`"></script>`n  <script src=`"chrome://browser/content/comix/comix-workspaces.js`"></script>`n  <script src=`"chrome://browser/content/comix/comix-adblock-ui.js`"></script>`n  <script src=`"chrome://browser/content/comix/comix-devtools-ui.js`"></script>`n  <script src=`"chrome://browser/content/comix/comix-profiles-ui.js`"></script>")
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
    {"comix-newtab", "chrome://browser/content/comix/newtab.html",
     nsIAboutModule::ALLOW_SCRIPT | nsIAboutModule::IS_SECURE_CHROME_UI},
    {"comix-downloads", "chrome://browser/content/comix/downloads.html",
     nsIAboutModule::ALLOW_SCRIPT | nsIAboutModule::IS_SECURE_CHROME_UI},
    {"comix-focus", "chrome://browser/content/comix/focus.html",
     nsIAboutModule::ALLOW_SCRIPT | nsIAboutModule::IS_SECURE_CHROME_UI},
    {"comix-md", "chrome://browser/content/comix/markdown.html",
     nsIAboutModule::ALLOW_SCRIPT | nsIAboutModule::IS_SECURE_CHROME_UI},
    {"comix-api", "chrome://browser/content/comix/api.html",
     nsIAboutModule::ALLOW_SCRIPT | nsIAboutModule::IS_SECURE_CHROME_UI},
    // device preview frames other sites, so it is a normal unprivileged content page
    {"comix-devices", "chrome://browser/content/comix/devices.html",
     nsIAboutModule::URI_SAFE_FOR_UNTRUSTED_CONTENT | nsIAboutModule::ALLOW_SCRIPT |
         nsIAboutModule::URI_MUST_LOAD_IN_CHILD},
    {"comix-help", "chrome://browser/content/comix/help.html",
     nsIAboutModule::ALLOW_SCRIPT | nsIAboutModule::IS_SECURE_CHROME_UI},
    {"comix-tools", "chrome://browser/content/comix/tools.html",
     nsIAboutModule::ALLOW_SCRIPT | nsIAboutModule::IS_SECURE_CHROME_UI},
    // JS playground runs user code, so it is a plain content page (never privileged)
    {"comix-play", "chrome://browser/content/comix/play.html",
     nsIAboutModule::URI_SAFE_FOR_UNTRUSTED_CONTENT | nsIAboutModule::ALLOW_SCRIPT |
         nsIAboutModule::URI_MUST_LOAD_IN_CHILD},
    // Comi Run, the offline game: a plain content page so the network error page can link to it
    {"comix-game", "chrome://browser/content/comix/game.html",
     nsIAboutModule::URI_SAFE_FOR_UNTRUSTED_CONTENT | nsIAboutModule::ALLOW_SCRIPT |
         nsIAboutModule::URI_MUST_LOAD_IN_CHILD},

'@
Write-Utf8 $cpp ($c.Replace($anchor, $entry.Replace("`r`n", "`n") + $anchor))
$conf = Join-Path $engine "browser\components\about\components.conf"
$c = Get-Content $conf -Raw
if ($c -notmatch "    'policies',") { throw "Anchor not found in components.conf" }
Write-Utf8 $conf ($c.Replace("    'policies',", "    'comix',`n    'comix-welcome',`n    'comix-newtab',`n    'comix-downloads',`n    'comix-focus',`n    'comix-md',`n    'comix-api',`n    'comix-devices',`n    'comix-game',`n    'comix-help',`n    'comix-tools',`n    'comix-play',`n    'policies',"))

# 4b) (v1.6) Network error page: load comix-neterror.mjs ("No internet? Play Comi Run" card)
$ne = Join-Path $engine "toolkit\content\aboutNetError.mjs"
$n = Get-Content $ne -Raw
if (-not $n.Contains("main();")) { throw "Anchor not found in aboutNetError.mjs" }
Write-Utf8 $ne ($n.TrimEnd() + "`n`n// Comix: offline game card`nimport(`"chrome://browser/content/comix/comix-neterror.mjs`").catch(() => {});`n")

# 5) Build config
Copy-Item -Force (Join-Path $root "mozconfig") (Join-Path $engine "mozconfig")

Write-Host "Comix $version applied to engine."
