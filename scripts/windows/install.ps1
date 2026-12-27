# Instalasi pertama. Aman diulang bila gagal di tengah (database dan .env yang sudah dibuat dipakai lagi).
# NSSM dan Nginx for Windows diunduh teknisi dari situs resminya; skrip ini tidak mengunduh program.
param(
  [Parameter(Mandatory = $true)][string]$Package,
  [Parameter(Mandatory = $true)][string]$Sha256,
  [Parameter(Mandatory = $true)][string]$ServerIp,
  [Parameter(Mandatory = $true)][string]$NssmPath,
  [Parameter(Mandatory = $true)][string]$NginxDir,
  [Parameter(Mandatory = $true)][string]$BackupDir,
  [string]$HostName = 'tools.local',
  [string]$InstallDir = 'C:\TMS',
  [string]$BackupMirrorDir = '',
  [string]$PgBin,
  [string]$PgSuperUser = 'postgres',
  [int]$PgPort = 5432,
  [switch]$SkipAdmin,
  [int]$MinFreeGB = 20
)
. "$PSScriptRoot\common.ps1"
Assert-Admin
if ($HostName -notmatch '^[A-Za-z0-9.-]+$') { throw 'Hostname tidak valid' }
if (-not ($ServerIp -as [Net.IPAddress])) { throw 'ServerIp tidak valid' }
& "$PSScriptRoot\preflight.ps1" -InstallDir $InstallDir -PgBin $PgBin -NssmPath $NssmPath -NginxDir $NginxDir -BackupDir $BackupDir -MinFreeGB $MinFreeGB
if ($LASTEXITCODE -ne 0) { throw 'Preflight gagal. Perbaiki item GAGAL lalu ulangi.' }
if (-not $PgBin) { $PgBin = Find-PgBin }
if (Get-Service $AppService -ErrorAction SilentlyContinue) { throw 'Sudah terpasang. Pakai update.ps1.' }
if ((Get-FileHash $Package -Algorithm SHA256).Hash -ne $Sha256.Trim()) { throw 'Hash paket tidak cocok.' }

$p = Get-TmsPaths $InstallDir
New-Item -ItemType Directory -Force $p.Releases, $p.Config, $p.Photos, $p.Archive, $p.Certs, $p.Logs, $p.State, $BackupDir | Out-Null
Start-Transcript -Path (Join-Path $p.Logs "install_$(Get-Date -Format 'yyyyMMdd_HHmmss').log") | Out-Null
try {
  $tmp = Join-Path $p.Releases '_incoming'
  if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
  Expand-Archive $Package -DestinationPath $tmp
  $version = (Get-Content (Join-Path $tmp 'RELEASE') -Raw).Trim()
  if ($version -notmatch '^v\d+\.\d+\.\d+$') { throw 'Nomor rilis tidak valid' }
  $release = Join-Path $p.Releases $version
  if (Test-Path $release) { Remove-Item $release -Recurse -Force }
  Move-Item $tmp $release
  Build-Release $release

  function New-Secret {
    $b = New-Object byte[] 32
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
    return (($b | ForEach-Object { $_.ToString('x2') }) -join '')
  }

  if (-not (Test-Path $p.Env)) {
    $psql = Get-PgTool $PgBin 'psql'
    $ownerPw = New-Secret; $appPw = New-Secret
    if ($env:TMS_PG_SUPER_PASSWORD) { $env:PGPASSWORD = $env:TMS_PG_SUPER_PASSWORD }
    else {
      $sec = Read-Host "Password user PostgreSQL '$PgSuperUser'" -AsSecureString
      $env:PGPASSWORD = (New-Object Net.NetworkCredential('', $sec)).Password
    }
    try {
      $a = @('-h', '127.0.0.1', '-p', "$PgPort", '-U', $PgSuperUser, '-v', 'ON_ERROR_STOP=1', '-q')
      $found = "select 1 from pg_database where datname='tms_db' union all select 1 from pg_roles where rolname in ('tms_owner','tms_app')" | & $psql @a -d postgres -tA
      Assert-LastExit 'Koneksi PostgreSQL'
      if ($found) { throw 'Database tms_db atau role tms_owner/tms_app sudah ada. Tidak disentuh. Lihat docs/WINDOWS_SERVER_DEPLOYMENT.md.' }
      @(
        "CREATE ROLE tms_owner LOGIN PASSWORD '$ownerPw';",
        "CREATE ROLE tms_app LOGIN PASSWORD '$appPw';",
        'CREATE DATABASE tms_db OWNER tms_owner;',
        'REVOKE CONNECT ON DATABASE tms_db FROM PUBLIC;',
        'GRANT CONNECT ON DATABASE tms_db TO tms_app;'
      ) | & $psql @a -d postgres; Assert-LastExit 'Membuat database'
      'ALTER SCHEMA public OWNER TO tms_owner;' | & $psql @a -d tms_db; Assert-LastExit 'Mengatur schema'
    } finally { Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue }

    $fwd = { param($s) $s.Replace('\', '/') }
    $lines = @(
      'NODE_ENV=production', 'HOST=127.0.0.1', 'PORT=3000', 'TZ=UTC',
      "DATABASE_URL=postgres://tms_app:$appPw@127.0.0.1:$PgPort/tms_db",
      "MIGRATION_DATABASE_URL=postgres://tms_owner:$ownerPw@127.0.0.1:$PgPort/tms_db",
      'DB_APP_ROLE=tms_app', "SESSION_SECRET=$(New-Secret)", 'SESSION_IDLE_MINUTES=30',
      'COOKIE_SECURE=true', 'TRUST_PROXY=true', "APP_BASE_URL=https://$HostName",
      'EMAIL_TRANSPORT=disabled', 'SMTP_HOST=', 'SMTP_PORT=587', 'SMTP_USER=', 'SMTP_PASS=',
      "PHOTO_DIR=$(& $fwd $p.Photos)", "PHOTO_ARCHIVE_DIR=$(& $fwd $p.Archive)",
      "BACKUP_DIR=$(& $fwd $BackupDir)", "BACKUP_MIRROR_DIR=$(& $fwd $BackupMirrorDir)", 'BACKUP_KEEP_DAYS=30'
    )
    Write-Utf8 $p.Env (($lines -join "`n") + "`n")
    # Batasi sebelum ada data lain
    icacls $p.Config /inheritance:r /grant '*S-1-5-32-544:(OI)(CI)F' '*S-1-5-18:(OI)(CI)F' '*S-1-5-19:(OI)(CI)R' | Out-Null
  }

  $env:TMS_ENV_FILE = $p.Env; $env:NODE_ENV = 'production'
  Push-Location $release
  try {
    Invoke-Migrate
    node scripts/seed.mjs base; Assert-LastExit 'Seed dasar'
    if (-not $SkipAdmin) {
      Write-Host '--- Buat akun Admin pertama (saat mengulang instalasi pakai -SkipAdmin) ---'
      node scripts/create-admin.mjs; Assert-LastExit 'create-admin'
    }
    node scripts/windows/make-cert.mjs $p.Certs $HostName $ServerIp; Assert-LastExit 'Sertifikat'
  } finally { Pop-Location; Remove-Item Env:TMS_ENV_FILE, Env:NODE_ENV }
  Set-CurrentRelease $p $release

  # Salin skrip operasional ke lokasi tetap
  $bin = Join-Path $InstallDir 'scripts'
  New-Item -ItemType Directory -Force $bin | Out-Null
  Copy-Item "$PSScriptRoot\*.ps1" $bin -Force

  $nginxHome = Join-Path $InstallDir 'nginx'
  New-Item -ItemType Directory -Force $nginxHome | Out-Null
  Copy-Item (Join-Path $NginxDir '*') $nginxHome -Recurse -Force
  New-Item -ItemType Directory -Force (Join-Path $nginxHome 'logs'), (Join-Path $nginxHome 'temp') | Out-Null
  $conf = Get-Content (Join-Path $release 'deploy\nginx\tms.windows.conf') -Raw
  $map = @{ '{{LOGS}}' = $p.Logs; '{{HOST}}' = "$HostName $ServerIp"; '{{CERTS}}' = $p.Certs; '{{ROOT}}' = $p.Current }
  foreach ($k in $map.Keys) { $conf = $conf.Replace($k, $map[$k].Replace('\', '/')) }
  Write-Utf8 (Join-Path $nginxHome 'conf\tms.conf') $conf
  & (Join-Path $nginxHome 'nginx.exe') -t -p "$($nginxHome.Replace('\','/'))/" -c conf/tms.conf; Assert-LastExit 'Konfigurasi Nginx'

  # Layanan berjalan sebagai LocalService: baca aplikasi, tulis hanya data dan log
  icacls $InstallDir /inheritance:r /grant '*S-1-5-32-544:(OI)(CI)F' '*S-1-5-18:(OI)(CI)F' '*S-1-5-19:(OI)(CI)RX' | Out-Null
  foreach ($d in (Join-Path $InstallDir 'data'), $p.Logs, (Join-Path $nginxHome 'logs'), (Join-Path $nginxHome 'temp')) {
    icacls $d /grant '*S-1-5-19:(OI)(CI)M' | Out-Null
  }
  icacls (Join-Path $p.Certs 'ca.key') /inheritance:r /grant '*S-1-5-32-544:F' '*S-1-5-18:F' | Out-Null

  $nssm = Join-Path $bin 'nssm.exe'
  Copy-Item $NssmPath $nssm -Force
  $node = (Get-Command node).Source
  $pg = @(Get-Service 'postgresql*')[0].Name
  function Add-Service($Name, $Exe, $Dir, $Log, [string[]]$Params) {
    & $nssm install $Name $Exe; Assert-LastExit "nssm install $Name"
    & $nssm set $Name AppParameters @Params
    & $nssm set $Name AppDirectory $Dir
    & $nssm set $Name Start SERVICE_AUTO_START
    & $nssm set $Name ObjectName 'NT AUTHORITY\LocalService'
    & $nssm set $Name AppStdout (Join-Path $p.Logs "$Log.log")
    & $nssm set $Name AppStderr (Join-Path $p.Logs "$Log.error.log")
    & $nssm set $Name AppRotateFiles 1
    & $nssm set $Name AppRotateOnline 1
    & $nssm set $Name AppRotateBytes 10485760
    & $nssm set $Name AppExit Default Restart
    & $nssm set $Name AppRestartDelay 5000
    sc.exe failure $Name reset= 86400 actions= restart/5000/restart/10000/restart/60000 | Out-Null
  }
  Add-Service $AppService $node $p.Current 'app' @('backend\src\server.js')
  & $nssm set $AppService AppEnvironmentExtra 'NODE_ENV=production' 'TZ=UTC' "TMS_ENV_FILE=$($p.Env)"
  & $nssm set $AppService DependOnService $pg
  Add-Service $WebService (Join-Path $nginxHome 'nginx.exe') $nginxHome 'nginx' @('-p', "$($nginxHome.Replace('\','/'))/", '-c', 'conf/tms.conf')
  Set-Service $pg -StartupType Automatic

  New-NetFirewallRule -DisplayName 'TMS Web (LAN)' -Direction Inbound -Action Allow -Protocol TCP -LocalPort 80, 443 -Profile Domain, Private -RemoteAddress LocalSubnet | Out-Null

  $ps = 'powershell.exe'
  $who = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -RunLevel Highest
  $act = New-ScheduledTaskAction -Execute $ps -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$bin\backup.ps1`" -InstallDir `"$InstallDir`""
  $set = New-ScheduledTaskSettingsSet -StartWhenAvailable
  Register-ScheduledTask -TaskName 'TMS Backup' -Action $act -Trigger (New-ScheduledTaskTrigger -Daily -At '12:00') -Principal $who -Settings $set -Force | Out-Null
  $act = New-ScheduledTaskAction -Execute $ps -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$bin\health-check.ps1`" -InstallDir `"$InstallDir`" -Restart"
  $trg = New-ScheduledTaskTrigger -Once -At (Get-Date) -RepetitionInterval (New-TimeSpan -Minutes 5) -RepetitionDuration (New-TimeSpan -Days 3650)
  Register-ScheduledTask -TaskName 'TMS Health Check' -Action $act -Trigger $trg -Principal $who -Force | Out-Null

  $shell = New-Object -ComObject WScript.Shell
  foreach ($dir in [Environment]::GetFolderPath('CommonDesktopDirectory'), [Environment]::GetFolderPath('CommonPrograms')) {
    $lnk = $shell.CreateShortcut((Join-Path $dir 'TMS Server Manager.lnk'))
    $lnk.TargetPath = "$PSHOME\powershell.exe"
    $lnk.Arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$bin\manager.ps1`" -InstallDir `"$InstallDir`""
    $lnk.IconLocation = "$env:SystemRoot\System32\imageres.dll,109"
    $lnk.Save()
    Write-Utf8 (Join-Path $dir 'Buka Aplikasi TMS.url') "[InternetShortcut]`r`nURL=https://$ServerIp`r`n"
  }

  # Muncul di "Apps" / "Programs and Features"
  $key = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\TMS'
  New-Item $key -Force | Out-Null
  Set-ItemProperty $key DisplayName 'Tool Management System'
  Set-ItemProperty $key DisplayVersion $version.TrimStart('v')
  Set-ItemProperty $key Publisher 'randkurn'
  Set-ItemProperty $key InstallLocation $InstallDir
  Set-ItemProperty $key UninstallString "powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$bin\uninstall.ps1`" -InstallDir `"$InstallDir`""

  Start-TmsApp
  if (-not (Wait-Health $version)) { throw "Aplikasi tidak sehat. Cek $($p.Logs)\app.error.log" }
  Start-TmsWeb
  Save-State $p 'deploy' @{ ok = $true; version = $version }
  & "$bin\backup.ps1" -InstallDir $InstallDir -PgBin $PgBin
  Write-Host "`nTERPASANG: $version"
  Write-Host "Alamat   : https://$ServerIp  atau  https://$HostName (perlu DNS/hosts)"
  Write-Host "Pasang $($p.Certs)\ca.crt di setiap HP dan PC. Simpan salinan ca.key di media offline."
} finally {
  Stop-Transcript | Out-Null
}
