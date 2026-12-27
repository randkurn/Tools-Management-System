param([string]$InstallDir = 'C:\TMS')
. "$PSScriptRoot\common.ps1"
Assert-Admin
Stop-TmsWeb
Stop-TmsApp
& "$PSScriptRoot\start.ps1" -InstallDir $InstallDir
