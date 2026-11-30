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

# v1.7.1 installer images: drawn at 2x (NSIS stretches them to the dialog, so they stay sharp
# at 125-200% Windows scaling) with flat colours, no gradient (user: the old one looked blurry/cheap).
$flatBg = [Drawing.Color]::FromArgb(255,0x14,0x10,0x2A)
function Draw-Stars($g, $w, $h, $seed) {
  $rnd = New-Object Random $seed
  for ($i = 0; $i -lt 46; $i++) {
    $x = $rnd.Next(0, $w); $y = $rnd.Next(0, [int]($h * 0.84)); $r = 1.2 + $rnd.NextDouble() * 2.4
    if ($y -gt 340 -and $y -lt 460) { continue }  # keep the name and tagline clear
    $a = 60 + $rnd.Next(0, 150)
    $br = New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb($a,255,255,255))
    $g.FillEllipse($br, [single]$x, [single]$y, [single]$r, [single]$r); $br.Dispose()
  }
}
# Side image (Welcome / Finish pages): 328x628 = 2x of 164x314
$W = 328; $Hh = 628
$c = New-Canvas $W $Hh $fmt24; $b,$g = $c
$g.Clear($flatBg)
Draw-Stars $g $W $Hh 7
$glow = New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(26,0x6D,0x5B,0xFF))
$g.FillEllipse($glow, 44, 104, 240, 240); $glow.Dispose()
$g.DrawImage($logo, 74, 134, 180, 180)
$f1 = New-Object Drawing.Font "Segoe UI Semibold", 40, ([Drawing.FontStyle]::Regular), ([Drawing.GraphicsUnit]::Pixel)
$f2 = New-Object Drawing.Font "Segoe UI", 19, ([Drawing.FontStyle]::Regular), ([Drawing.GraphicsUnit]::Pixel)
$f3 = New-Object Drawing.Font "Segoe UI", 17, ([Drawing.FontStyle]::Regular), ([Drawing.GraphicsUnit]::Pixel)
$sf = New-Object Drawing.StringFormat; $sf.Alignment = "Center"
$g.DrawString("Comix", $f1, $white, (New-Object Drawing.RectangleF 0,356,$W,56), $sf)
$g.DrawString("Calm, light and private", $f2, $muted, (New-Object Drawing.RectangleF 0,414,$W,30), $sf)
$line = New-Object Drawing.Pen ([Drawing.Color]::FromArgb(60,255,255,255)), 1
$g.DrawLine($line, 124, 548, 204, 548)
$g.DrawImage($rx, 104, 568, 28, 28)
$g.DrawString("by rotexit", $f3, $muted, 138, 571)
$b.Save((Join-Path $gen "wizWatermark.bmp"), [Drawing.Imaging.ImageFormat]::Bmp); $g.Dispose(); $b.Dispose()

# Header (inner pages, top right): 300x114 = 2x of 150x57, dark like the header band (MUI_BGCOLOR 14102A, apply.ps1 1a)
$c = New-Canvas 300 114 $fmt24; $b,$g = $c
# $g.Clear([Drawing.Color]::White)  # v1.7.1 first try: white header
$g.Clear($flatBg)
$g.DrawImage($logo, 206, 17, 80, 80)
$fh = New-Object Drawing.Font "Segoe UI Semibold", 30, ([Drawing.FontStyle]::Regular), ([Drawing.GraphicsUnit]::Pixel)
$ink = $white  # was dark ink on white
$sr = New-Object Drawing.StringFormat; $sr.Alignment = "Far"; $sr.LineAlignment = "Center"
$g.DrawString("Comix", $fh, $ink, (New-Object Drawing.RectangleF 0,0,198,114), $sr)
$b.Save((Join-Path $gen "wizHeader.bmp"), [Drawing.Imaging.ImageFormat]::Bmp)
$b.RotateFlip("RotateNoneFlipX"); $b.Save((Join-Path $gen "wizHeaderRTL.bmp"), [Drawing.Imaging.ImageFormat]::Bmp); $g.Dispose(); $b.Dispose()
$f1 = New-Object Drawing.Font "Segoe UI", 20, ([Drawing.FontStyle]::Bold)  # used by the About image below

# Old v1.0 installer images (164x314 / 150x57, gradient) kept for reference:
# # Installer side image 164x314
# $c = New-Canvas 164 314 $fmt24; $b,$g = $c
# Fill-Gradient $g 164 314
# $g.DrawImage($logo, 34, 70, 96, 96)
# $f1 = New-Object Drawing.Font "Segoe UI", 20, ([Drawing.FontStyle]::Bold)
# $f2 = New-Object Drawing.Font "Segoe UI", 8.5
# $sf = New-Object Drawing.StringFormat; $sf.Alignment = "Center"
# $g.DrawString("Comix", $f1, $white, (New-Object Drawing.RectangleF 0,180,164,40), $sf)
# $g.DrawString("Fast, light & private", $f2, $muted, (New-Object Drawing.RectangleF 0,216,164,20), $sf)
# $g.DrawImage($rx, 46, 272, 18, 18)
# $g.DrawString("by rotexit", $f2, $muted, 66, 273)
# $b.Save((Join-Path $gen "wizWatermark.bmp"), [Drawing.Imaging.ImageFormat]::Bmp); $g.Dispose(); $b.Dispose()

# # Installer header 150x57 (white)
# $c = New-Canvas 150 57 $fmt24; $b,$g = $c
# $g.Clear([Drawing.Color]::White); $g.DrawImage($logo, 98, 8, 42, 42)
# $b.Save((Join-Path $gen "wizHeader.bmp"), [Drawing.Imaging.ImageFormat]::Bmp)
# $b.RotateFlip("RotateNoneFlipX"); $b.Save((Join-Path $gen "wizHeaderRTL.bmp"), [Drawing.Imaging.ImageFormat]::Bmp); $g.Dispose(); $b.Dispose()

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
