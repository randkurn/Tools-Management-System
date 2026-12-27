# Fungsi bersama. Kompatibel Windows PowerShell 5.1. Jaga file ini tetap ASCII.
$ErrorActionPreference = 'Stop'
$AppService = 'tms-app'
$WebService = 'tms-nginx'
$OnWindows = ($env:OS -eq 'Windows_NT')

function Assert-Admin {
  if (-not $OnWindows) { return }
  $p = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
  if (-not $p.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) { throw 'Jalankan PowerShell sebagai Administrator.' }
}

function Write-Utf8($Path, $Text) {
  # Tanpa BOM: Nginx dan dotenv menolak atau salah membaca BOM
  [IO.File]::WriteAllText($Path, $Text, (New-Object Text.UTF8Encoding($false)))
}

function Get-TmsPaths($InstallDir) {
  $p = @{ Root = $InstallDir }
  $p.Releases = Join-Path $InstallDir 'releases'
  $p.Current = Join-Path $InstallDir 'current'
  $p.Config = Join-Path $InstallDir 'config'
  $p.Env = Join-Path $p.Config '.env'
  $p.Photos = Join-Path (Join-Path $InstallDir 'data') 'photos'
  $p.Archive = Join-Path (Join-Path $InstallDir 'data') 'photo-archive'
  $p.Certs = Join-Path $InstallDir 'certs'
  $p.Logs = Join-Path $InstallDir 'logs'
  $p.State = Join-Path $InstallDir 'state'
  return $p
}

function Read-DotEnv($Path) {
  if (-not (Test-Path $Path)) { throw "File konfigurasi tidak ditemukan: $Path" }
  $h = @{}
  foreach ($line in Get-Content $Path) {
    if ($line -match '^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$') { $h[$Matches[1]] = $Matches[2].Trim('"') }
  }
  return $h
}

function Get-PgTool($PgBin, $Name) {
  if ($PgBin) {
    foreach ($n in @("$Name.exe", $Name)) { $f = Join-Path $PgBin $n; if (Test-Path $f) { return $f } }
  }
  $c = Get-Command $Name -ErrorAction SilentlyContinue
  if ($c) { return $c.Source }
  throw "$Name tidak ditemukan. Isi parameter -PgBin."
}

function Find-PgBin {
  $base = "$env:ProgramFiles\PostgreSQL"
  if ($env:ProgramFiles -and (Test-Path $base)) {
    $v = Get-ChildItem $base -Directory | Where-Object { $_.Name -match '^\d+$' } | Sort-Object { [int]$_.Name } -Descending | Select-Object -First 1
    if ($v) { return (Join-Path $v.FullName 'bin') }
  }
  return ''
}

# Password dikirim lewat PGPASSWORD supaya tidak muncul di daftar proses
function Invoke-WithPg($Url, [scriptblock]$Block) {
  $u = [Uri]$Url
  $info = $u.UserInfo.Split(':', 2)
  $port = $u.Port; if ($port -le 0) { $port = 5432 }
  $env:PGPASSWORD = ''
  if ($info.Count -gt 1) { $env:PGPASSWORD = [Uri]::UnescapeDataString($info[1]) }
  $pgArgs = @('-h', $u.Host, '-p', "$port", '-U', [Uri]::UnescapeDataString($info[0]))
  $dbName = $u.AbsolutePath.TrimStart('/')
  try { & $Block $pgArgs $dbName } finally { Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue }
}

function Assert-LastExit($What) { if ($LASTEXITCODE -ne 0) { throw "$What gagal (exit $LASTEXITCODE)" } }

# Paket offline (make-release.ps1 -Offline) sudah berisi node_modules dan frontend hasil build
function Build-Release($Dir) {
  if ((Test-Path (Join-Path $Dir 'node_modules')) -and (Test-Path (Join-Path $Dir 'frontend/dist/index.html'))) {
    Write-Host 'Paket offline: npm ci dan build dilewati.'
    return
  }
  Push-Location $Dir
  try {
    npm ci --no-audit --no-fund; Assert-LastExit 'npm ci'
    npm run build; Assert-LastExit 'npm run build'
  } finally { Pop-Location }
}

# node dipanggil langsung: paket offline tidak membawa shim node_modules/.bin untuk Windows
function Invoke-Migrate {
  node node_modules/knex/bin/cli.js --knexfile backend/knexfile.js migrate:latest
  Assert-LastExit 'Migrasi'
}

function Get-TmsServices {
  if (-not (Get-Command Get-Service -ErrorAction SilentlyContinue)) { return @() }
  return @(Get-Service -Name $AppService, $WebService -ErrorAction SilentlyContinue)
}
function Start-TmsApp { Start-Service $AppService }
function Stop-TmsApp { Stop-Service $AppService -Force }
function Start-TmsWeb { Start-Service $WebService }
function Stop-TmsWeb { Stop-Service $WebService -Force }

function Get-Health {
  try { return Invoke-RestMethod -Uri 'http://127.0.0.1:3000/api/health' -TimeoutSec 5 } catch { return $null }
}

function Wait-Health($Version, $Seconds = 60) {
  $end = (Get-Date).AddSeconds($Seconds)
  do {
    $h = Get-Health
    if ($h -and $h.status -eq 'ok' -and (-not $Version -or $h.version -eq $Version)) { return $true }
    Start-Sleep -Seconds 2
  } while ((Get-Date) -lt $end)
  return $false
}

function Get-CurrentTarget($Paths) {
  if (-not (Test-Path $Paths.Current)) { return $null }
  return @((Get-Item $Paths.Current -Force).Target)[0]
}

function Set-CurrentRelease($Paths, $Target) {
  if (Test-Path $Paths.Current) { (Get-Item $Paths.Current -Force).Delete() }
  $type = 'SymbolicLink'; if ($OnWindows) { $type = 'Junction' }
  New-Item -ItemType $type -Path $Paths.Current -Target $Target | Out-Null
}

function Save-State($Paths, $Name, $Data) {
  New-Item -ItemType Directory -Force $Paths.State | Out-Null
  $Data.time = (Get-Date -Format s)
  Write-Utf8 (Join-Path $Paths.State "$Name.json") ($Data | ConvertTo-Json)
}

function Read-State($Paths, $Name) {
  $f = Join-Path $Paths.State "$Name.json"
  if (Test-Path $f) { return (Get-Content $f -Raw | ConvertFrom-Json) }
  return $null
}

# Menimpa isi database dengan dump. Aplikasi harus sudah berhenti.
function Restore-TmsDatabase($Url, $AppRole, $Dump, $PgBin) {
  $restore = Get-PgTool $PgBin 'pg_restore'
  $psql = Get-PgTool $PgBin 'psql'
  & $restore --list $Dump | Out-Null; Assert-LastExit 'Membaca file backup'
  Invoke-WithPg $Url {
    param($a, $dbName)
    # Schema dikosongkan supaya tabel dari migrasi yang lebih baru ikut hilang
    'SET client_min_messages = warning; DROP SCHEMA public CASCADE; CREATE SCHEMA public;' | & $psql @a -d $dbName -q -v ON_ERROR_STOP=1
    Assert-LastExit 'Mengosongkan schema'
    & $restore @a -d $dbName --no-owner --single-transaction --exit-on-error $Dump
    Assert-LastExit 'pg_restore'
    "GRANT USAGE ON SCHEMA public TO `"$AppRole`";" | & $psql @a -d $dbName -q -v ON_ERROR_STOP=1
    Assert-LastExit 'GRANT schema'
  }
}
