# Backup PostgreSQL dan folder foto untuk server Windows (Task Scheduler harian).
# Pemakaian: powershell -File scripts\backup.ps1 [-BackupDir D:\backup\tms] [-KeepDays 30]
param([string]$BackupDir = "D:\backup\tms", [int]$KeepDays = 30, [string]$PgBin = "C:\Program Files\PostgreSQL\18\bin")
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$envFile = Join-Path $root ".env"
$url = $null
$photoDir = "backend\var\photos"
if (Test-Path $envFile) {
  foreach ($line in Get-Content $envFile) {
    if ($line -match '^\s*MIGRATION_DATABASE_URL=(.+)$') { $url = $Matches[1].Trim('"') }
    elseif ($line -match '^\s*PHOTO_DIR=(.+)$') { $photoDir = $Matches[1].Trim('"') }
    elseif (-not $url -and $line -match '^\s*DATABASE_URL=(.+)$') { $url = $Matches[1].Trim('"') }
  }
}
if (-not $url) { throw "DATABASE_URL belum diatur di .env" }
New-Item -ItemType Directory -Force $BackupDir | Out-Null
$stamp = Get-Date -Format "yyyy-MM-dd_HHmm"
$file = Join-Path $BackupDir "tms_$stamp.dump"
if (-not [IO.Path]::IsPathRooted($photoDir)) { $photoDir = Join-Path $root $photoDir }
New-Item -ItemType Directory -Force $photoDir | Out-Null
& "$PgBin\pg_dump.exe" --format=custom --no-owner --file=$file $url
if ($LASTEXITCODE -ne 0) { throw "pg_dump gagal" }
& "$PgBin\pg_restore.exe" --list $file | Out-Null
if ($LASTEXITCODE -ne 0) { throw "Arsip backup tidak dapat dibaca" }
# Foto tidak pernah berubah, jadi cukup disalin sekali ke folder photos (setelah database, agar foto yang tercatat pasti ada).
# Foto yang sudah dihapus dari server dipindah ke photos-dihapus dan dibuang setelah KeepDays.
$mirror = Join-Path $BackupDir "photos"
$trash = Join-Path $BackupDir "photos-dihapus"
New-Item -ItemType Directory -Force $mirror, $trash | Out-Null
$new = 0
foreach ($f in Get-ChildItem $photoDir -File) {
  $t = Join-Path $mirror $f.Name
  if (Test-Path $t) { continue }
  Copy-Item $f.FullName "$t.part"
  Move-Item "$t.part" $t
  $new++
}
foreach ($f in Get-ChildItem $mirror -File) {
  if (Test-Path (Join-Path $photoDir $f.Name)) { continue }
  $t = Join-Path $trash $f.Name
  Move-Item $f.FullName $t -Force
  (Get-Item $t).LastWriteTime = Get-Date
}
$limit = (Get-Date).AddDays(-$KeepDays)
Get-ChildItem $trash -File | Where-Object { $_.LastWriteTime -lt $limit } | Remove-Item
Get-ChildItem $BackupDir -File | Where-Object { $_.Name -like "tms_*.dump" -or $_.Name -like "tms_*.photos.tar.gz" } | Where-Object { $_.LastWriteTime -lt $limit } | Remove-Item
Write-Output "$(Get-Date -Format s) backup OK: $file, $new foto baru disalin ke $mirror"
