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
$photos = Join-Path $BackupDir "tms_$stamp.photos.tar.gz"
if (-not [IO.Path]::IsPathRooted($photoDir)) { $photoDir = Join-Path $root $photoDir }
New-Item -ItemType Directory -Force $photoDir | Out-Null
& "$PgBin\pg_dump.exe" --format=custom --no-owner --file=$file $url
if ($LASTEXITCODE -ne 0) { throw "pg_dump gagal" }
& "$PgBin\pg_restore.exe" --list $file | Out-Null
if ($LASTEXITCODE -ne 0) { throw "Arsip backup tidak dapat dibaca" }
# Foto diarsipkan setelah database, jadi setiap foto yang tercatat di dump pasti ada di arsip
& "$env:SystemRoot\System32\tar.exe" -czf $photos -C $photoDir .
if ($LASTEXITCODE -ne 0) { throw "Arsip foto gagal dibuat" }
Get-ChildItem $BackupDir | Where-Object { $_.Name -like "tms_*.dump" -or $_.Name -like "tms_*.photos.tar.gz" } | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-$KeepDays) } | Remove-Item
Write-Output "$(Get-Date -Format s) backup OK: $file, $photos"
