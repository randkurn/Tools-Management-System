# Melepas layanan, tugas terjadwal, dan rule firewall. Database, foto, backup, dan konfigurasi TIDAK dihapus.
param([string]$InstallDir = 'C:\TMS')
. "$PSScriptRoot\common.ps1"
Assert-Admin
if ((Read-Host 'Ketik HAPUS LAYANAN untuk melanjutkan') -cne 'HAPUS LAYANAN') { throw 'Dibatalkan.' }
$nssm = Join-Path $InstallDir 'scripts\nssm.exe'
foreach ($s in $WebService, $AppService) {
  if (Get-Service $s -ErrorAction SilentlyContinue) { Stop-Service $s -Force; & $nssm remove $s confirm }
}
foreach ($t in 'TMS Backup', 'TMS Health Check') { Unregister-ScheduledTask -TaskName $t -Confirm:$false -ErrorAction SilentlyContinue }
foreach ($dir in [Environment]::GetFolderPath('CommonDesktopDirectory'), [Environment]::GetFolderPath('CommonPrograms')) {
  Remove-Item (Join-Path $dir 'TMS Server Manager.lnk'), (Join-Path $dir 'Buka Aplikasi TMS.url') -ErrorAction SilentlyContinue
}
Remove-Item 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\TMS' -ErrorAction SilentlyContinue
Remove-NetFirewallRule -DisplayName 'TMS Web (LAN)' -ErrorAction SilentlyContinue
Write-Output "Layanan dilepas. Data masih ada di $InstallDir, database tms_db, dan folder backup."
