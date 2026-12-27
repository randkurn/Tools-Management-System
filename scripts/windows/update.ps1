# Pasang rilis baru dari paket zip yang hash-nya diketahui. Gagal = kembali ke versi lama.
param(
  [Parameter(Mandatory = $true)][string]$Package,
  [Parameter(Mandatory = $true)][string]$Sha256,
  [string]$InstallDir = 'C:\TMS',
  [string]$PgBin,
  [switch]$ApproveMigration
)
. "$PSScriptRoot\common.ps1"
Assert-Admin
$p = Get-TmsPaths $InstallDir
$cfg = Read-DotEnv $p.Env
if (-not $PgBin) { $PgBin = Find-PgBin }
New-Item -ItemType Directory -Force $p.Logs, $p.State, $p.Releases | Out-Null

$lock = Join-Path $p.State 'update.lock'
$lockStream = [IO.File]::Open($lock, 'OpenOrCreate', 'ReadWrite', 'None')
Start-Transcript -Path (Join-Path $p.Logs "update_$(Get-Date -Format 'yyyyMMdd_HHmmss').log") | Out-Null
try {
  $actual = (Get-FileHash $Package -Algorithm SHA256).Hash
  if ($actual -ne $Sha256.Trim()) { throw "Hash paket tidak cocok. Didapat $actual. Paket ditolak." }

  $old = Get-CurrentTarget $p
  if (-not $old) { throw 'Belum ada versi terpasang. Jalankan install.ps1.' }

  $tmp = Join-Path $p.Releases "_incoming"
  if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
  Expand-Archive $Package -DestinationPath $tmp
  $releaseFile = Join-Path $tmp 'RELEASE'
  if (-not (Test-Path $releaseFile)) { throw 'Paket tidak berisi file RELEASE. Buat dengan make-release.ps1.' }
  $version = (Get-Content $releaseFile -Raw).Trim()
  if ($version -notmatch '^v\d+\.\d+\.\d+$') { throw "Nomor rilis tidak valid: $version" }
  $new = Join-Path $p.Releases $version
  if (Test-Path $new) {
    if ($new -eq $old) { throw "$version sedang terpasang." }
    Remove-Item $new -Recurse -Force
  }
  Move-Item $tmp $new

  # Build dikerjakan saat versi lama masih melayani pengguna
  Build-Release $new

  $oldMig = @(Get-ChildItem (Join-Path (Join-Path $old 'db') 'migrations') -File | ForEach-Object Name)
  $newMig = @(Get-ChildItem (Join-Path (Join-Path $new 'db') 'migrations') -File | ForEach-Object Name)
  $missing = @($oldMig | Where-Object { $newMig -notcontains $_ })
  if ($missing.Count) { throw "Paket lebih lama dari database (migrasi hilang: $($missing -join ', ')). Ditolak." }
  $added = @($newMig | Where-Object { $oldMig -notcontains $_ })
  if ($added.Count -and -not $ApproveMigration) {
    Write-Warning "Rilis ini mengubah database: $($added -join ', ')"
    if ((Read-Host 'Baca file migrasinya. Ketik LANJUT untuk meneruskan') -cne 'LANJUT') { throw 'Dibatalkan.' }
  }

  $dump = $null
  $migrating = $false
  try {
    # Nginx dimatikan sampai versi baru lolos health check, jadi tidak ada transaksi pengguna yang bisa hilang saat rollback
    Stop-TmsWeb
    Stop-TmsApp
    & "$PSScriptRoot\backup.ps1" -InstallDir $InstallDir -PgBin $PgBin
    $dump = (Read-State $p 'backup').file

    if ($added.Count) {
      $migrating = $true
      $env:TMS_ENV_FILE = $p.Env
      $env:NODE_ENV = 'production'
      Push-Location $new
      try { npm run migrate; Assert-LastExit 'Migrasi' } finally { Pop-Location; Remove-Item Env:NODE_ENV, Env:TMS_ENV_FILE }
    }

    Set-CurrentRelease $p $new
    Start-TmsApp
    if (-not (Wait-Health $version)) { throw 'Health check versi baru gagal.' }
    Start-TmsWeb
    Save-State $p 'deploy' @{ ok = $true; version = $version; previous = $old }
    # Skrip operasional ikut diperbarui
    Copy-Item (Join-Path $new 'scripts/windows/*.ps1') $PSScriptRoot -Force -ErrorAction Continue
    Write-Output "Update ke $version berhasil."
  } catch {
    $reason = $_.Exception.Message
    Write-Warning "Update gagal: $reason. Mengembalikan versi lama."
    try {
      Stop-TmsApp
      if ($migrating) { Restore-TmsDatabase $cfg['MIGRATION_DATABASE_URL'] $cfg['DB_APP_ROLE'] $dump $PgBin }
      Set-CurrentRelease $p $old
      Start-TmsApp
      if (-not (Wait-Health $null)) { throw 'Versi lama tidak lolos health check.' }
      Start-TmsWeb
    } catch {
      Save-State $p 'deploy' @{ ok = $false; version = $version; rolledBack = $false; error = "$reason | rollback: $($_.Exception.Message)" }
      throw "ROLLBACK GAGAL: $($_.Exception.Message). Backup sebelum update: $dump. Hubungi developer."
    }
    Save-State $p 'deploy' @{ ok = $false; version = $version; rolledBack = $true; error = $reason }
    throw "Update $version dibatalkan, versi lama sudah berjalan lagi."
  }
} finally {
  Stop-Transcript | Out-Null
  $lockStream.Close()
}
