# fork: draws the Helm Code icon set (a ship's wheel) over the files the app already references.
# Run from the repo root:  powershell -File scripts\helm-make-icons.ps1
Add-Type -AssemblyName System.Drawing

function New-HelmBitmap([int]$size, [string]$variant, [string]$shape) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.Clear([System.Drawing.Color]::Transparent)
  if ($variant -eq 'dev') { $top = '#1f3f7a'; $bottom = '#0b1b3a'; $line = '#e6f0ff'; $accent = '#7fb2ff' }
  else { $top = '#18233f'; $bottom = '#080d1a'; $line = '#eef3ff'; $accent = '#4f8cff' }
  $margin = switch ($shape) { 'full' { 0 } 'mac' { [int]($size * 0.1) } default { [int]($size * 0.04) } }
  $rect = New-Object System.Drawing.RectangleF $margin, $margin, ($size - 2 * $margin), ($size - 2 * $margin)
  $radius = if ($shape -eq 'full') { 0 } else { $rect.Width * 0.225 }
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  if ($radius -le 0) { $path.AddRectangle($rect) } else {
    $d = $radius * 2
    $path.AddArc($rect.X, $rect.Y, $d, $d, 180, 90)
    $path.AddArc($rect.Right - $d, $rect.Y, $d, $d, 270, 90)
    $path.AddArc($rect.Right - $d, $rect.Bottom - $d, $d, $d, 0, 90)
    $path.AddArc($rect.X, $rect.Bottom - $d, $d, $d, 90, 90)
    $path.CloseFigure()
  }
  $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush $rect, ([System.Drawing.ColorTranslator]::FromHtml($top)), ([System.Drawing.ColorTranslator]::FromHtml($bottom)), 90
  $g.FillPath($brush, $path)
  $c = $size / 2
  $unit = ($size - 2 * $margin)
  $w = [Math]::Max(1.2, $unit * 0.05)
  $pen = New-Object System.Drawing.Pen ([System.Drawing.ColorTranslator]::FromHtml($line)), $w
  $pen.StartCap = 'Round'; $pen.EndCap = 'Round'
  $thin = New-Object System.Drawing.Pen ([System.Drawing.ColorTranslator]::FromHtml($line)), ([Math]::Max(1, $unit * 0.032))
  $thin.StartCap = 'Round'; $thin.EndCap = 'Round'
  $ring = $unit * 0.27
  $g.DrawEllipse($pen, $c - $ring, $c - $ring, 2 * $ring, 2 * $ring)
  $inner = $unit * 0.09
  $g.DrawEllipse($thin, $c - $inner, $c - $inner, 2 * $inner, 2 * $inner)
  $handle = $unit * 0.39
  $knob = [Math]::Max(1.5, $unit * 0.026)
  for ($i = 0; $i -lt 8; $i++) {
    $a = $i * [Math]::PI / 4
    $x1 = $c + [Math]::Cos($a) * $inner; $y1 = $c + [Math]::Sin($a) * $inner
    $x2 = $c + [Math]::Cos($a) * $handle; $y2 = $c + [Math]::Sin($a) * $handle
    $g.DrawLine($thin, [single]$x1, [single]$y1, [single]$x2, [single]$y2)
    $fill = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml($line))
    $g.FillEllipse($fill, [single]($x2 - $knob), [single]($y2 - $knob), [single](2 * $knob), [single](2 * $knob))
  }
  $hub = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml($accent))
  $hr = $unit * 0.055
  $g.FillEllipse($hub, $c - $hr, $c - $hr, 2 * $hr, 2 * $hr)
  $g.Dispose()
  return $bmp
}

function Save-HelmPng([int]$size, [string]$variant, [string]$shape, [string]$path) {
  $big = New-HelmBitmap ($size * 2) $variant $shape
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = 'HighQualityBicubic'; $g.SmoothingMode = 'AntiAlias'; $g.PixelOffsetMode = 'HighQuality'
  $g.DrawImage($big, 0, 0, $size, $size)
  $g.Dispose(); $big.Dispose()
  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
}

function Save-HelmIco([string]$variant, [string]$path) {
  $sizes = 16, 24, 32, 48, 64, 128, 256
  $tmp = Join-Path ([IO.Path]::GetTempPath()) ('helm-ico-' + [guid]::NewGuid())
  New-Item -ItemType Directory -Path $tmp | Out-Null
  $blobs = @()
  foreach ($s in $sizes) {
    $p = Join-Path $tmp "$s.png"
    Save-HelmPng $s $variant 'win' $p
    $blobs += , ([IO.File]::ReadAllBytes($p))
  }
  $ms = New-Object IO.MemoryStream
  $bw = New-Object IO.BinaryWriter $ms
  $bw.Write([uint16]0); $bw.Write([uint16]1); $bw.Write([uint16]$sizes.Count)
  $offset = 6 + 16 * $sizes.Count
  for ($i = 0; $i -lt $sizes.Count; $i++) {
    $s = $sizes[$i]
    $bw.Write([byte]($(if ($s -ge 256) { 0 } else { $s }))); $bw.Write([byte]($(if ($s -ge 256) { 0 } else { $s })))
    $bw.Write([byte]0); $bw.Write([byte]0); $bw.Write([uint16]1); $bw.Write([uint16]32)
    $bw.Write([uint32]$blobs[$i].Length); $bw.Write([uint32]$offset)
    $offset += $blobs[$i].Length
  }
  foreach ($b in $blobs) { $bw.Write($b) }
  $bw.Flush()
  [IO.File]::WriteAllBytes($path, $ms.ToArray())
  Remove-Item -Recurse -Force $tmp
}

$root = Split-Path -Parent $PSScriptRoot
$prod = Join-Path $root 'assets\prod'
$dev = Join-Path $root 'assets\dev'
$web = Join-Path $root 'apps\web\public'

Save-HelmPng 1024 'prod' 'full' (Join-Path $prod 'black-ios-1024.png')
Save-HelmPng 1024 'prod' 'mac' (Join-Path $prod 'black-macos-1024.png')
Save-HelmPng 1024 'prod' 'full' (Join-Path $prod 'black-universal-1024.png')
Save-HelmPng 180 'prod' 'win' (Join-Path $prod 't3-black-web-apple-touch-180.png')
Save-HelmPng 16 'prod' 'win' (Join-Path $prod 't3-black-web-favicon-16x16.png')
Save-HelmPng 32 'prod' 'win' (Join-Path $prod 't3-black-web-favicon-32x32.png')
Save-HelmPng 192 'prod' 'win' (Join-Path $prod 't3-black-web-icon-192x192.png')
Save-HelmPng 512 'prod' 'win' (Join-Path $prod 't3-black-web-icon-512x512.png')
Save-HelmIco 'prod' (Join-Path $prod 't3-black-web-favicon.ico')
Save-HelmIco 'prod' (Join-Path $prod 't3-black-windows.ico')

Save-HelmPng 1024 'dev' 'full' (Join-Path $dev 'blueprint-ios-1024.png')
Save-HelmPng 1024 'dev' 'mac' (Join-Path $dev 'blueprint-macos-1024.png')
Save-HelmPng 1024 'dev' 'full' (Join-Path $dev 'blueprint-universal-1024.png')
Save-HelmPng 180 'dev' 'win' (Join-Path $dev 'blueprint-web-apple-touch-180.png')
Save-HelmPng 16 'dev' 'win' (Join-Path $dev 'blueprint-web-favicon-16x16.png')
Save-HelmPng 32 'dev' 'win' (Join-Path $dev 'blueprint-web-favicon-32x32.png')
Save-HelmPng 192 'dev' 'win' (Join-Path $dev 'blueprint-web-icon-192x192.png')
Save-HelmPng 512 'dev' 'win' (Join-Path $dev 'blueprint-web-icon-512x512.png')
Save-HelmIco 'dev' (Join-Path $dev 'blueprint-web-favicon.ico')
Save-HelmIco 'dev' (Join-Path $dev 'blueprint-windows.ico')

Save-HelmPng 180 'prod' 'win' (Join-Path $web 'apple-touch-icon.png')
Save-HelmPng 16 'prod' 'win' (Join-Path $web 'favicon-16x16.png')
Save-HelmPng 32 'prod' 'win' (Join-Path $web 'favicon-32x32.png')
Save-HelmPng 192 'prod' 'win' (Join-Path $web 'icon-192x192.png')
Save-HelmPng 512 'prod' 'win' (Join-Path $web 'icon-512x512.png')
Save-HelmIco 'prod' (Join-Path $web 'favicon.ico')
Write-Output 'icons written'
