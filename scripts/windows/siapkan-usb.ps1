# Dijalankan di laptop developer (Windows, butuh internet). Menyiapkan folder untuk disalin ke flashdisk.
param([string]$Version = 'v1.1.0', [string]$OutDir = 'usb')
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
& "$PSScriptRoot\make-release.ps1" -Tag $Version -Offline
$out = Join-Path $root $OutDir
New-Item -ItemType Directory -Force "$out\scripts", "$out\prasyarat" | Out-Null
Copy-Item (Join-Path $root "releases\tms-$Version.zip*") $out -Force
Copy-Item "$PSScriptRoot\*.ps1" "$out\scripts" -Force
Copy-Item "$PSScriptRoot\INSTALL.bat" $out -Force
Copy-Item (Join-Path $root 'docs\INSTALASI_SATU_HARI.md'), (Join-Path $root 'docs\TROUBLESHOOTING.md'), (Join-Path $root 'docs\PT_INSTALLATION_CHECKLIST.md') $out -Force
Write-Output @"
Folder siap: $out
Isi $out\prasyarat secara manual dari situs resmi:
  - installer Node.js LTS x64 (.msi), major yang sama dengan laptop ini ($(node -v))
  - installer PostgreSQL x64
  - nginx for Windows: ekstrak sehingga ada prasyarat\nginx\nginx.exe
  - NSSM: salin win64\nssm.exe ke prasyarat\nssm.exe
"@
