Add-Type -AssemblyName System.Drawing

$dir = "d:\PlanChie\apps\web\public\brand\scenes"
$targets = @("clay-ticket-orbit.png", "friends-outing.png", "local-meetup.png")
$maxW = 1100

foreach ($name in $targets) {
  $path = Join-Path $dir $name
  if (-not (Test-Path $path)) { Write-Output "MISSING $name"; continue }
  $src = [System.Drawing.Image]::FromFile($path)
  $ratio = $maxW / $src.Width
  $newW = [int]$maxW
  $newH = [int][math]::Round($src.Height * $ratio)
  $bmp = New-Object System.Drawing.Bitmap($newW, $newH)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $g.Clear([System.Drawing.Color]::Transparent)
  $g.DrawImage($src, 0, 0, $newW, $newH)
  $g.Dispose()
  $src.Dispose()
  $tmp = Join-Path $dir ("_tmp_" + $name)
  $bmp.Save($tmp, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  Move-Item -Force $tmp $path
  $len = [math]::Round((Get-Item $path).Length / 1KB)
  Write-Output ("{0} => {1}x{2} ({3} KB)" -f $name, $newW, $newH, $len)
}
