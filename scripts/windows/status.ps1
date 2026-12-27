# Ringkasan kesehatan server. Tidak menampilkan rahasia.
param([string]$InstallDir = 'C:\TMS')
. "$PSScriptRoot\common.ps1"
$p = Get-TmsPaths $InstallDir
Write-Output '== Layanan =='
Get-Service $AppService, $WebService, 'postgresql*' -ErrorAction SilentlyContinue | Format-Table Name, Status, StartType -AutoSize | Out-String
Write-Output '== Aplikasi =='
$h = Get-Health
if ($h) { $h | Format-List | Out-String } else { Write-Output 'TIDAK SEHAT: /api/health gagal (aplikasi mati atau database bermasalah)' }
Write-Output '== Backup terakhir =='
$b = Read-State $p 'backup'
if ($b) {
  $b | Format-List | Out-String
  if (-not $b.ok -or ((Get-Date) - [datetime]$b.time).TotalHours -gt 26) { Write-Warning 'Backup gagal atau lebih dari 26 jam!' }
  if ($b.mirrorOk -eq $false) { Write-Warning 'Salinan backup kedua gagal!' }
} else { Write-Warning 'Belum pernah backup' }
Write-Output '== Deploy terakhir =='
Read-State $p 'deploy' | Format-List | Out-String
Write-Output '== Server =='
if ($OnWindows) {
  $os = Get-CimInstance Win32_OperatingSystem
  Write-Output "Menyala sejak: $($os.LastBootUpTime)"
  Get-PSDrive -PSProvider FileSystem | Where-Object { $_.Used } | ForEach-Object { Write-Output ("Disk {0}: {1:N1} GB kosong" -f $_.Name, ($_.Free / 1GB)) }
  $crt = Join-Path $p.Certs 'tms.crt'
  if (Test-Path $crt) { Write-Output "Sertifikat berlaku sampai: $((New-Object Security.Cryptography.X509Certificates.X509Certificate2 $crt).NotAfter)" }
}
