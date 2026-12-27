. "$PSScriptRoot\common.ps1"
Assert-Admin
Stop-TmsWeb
Stop-TmsApp
Write-Output 'Layanan TMS dihentikan. PostgreSQL tetap berjalan.'
