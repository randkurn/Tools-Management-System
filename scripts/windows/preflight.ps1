# Pemeriksaan sebelum instalasi. Tidak mengubah apa pun. Exit 1 bila ada GAGAL.
param([string]$InstallDir = 'C:\TMS', [string]$PgBin, [string]$NssmPath, [string]$NginxDir, [string]$BackupDir, [int]$MinFreeGB = 20)
. "$PSScriptRoot\common.ps1"
$script:failed = 0
function Check($Ok, $Name, $Detail, [switch]$WarnOnly) {
  $tag = 'OK    '
  if (-not $Ok) { if ($WarnOnly) { $tag = 'PERIKSA' } else { $tag = 'GAGAL '; $script:failed++ } }
  Write-Host ("[{0}] {1}: {2}" -f $tag, $Name, $Detail)
}
if (-not $OnWindows) { throw 'Skrip ini hanya untuk Windows.' }
try { Assert-Admin; Check $true 'Administrator' 'ya' } catch { Check $false 'Administrator' $_.Exception.Message }
$os = Get-CimInstance Win32_OperatingSystem
$build = [int]$os.BuildNumber
Check ($build -ge 17763) 'Windows' "$($os.Caption) build $build (minimal Server 2019 / Windows 10 1809)"
if ($os.ProductType -eq 1) { Check $false 'Edisi' 'Windows desktop: atur Windows Update (jam aktif) dan matikan sleep' -WarnOnly }
Check ([Environment]::Is64BitOperatingSystem) 'Arsitektur' "$($os.OSArchitecture)"
Check ($PSVersionTable.PSVersion.Major -ge 5) 'PowerShell' "$($PSVersionTable.PSVersion)"
Check ($InstallDir -notmatch '\s') 'Folder instalasi' "$InstallDir (tanpa spasi)"
$node = Get-Command node -ErrorAction SilentlyContinue
if ($node) {
  $v = (node -v).TrimStart('v'); Check ([int]($v.Split('.')[0]) -ge 20) 'Node.js' "$v di $($node.Source)"
  Check ($node.Source -notlike "$env:USERPROFILE*") 'Lokasi Node.js' 'harus terpasang untuk semua user, bukan di profil user'
} else { Check $false 'Node.js' 'tidak ditemukan' }
if (-not $PgBin) { $PgBin = Find-PgBin }
try { $psql = Get-PgTool $PgBin 'psql'; $pv = (& $psql --version); Check ($pv -match '\s(1[3-9]|[2-9]\d)(\.|$)') 'PostgreSQL' $pv } catch { Check $false 'PostgreSQL' $_.Exception.Message }
$pgSvc = @(Get-Service 'postgresql*' -ErrorAction SilentlyContinue)
Check ($pgSvc.Count -eq 1) 'Service PostgreSQL' (($pgSvc | ForEach-Object { "$($_.Name) ($($_.Status))" }) -join ', ')
$drive = (Split-Path -Qualifier $InstallDir).TrimEnd(':')
$free = [math]::Round((Get-PSDrive $drive).Free / 1GB, 1)
Check ($free -ge $MinFreeGB) 'Ruang disk' "$free GB kosong di ${drive}: (minimal $MinFreeGB GB)"
$ram = [math]::Round($os.TotalVisibleMemorySize / 1MB, 1)
Check ($ram -ge 3.5) 'RAM' "$ram GB" -WarnOnly
foreach ($port in 80, 443, 3000) {
  $c = @(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)
  $owner = ''; if ($c.Count) { $owner = "dipakai $((Get-Process -Id $c[0].OwningProcess -ErrorAction SilentlyContinue).ProcessName) (IIS sering memakai port 80)" } else { $owner = 'bebas' }
  Check (-not $c.Count) "Port $port" $owner
}
if ($NssmPath) { Check (Test-Path $NssmPath) 'NSSM' $NssmPath } else { Check $false 'NSSM' 'isi -NssmPath' }
if ($NginxDir) { Check (Test-Path (Join-Path $NginxDir 'nginx.exe')) 'Nginx' $NginxDir } else { Check $false 'Nginx' 'isi -NginxDir' }
if ($BackupDir) {
  $q = Split-Path -Qualifier $BackupDir
  Check ([bool]$q -and (Test-Path "$q\")) 'Drive backup' $BackupDir
  Check ($q -ne (Split-Path -Qualifier $InstallDir)) 'Disk backup terpisah' 'beda huruf drive belum tentu beda disk fisik, cek di Disk Management' -WarnOnly
} else { Check $false 'Folder backup' 'isi -BackupDir' }
Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -or $_.IPv4Address } | ForEach-Object {
  Write-Host "[INFO  ] Jaringan $($_.InterfaceAlias): $($_.IPv4Address.IPAddress)"
}
$public = @(Get-NetConnectionProfile -ErrorAction SilentlyContinue | Where-Object { $_.NetworkCategory -eq 'Public' })
Check (-not $public.Count) 'Profil jaringan' 'harus Private atau Domain (rule firewall tidak berlaku di Public)' -WarnOnly
Write-Host "Selesai. Gagal: $script:failed"
if ($script:failed) { exit 1 }
exit 0
