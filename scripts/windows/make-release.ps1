# Dijalankan di PC developer. Membungkus tag Git (atau HEAD bila tag belum ada) menjadi zip + SHA256.
# -Offline: sertakan node_modules dan hasil build, supaya server tidak butuh internet. Jalankan di Windows x64.
param([Parameter(Mandatory = $true)][string]$Tag, [string]$OutDir = 'releases', [switch]$Offline)
$ErrorActionPreference = 'Stop'
if ($Tag -notmatch '^v\d+\.\d+\.\d+$') { throw 'Format tag: v1.2.3' }
$root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$ref = $Tag
git -C $root rev-parse --verify --quiet "refs/tags/$Tag" | Out-Null
if ($LASTEXITCODE -ne 0) { $ref = 'HEAD'; Write-Warning "Tag $Tag belum ada, memakai commit HEAD." }
$out = New-Item -ItemType Directory -Force (Join-Path $root $OutDir)
$zip = Join-Path $out.FullName "tms-$Tag.zip"
if (Test-Path $zip) { Remove-Item $zip }
# git archive hanya mengambil file yang ter-commit, jadi .env dan data lokal tidak ikut
git -C $root archive --format=zip --add-virtual-file="RELEASE:$Tag" -o $zip $ref
if ($LASTEXITCODE -ne 0) { throw 'git archive gagal (butuh Git 2.38+)' }
if ($Offline) {
  $stage = Join-Path ([IO.Path]::GetTempPath()) "tms-stage-$PID"
  if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
  Expand-Archive $zip -DestinationPath $stage
  Push-Location $stage
  try {
    npm ci --no-audit --no-fund; if ($LASTEXITCODE -ne 0) { throw 'npm ci gagal' }
    npm run build; if ($LASTEXITCODE -ne 0) { throw 'npm run build gagal' }
    npm ci --omit=dev --no-audit --no-fund; if ($LASTEXITCODE -ne 0) { throw 'npm ci --omit=dev gagal' }
    # Link workspace menunjuk ke folder sementara; aplikasi tidak memakainya
    foreach ($l in 'node_modules/tms-backend', 'node_modules/tms-frontend') { if (Test-Path $l) { (Get-Item $l -Force).Delete() } }
  } finally { Pop-Location }
  Remove-Item $zip
  # tar bawaan Windows (bsdtar), bukan GNU tar dari Git
  & "$env:SystemRoot\System32\tar.exe" -a -cf $zip -C $stage .
  if ($LASTEXITCODE -ne 0) { throw 'Membuat zip gagal' }
  Remove-Item $stage -Recurse -Force
}
$hash = (Get-FileHash $zip -Algorithm SHA256).Hash
"$hash  tms-$Tag.zip" | Set-Content "$zip.sha256" -Encoding ASCII
Write-Output "Paket : $zip`nSHA256: $hash"
