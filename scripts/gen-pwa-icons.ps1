# Generates PWA icons from the protected brand logo-mark.png.
# Export-only: scales the existing logo, never redesigns it.
# Maskable icon is padded into the safe zone (80% inner) on the brand cream background.

Add-Type -AssemblyName System.Drawing

$root = "d:\PlanChie\apps\web\public"
$src  = Join-Path $root "brand\logo-mark.png"
$out  = Join-Path $root "icons"

if (-not (Test-Path $src)) { Write-Error "Missing source logo: $src"; exit 1 }
if (-not (Test-Path $out)) { New-Item -ItemType Directory -Path $out | Out-Null }

$logo = [System.Drawing.Image]::FromFile($src)
Write-Host ("Source logo: {0}x{1}" -f $logo.Width, $logo.Height)

function New-Icon {
  param([int]$Size, [string]$Path, [bool]$Maskable)
  $bmp = New-Object System.Drawing.Bitmap($Size, $Size)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality

  if ($Maskable) {
    # Brand cream background fills the full square; logo sits inside the 80% safe zone.
    $bg = [System.Drawing.ColorTranslator]::FromHtml("#f6f0e6")
    $g.Clear($bg)
    $inner = [int]($Size * 0.80)
    $offset = [int](($Size - $inner) / 2)
    $g.DrawImage($logo, $offset, $offset, $inner, $inner)
  } else {
    # Transparent background, logo fills the square.
    $g.Clear([System.Drawing.Color]::Transparent)
    $g.DrawImage($logo, 0, 0, $Size, $Size)
  }

  $g.Dispose()
  $bmp.Save($Path, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  Write-Host ("Wrote {0} ({1}x{1})" -f $Path, $Size)
}

New-Icon -Size 192 -Path (Join-Path $out "icon-192.png") -Maskable $false
New-Icon -Size 512 -Path (Join-Path $out "icon-512.png") -Maskable $false
New-Icon -Size 512 -Path (Join-Path $out "icon-maskable-512.png") -Maskable $true

$logo.Dispose()
Write-Host "Done."
