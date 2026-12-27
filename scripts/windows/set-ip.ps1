# Pakai saat IP server berubah, atau untuk memperbarui sertifikat server. CA di perangkat tetap berlaku.
param(
  [Parameter(Mandatory = $true)][string]$ServerIp,
  [string]$HostName = 'tools.local',
  [string]$InstallDir = 'C:\TMS'
)
. "$PSScriptRoot\common.ps1"
Assert-Admin
if (-not ($ServerIp -as [Net.IPAddress])) { throw 'ServerIp tidak valid' }
$p = Get-TmsPaths $InstallDir
Push-Location $p.Current
try { node scripts/windows/make-cert.mjs $p.Certs $HostName $ServerIp; Assert-LastExit 'Sertifikat' } finally { Pop-Location }
Restart-Service $WebService -Force
Write-Output "Alamat baru: https://$ServerIp"
