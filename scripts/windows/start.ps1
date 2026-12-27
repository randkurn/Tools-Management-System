param([string]$InstallDir = 'C:\TMS')
. "$PSScriptRoot\common.ps1"
Assert-Admin
Start-TmsApp
if (-not (Wait-Health $null)) { Write-Warning 'Aplikasi hidup tetapi belum sehat. Jalankan status.ps1.' }
Start-TmsWeb
Write-Output 'Layanan TMS berjalan.'
