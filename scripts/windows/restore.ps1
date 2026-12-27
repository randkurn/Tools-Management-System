# Restore database dan foto. Membackup kondisi sekarang dulu, lalu meminta konfirmasi.
param(
  [Parameter(Mandatory = $true)][string]$Dump,
  [string]$InstallDir = 'C:\TMS',
  [string]$PhotoBackup,
  [string]$PgBin,
  [string]$Confirm
)
. "$PSScriptRoot\common.ps1"
Assert-Admin
$p = Get-TmsPaths $InstallDir
$cfg = Read-DotEnv $p.Env
if (-not $PgBin) { $PgBin = Find-PgBin }
if (-not (Test-Path $Dump)) { throw "File tidak ditemukan: $Dump" }
if (-not $PhotoBackup) { $PhotoBackup = Join-Path (Split-Path -Parent $Dump) 'photos' }
$dbName = ([Uri]$cfg['MIGRATION_DATABASE_URL']).AbsolutePath.TrimStart('/')

Write-Warning "Database '$dbName' akan DITIMPA dengan $Dump. Transaksi setelah backup itu hilang."
if (-not $Confirm) { $Confirm = Read-Host "Ketik nama database ($dbName) untuk melanjutkan" }
if ($Confirm -ne $dbName) { throw 'Dibatalkan.' }

$services = Get-TmsServices
if ($services.Count) { Stop-TmsWeb; Stop-TmsApp }
try {
  & "$PSScriptRoot\backup.ps1" -InstallDir $InstallDir -PgBin $PgBin -KeepDays 3650
  Restore-TmsDatabase $cfg['MIGRATION_DATABASE_URL'] $cfg['DB_APP_ROLE'] $Dump $PgBin
  if (Test-Path $PhotoBackup) {
    $target = $cfg['PHOTO_DIR']; if (-not $target) { $target = $p.Photos }
    New-Item -ItemType Directory -Force $target | Out-Null
    Get-ChildItem $PhotoBackup -File | Where-Object { -not (Test-Path (Join-Path $target $_.Name)) } | Copy-Item -Destination $target
  }
  Write-Output 'Restore selesai.'
} catch {
  Write-Warning 'Restore GAGAL. Layanan tetap dimatikan. Periksa pesan error, lalu ulangi restore.'
  throw
}
if ($services.Count) {
  Start-TmsApp
  if (-not (Wait-Health $null)) { throw 'Aplikasi tidak sehat setelah restore. Cek log.' }
  Start-TmsWeb
}
