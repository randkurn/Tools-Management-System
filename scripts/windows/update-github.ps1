# Mengambil rilis terbaru dari GitHub (repo publik, tanpa token), konfirmasi, lalu update.ps1.
param([string]$InstallDir = 'C:\TMS', [string]$Repo = 'randkurn/Tools-Management-System')
. "$PSScriptRoot\common.ps1"
Assert-Admin
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$p = Get-TmsPaths $InstallDir
$head = @{ 'User-Agent' = 'TMS-Manager'; Accept = 'application/vnd.github+json' }
try { $rel = Invoke-RestMethod "https://api.github.com/repos/$Repo/releases/latest" -Headers $head -TimeoutSec 30 }
catch { throw "Tidak bisa membaca rilis GitHub (belum ada rilis, internet mati, atau batas akses): $($_.Exception.Message)" }
$asset = @($rel.assets | Where-Object { $_.name -match '^tms-v\d+\.\d+\.\d+\.zip$' })[0]
if (-not $asset) { throw "Rilis $($rel.tag_name) tidak berisi file tms-vX.Y.Z.zip" }
if ("$($asset.digest)" -notmatch '^sha256:([0-9a-f]{64})$') { throw 'GitHub tidak memberikan SHA256 untuk file ini. Update dibatalkan.' }
$hash = $Matches[1]
$health = Get-Health
if ($health -and $health.version -eq $rel.tag_name) { Write-Output "Sudah versi terbaru: $($health.version)"; return }
Write-Host "Terpasang : $($health.version)`nTersedia  : $($rel.tag_name) ($($rel.published_at))`n`n$($rel.body)`n"
if ((Read-Host 'Aplikasi akan berhenti beberapa menit. Ketik PASANG untuk melanjutkan') -cne 'PASANG') { throw 'Dibatalkan.' }
$dir = Join-Path $p.State 'download'
New-Item -ItemType Directory -Force $dir | Out-Null
$zip = Join-Path $dir $asset.name
$ProgressPreference = 'SilentlyContinue'
Invoke-WebRequest $asset.browser_download_url -OutFile $zip -UseBasicParsing
& "$PSScriptRoot\update.ps1" -Package $zip -Sha256 $hash -InstallDir $InstallDir
