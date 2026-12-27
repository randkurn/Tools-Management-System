# Backup database, foto, arsip foto, dan konfigurasi tanpa rahasia. Aman dijalankan saat aplikasi hidup.
param(
  [string]$InstallDir = 'C:\TMS',
  [string]$BackupDir,
  [string]$MirrorDir,
  [int]$KeepDays = 0,
  [string]$PgBin,
  [ValidateSet('All', 'Database', 'Files')][string]$Only = 'All'
)
. "$PSScriptRoot\common.ps1"
$p = Get-TmsPaths $InstallDir
$cfg = Read-DotEnv $p.Env
if (-not $BackupDir) { $BackupDir = $cfg['BACKUP_DIR'] }
if (-not $BackupDir) { throw 'Isi BACKUP_DIR di .env atau parameter -BackupDir' }
if (-not $MirrorDir) { $MirrorDir = $cfg['BACKUP_MIRROR_DIR'] }
if ($KeepDays -le 0) { $KeepDays = 30; if ($cfg['BACKUP_KEEP_DAYS']) { $KeepDays = [int]$cfg['BACKUP_KEEP_DAYS'] } }
if (-not $PgBin) { $PgBin = Find-PgBin }

function Copy-New($From, $To) {
  New-Item -ItemType Directory -Force $To | Out-Null
  $n = 0
  foreach ($f in Get-ChildItem $From -File) {
    $t = Join-Path $To $f.Name
    if ((Test-Path $t) -and (Get-Item $t).Length -eq $f.Length) { continue }
    Copy-Item $f.FullName "$t.part" -Force
    Move-Item "$t.part" $t -Force
    $n++
  }
  return $n
}

try {
  # Jangan membuat folder foto bila tidak ada: konfigurasi yang salah harus gagal, bukan menghasilkan backup kosong
  $photoDir = $cfg['PHOTO_DIR']; if (-not $photoDir) { $photoDir = $p.Photos }
  if (-not (Test-Path $photoDir)) { throw "Folder foto tidak ditemukan: $photoDir" }
  New-Item -ItemType Directory -Force $BackupDir | Out-Null
  $dump = $null
  if ($Only -ne 'Files') {
    $stamp = Get-Date -Format 'yyyy-MM-dd_HHmmss'
    $dump = Join-Path $BackupDir "tms_$stamp.dump"
    $pgDump = Get-PgTool $PgBin 'pg_dump'
    Invoke-WithPg $cfg['MIGRATION_DATABASE_URL'] {
      param($a, $dbName)
      & $pgDump @a --format=custom --no-owner --file=$dump $dbName
      Assert-LastExit 'pg_dump'
    }
    & (Get-PgTool $PgBin 'pg_restore') --list $dump | Out-Null
    Assert-LastExit 'Verifikasi arsip'

  }

  $photos = 0
  if ($Only -ne 'Database') {
    # Foto disalin setelah database, supaya foto yang tercatat di dump pasti ikut
    $photos = Copy-New $photoDir (Join-Path $BackupDir 'photos')
    $archiveDir = $cfg['PHOTO_ARCHIVE_DIR']; if (-not $archiveDir) { $archiveDir = $p.Archive }
    if (Test-Path $archiveDir) { Copy-New $archiveDir (Join-Path $BackupDir 'photo-archive') | Out-Null }
  }

  $safe = Get-Content $p.Env | ForEach-Object { $_ -replace '^(\s*(SESSION_SECRET|SMTP_PASS|DATABASE_URL|MIGRATION_DATABASE_URL)\s*=).*$', '$1<isi ulang>' }
  Write-Utf8 (Join-Path $BackupDir 'env.redacted.txt') (($safe -join "`n") + "`n")

  $limit = (Get-Date).AddDays(-$KeepDays)
  Get-ChildItem $BackupDir -File -Filter 'tms_*.dump' | Where-Object { $_.LastWriteTime -lt $limit -and $_.FullName -ne $dump } | Remove-Item

  $mirrorOk = $null
  if ($MirrorDir) {
    try {
      Copy-New $BackupDir $MirrorDir | Out-Null
      if (Test-Path (Join-Path $BackupDir 'photos')) { Copy-New (Join-Path $BackupDir 'photos') (Join-Path $MirrorDir 'photos') | Out-Null }
      Get-ChildItem $MirrorDir -File -Filter 'tms_*.dump' | Where-Object { $_.LastWriteTime -lt $limit } | Remove-Item
      $mirrorOk = $true
    } catch { $mirrorOk = $false; Write-Warning "Salinan kedua gagal: $($_.Exception.Message)" }
  }
  # Foto di cermin backup tidak dihapus otomatis: aplikasi boleh menghapus foto lama, backup tetap menyimpannya
  $state = 'backup'; if ($Only -eq 'Files') { $state = 'backup-files' }
  Save-State $p $state @{ ok = $true; file = $dump; newPhotos = $photos; mirrorOk = $mirrorOk }
  Write-Output "Backup OK ($Only): $dump $photos foto baru, folder $BackupDir"
} catch {
  $state = 'backup'; if ($Only -eq 'Files') { $state = 'backup-files' }
  Save-State $p $state @{ ok = $false; error = $_.Exception.Message }
  throw
}
