# Mengumpulkan status dan log ke satu zip untuk dikirim ke developer. .env tidak disertakan.
param([string]$InstallDir = 'C:\TMS', [string]$Out = "$env:USERPROFILE\Desktop")
. "$PSScriptRoot\common.ps1"
Assert-Admin
$p = Get-TmsPaths $InstallDir
$work = Join-Path ([IO.Path]::GetTempPath()) "tms-diag-$(Get-Date -Format 'yyyyMMdd_HHmmss')"
New-Item -ItemType Directory -Force $work | Out-Null
& "$PSScriptRoot\status.ps1" -InstallDir $InstallDir *>&1 | Out-File (Join-Path $work 'status.txt')
# Sensor URL database, password, token, dan email sebelum log keluar dari server
foreach ($f in Get-ChildItem $p.Logs -File -Filter *.log | Where-Object { $_.Name -notlike 'nginx-access*' -and $_.Name -notlike 'install_*' }) {
  Get-Content $f.FullName -Tail 500 | ForEach-Object {
    $_ -replace 'postgres(ql)?://[^\s"'']+', 'postgres://<disensor>' `
       -replace '(?i)(password|secret|token|pass)(["'']?\s*[=:]\s*)\S+', '$1$2<disensor>' `
       -replace '[\w.+-]+@[\w-]+\.[\w.-]+', '<email>'
  } | Set-Content (Join-Path $work $f.Name)
}
$zip = Join-Path $Out "$(Split-Path -Leaf $work).zip"
Compress-Archive "$work\*" $zip -Force
Remove-Item $work -Recurse -Force
Write-Output "Buka dulu isinya, lalu kirim: $zip"
