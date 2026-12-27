# Wizard instalasi dari folder USB. Dipanggil INSTALL.bat.
param([string]$UsbDir = (Split-Path -Parent $PSScriptRoot))
. "$PSScriptRoot\common.ps1"
Assert-Admin
$zip = @(Get-ChildItem $UsbDir -Filter 'tms-v*.zip' | Sort-Object LastWriteTime -Descending)
if (-not $zip.Count) { throw "Paket tms-v*.zip tidak ada di $UsbDir" }
$zip = $zip[0].FullName
$hash = ((Get-Content "$zip.sha256" -Raw).Trim() -split '\s+')[0]
$nssm = Join-Path $UsbDir 'prasyarat\nssm.exe'
$nginx = Join-Path $UsbDir 'prasyarat\nginx'
foreach ($need in $nssm, (Join-Path $nginx 'nginx.exe')) { if (-not (Test-Path $need)) { throw "Belum ada: $need" } }

function Ask($Text, $Default) {
  $v = Read-Host "$Text [$Default]"
  if ($v) { return $v.Trim() }
  return $Default
}

$public = @(Get-NetConnectionProfile | Where-Object { $_.NetworkCategory -eq 'Public' })
foreach ($n in $public) {
  if ((Ask "Jaringan '$($n.Name)' berstatus Public. Ubah ke Private? (y/n, pastikan ini jaringan kantor)" 'n') -eq 'y') {
    Set-NetConnectionProfile -InterfaceIndex $n.InterfaceIndex -NetworkCategory Private
  }
}
$cards = @(Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway })
$guess = ''; if ($cards.Count) { $guess = @($cards[0].IPv4Address)[0].IPAddress }
Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -ne '127.0.0.1' } | ForEach-Object { Write-Host "  $($_.InterfaceAlias): $($_.IPAddress)" }
$ip = Ask 'IP server yang sudah dikunci IT' $guess
$hostName = Ask 'Hostname' 'tools.local'
$other = @(Get-PSDrive -PSProvider FileSystem | Where-Object { $_.Free -gt 1GB -and "$($_.Name):" -ne $env:SystemDrive })
$def = "$env:SystemDrive\TMS-backup"; if ($other.Count) { $def = "$($other[0].Name):\backup\tms" }
$backup = Ask 'Folder backup (utamakan disk lain)' $def

& "$PSScriptRoot\install.ps1" -Package $zip -Sha256 $hash -ServerIp $ip -HostName $hostName -NssmPath $nssm -NginxDir $nginx -BackupDir $backup
Write-Host "`nDi HP: buka http://$ip/ca.crt, pasang sertifikatnya, lalu buka https://$ip"
