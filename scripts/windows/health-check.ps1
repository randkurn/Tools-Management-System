# Dipanggil Task Scheduler tiap 5 menit. Restart aplikasi hanya bila prosesnya tidak menjawab;
# database mati tidak diperbaiki dengan restart aplikasi.
param([string]$InstallDir = 'C:\TMS', [switch]$Restart)
. "$PSScriptRoot\common.ps1"
$p = Get-TmsPaths $InstallDir
if (Wait-Health $null 10) { exit 0 }
$log = Join-Path $p.Logs 'health.log'
$detail = 'aplikasi tidak menjawab'
try { Invoke-WebRequest 'http://127.0.0.1:3000/api/health' -UseBasicParsing -TimeoutSec 5 | Out-Null }
catch { if ($_.Exception.Response -and [int]$_.Exception.Response.StatusCode -eq 503) { $detail = 'database tidak bisa dihubungi' } }
Add-Content $log "$(Get-Date -Format s) $detail"
$lockFile = Join-Path $p.State 'update.lock'
if (Test-Path $lockFile) {
  # Lock dipegang update.ps1: jangan menyalakan layanan di tengah update
  try { ([IO.File]::Open($lockFile, 'Open', 'ReadWrite', 'None')).Close() } catch { exit 0 }
}
if ($Restart -and $detail -eq 'aplikasi tidak menjawab') {
  $svc = Get-Service $AppService -ErrorAction SilentlyContinue
  # Service yang sengaja dihentikan (stop.ps1) dibiarkan mati
  if ($svc -and $svc.Status -eq 'Running') { Restart-Service $AppService -Force; Add-Content $log "$(Get-Date -Format s) service di-restart" }
}
exit 1
