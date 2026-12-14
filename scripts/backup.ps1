# Backup PostgreSQL untuk server Windows (Task Scheduler harian).
# Pemakaian: powershell -File scripts\backup.ps1 [-BackupDir D:\backup\tms] [-KeepDays 30]
param([string]$BackupDir = "D:\backup\tms", [int]$KeepDays = 30, [string]$PgBin = "C:\Program Files\PostgreSQL\18\bin")
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$envFile = Join-Path $root ".env"
$url = $null
if (Test-Path $envFile) {
  foreach ($line in Get-Content $envFile) {
    if ($line -match '^\s*MIGRATION_DATABASE_URL=(.+)$') { $url = $Matches[1].Trim('"') }
    elseif (-not $url -and $line -match '^\s*DATABASE_URL=(.+)$') { $url = $Matches[1].Trim('"') }
  }
}
if (-not $url) { throw "DATABASE_URL belum diatur di .env" }
New-Item -ItemType Directory -Force $BackupDir | Out-Null
$file = Join-Path $BackupDir ("tms_{0}.dump" -f (Get-Date -Format "yyyy-MM-dd_HHmm"))
& "$PgBin\pg_dump.exe" --format=custom --no-owner --file=$file $url
if ($LASTEXITCODE -ne 0) { throw "pg_dump gagal" }
& "$PgBin\pg_restore.exe" --list $file | Out-Null
if ($LASTEXITCODE -ne 0) { throw "Arsip backup tidak dapat dibaca" }
Get-ChildItem $BackupDir -Filter "tms_*.dump" | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-$KeepDays) } | Remove-Item
Write-Output "$(Get-Date -Format s) backup OK: $file"
