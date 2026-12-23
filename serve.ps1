param(
  [int]$Port = 8080,
  [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

$mimeTypes = @{
  '.html' = 'text/html; charset=utf-8'
  '.js'   = 'application/javascript; charset=utf-8'
  '.mjs'  = 'application/javascript; charset=utf-8'
  '.css'  = 'text/css; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.svg'  = 'image/svg+xml'
  '.png'  = 'image/png'
  '.jpg'  = 'image/jpeg'
  '.md'   = 'text/markdown; charset=utf-8'
}

function Try-StartListener([int]$TryPort) {
  $l = New-Object System.Net.HttpListener
  $l.Prefixes.Add("http://localhost:$TryPort/")
  try {
    $l.Start()
    return $l
  } catch {
    try { $l.Close() } catch {}
    return $null
  }
}

$boundPort = $Port
$listener = Try-StartListener -TryPort $Port

if (-not $listener) {
  # Check if Pore & Pop is already running on $Port
  try {
    $probe = Invoke-WebRequest -Uri "http://localhost:$Port/index.html" -UseBasicParsing -TimeoutSec 2
    if ($probe.StatusCode -eq 200 -and $probe.Content -match 'Pore &amp; Pop') {
      $url = "http://localhost:$Port/?v=$([DateTimeOffset]::UtcNow.ToUnixTimeSeconds())"
      Write-Host "检测到本地服务已在 $Port 端口运行，正在直接打开最新页面: $url" -ForegroundColor Green
      if (-not $NoBrowser) { Start-Process $url }
      exit 0
    }
  } catch {}

  # Otherwise scan 8081..8099 for a free port
  for ($p = $Port + 1; $p -le $Port + 19; $p++) {
    $listener = Try-StartListener -TryPort $p
    if ($listener) {
      $boundPort = $p
      break
    }
  }
}

if (-not $listener) {
  Write-Host "端口 $Port..$($Port + 19) 均被占用，请关闭其他占用程序后重试。" -ForegroundColor Red
  exit 1
}

$prefix = "http://localhost:$boundPort/"
Write-Host "==================================================" -ForegroundColor Cyan
Write-Host "  Pore & Pop 3D Clinic Server running at:" -ForegroundColor Green
Write-Host "  $prefix" -ForegroundColor Yellow
Write-Host "  关闭此窗口即可停止服务 (Ctrl+C)" -ForegroundColor Gray
Write-Host "==================================================" -ForegroundColor Cyan

if (-not $NoBrowser) {
  Start-Process $prefix
}

try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    try {
      $reqPath = $ctx.Request.Url.AbsolutePath.TrimStart('/')
      if ([string]::IsNullOrWhiteSpace($reqPath)) { $reqPath = 'index.html' }

      $safeRel = $reqPath -replace '\.\.', '' -replace '/', '\'
      $fullPath = Join-Path $root $safeRel

      $res = $ctx.Response
      $res.Headers.Add('Cache-Control', 'no-store, no-cache, must-revalidate')
      $res.Headers.Add('Pragma', 'no-cache')

      if ((Test-Path $fullPath) -and -not (Get-Item $fullPath).PSIsContainer) {
        $ext = [System.IO.Path]::GetExtension($fullPath).ToLowerInvariant()
        $res.ContentType = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { 'application/octet-stream' }
        $bytes = [System.IO.File]::ReadAllBytes($fullPath)
        $res.ContentLength64 = $bytes.Length
        $res.StatusCode = 200
        $res.OutputStream.Write($bytes, 0, $bytes.Length)
      } else {
        $res.StatusCode = 404
        $msg = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found: $reqPath")
        $res.OutputStream.Write($msg, 0, $msg.Length)
      }
      $res.OutputStream.Close()
    } catch {
      try { $ctx.Response.Abort() } catch {}
    }
  }
} finally {
  $listener.Stop()
  $listener.Close()
}
