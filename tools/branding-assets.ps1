# Builds installer bitmaps, Windows tile images and the About image from branding/generated/*.png.
# Run after: node tools/icon-gen/generate.js
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
$gen = Join-Path $root "branding\generated"
$logo = [Drawing.Image]::FromFile((Join-Path $gen "default512.png"))
$rx = [Drawing.Image]::FromFile((Join-Path $gen "rotexit-icon-128.png"))

function New-Canvas($w, $h, $fmt) {
  $bmp = New-Object Drawing.Bitmap $w, $h, $fmt
  $g = [Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = "AntiAlias"; $g.InterpolationMode = "HighQualityBicubic"; $g.TextRenderingHint = "AntiAliasGridFit"
  return @($bmp, $g)
}
function Fill-Gradient($g, $w, $h) {
  $br = New-Object Drawing.Drawing2D.LinearGradientBrush (New-Object Drawing.Point 0,0), (New-Object Drawing.Point $w,$h), ([Drawing.Color]::FromArgb(255,0x2A,0x1F,0x6E)), ([Drawing.Color]::FromArgb(255,0x0E,0x0B,0x1A))
  $g.FillRectangle($br, 0, 0, $w, $h)
}
$white = [Drawing.Brushes]::White
$muted = New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(255,0xC9,0xC3,0xE6))
$fmt24 = [Drawing.Imaging.PixelFormat]::Format24bppRgb
$fmt32 = [Drawing.Imaging.PixelFormat]::Format32bppArgb

# Installer side image 164x314
$c = New-Canvas 164 314 $fmt24; $b,$g = $c
Fill-Gradient $g 164 314
$g.DrawImage($logo, 34, 70, 96, 96)
$f1 = New-Object Drawing.Font "Segoe UI", 20, ([Drawing.FontStyle]::Bold)
$f2 = New-Object Drawing.Font "Segoe UI", 8.5
$sf = New-Object Drawing.StringFormat; $sf.Alignment = "Center"
$g.DrawString("Comix", $f1, $white, (New-Object Drawing.RectangleF 0,180,164,40), $sf)
$g.DrawString("Fast, light & private", $f2, $muted, (New-Object Drawing.RectangleF 0,216,164,20), $sf)
$g.DrawImage($rx, 46, 272, 18, 18)
$g.DrawString("by Rotexit", $f2, $muted, 66, 273)
$b.Save((Join-Path $gen "wizWatermark.bmp"), [Drawing.Imaging.ImageFormat]::Bmp); $g.Dispose(); $b.Dispose()

# Installer header 150x57 (white)
$c = New-Canvas 150 57 $fmt24; $b,$g = $c
$g.Clear([Drawing.Color]::White); $g.DrawImage($logo, 98, 8, 42, 42)
$b.Save((Join-Path $gen "wizHeader.bmp"), [Drawing.Imaging.ImageFormat]::Bmp)
$b.RotateFlip("RotateNoneFlipX"); $b.Save((Join-Path $gen "wizHeaderRTL.bmp"), [Drawing.Imaging.ImageFormat]::Bmp); $g.Dispose(); $b.Dispose()

# Windows Start tiles (transparent, logo centered)
foreach ($t in @(@("VisualElements_150.png",300), @("VisualElements_70.png",142), @("PrivateBrowsing_150.png",300), @("PrivateBrowsing_70.png",142))) {
  $s = $t[1]; $c = New-Canvas $s $s $fmt32; $b,$g = $c
  $g.Clear([Drawing.Color]::Transparent); $m = [int]($s * 0.2); $g.DrawImage($logo, $m, $m, $s - 2*$m, $s - 2*$m)
  $b.Save((Join-Path $gen $t[0]), [Drawing.Imaging.ImageFormat]::Png); $g.Dispose(); $b.Dispose()
}

# About image 300x236
$c = New-Canvas 300 236 $fmt24; $b,$g = $c
Fill-Gradient $g 300 236; $g.DrawImage($logo, 86, 30, 128, 128)
$g.DrawString("Comix", $f1, $white, (New-Object Drawing.RectangleF 0,168,300,40), $sf)
$b.Save((Join-Path $gen "about.png"), [Drawing.Imaging.ImageFormat]::Png); $g.Dispose(); $b.Dispose()

$logo.Dispose(); $rx.Dispose()
Write-Host "Branding bitmaps written to $gen"
