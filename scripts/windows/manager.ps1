# TMS Server Manager. GUI WinForms; -Menu untuk menu teks (Server Core). Server tetap jalan saat ditutup.
param([string]$InstallDir = 'C:\TMS', [switch]$Menu, [switch]$SelfTest)
. "$PSScriptRoot\common.ps1"
$p = Get-TmsPaths $InstallDir

if (-not $SelfTest) {
  try { Assert-Admin } catch {
    $extra = ''; if ($Menu) { $extra = ' -Menu' }
    Start-Process powershell.exe -Verb RunAs -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`" -InstallDir `"$InstallDir`"$extra"
    exit
  }
}

function Get-ServiceText($Name) {
  $s = @(Get-Service $Name -ErrorAction SilentlyContinue)[0]
  if (-not $s) { return 'tidak terpasang' }
  if ($s.Status -eq 'Running') { return 'BERJALAN' }
  return 'BERHENTI'
}

function Get-ServerIps {
  @(Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -notmatch '^(127\.|169\.254\.)' } | ForEach-Object IPAddress)
}

function Get-StatusText {
  $h = Get-Health
  $db = 'TIDAK BISA DIPERIKSA (aplikasi mati)'
  try { Invoke-WebRequest 'http://127.0.0.1:3000/api/health' -UseBasicParsing -TimeoutSec 3 | Out-Null; $db = 'TERHUBUNG' }
  catch { if ($_.Exception.Response) { $db = 'BERMASALAH' } }
  $b = Read-State $p 'backup'
  $backup = 'belum pernah'
  if ($b) { if ($b.ok) { $backup = "$($b.time)" } else { $backup = "GAGAL $($b.time)" } }
  $urls = @(Get-ServerIps | ForEach-Object { "https://$_" })
  @(
    "Aplikasi        : $(Get-ServiceText $AppService)   versi $($h.version)",
    "Web (Nginx)     : $(Get-ServiceText $WebService)",
    "PostgreSQL      : $(Get-ServiceText 'postgresql*')",
    "Database        : $db",
    "Backup terakhir : $backup",
    "Alamat aplikasi : $($urls -join '  ')"
  ) -join "`r`n"
}

function Get-AppUrl { $ip = @(Get-ServerIps)[0]; if (-not $ip) { $ip = '127.0.0.1' }; return "https://$ip" }

function Get-LogText {
  $out = foreach ($n in 'app.error.log', 'app.log', 'health.log') {
    $f = Join-Path $p.Logs $n
    "===== $n ====="
    if (Test-Path $f) { Get-Content $f -Tail 40 }
  }
  $out -join "`r`n"
}

function Get-ScriptArgs($Script, $Extra) { "-NoProfile -ExecutionPolicy Bypass -File `"$PSScriptRoot\$Script`" -InstallDir `"$InstallDir`" $Extra" }
# Update dan restore meminta konfirmasi ketik, jadi dibuka di jendela terlihat
function Start-Visible($Script, $Extra) { Start-Process powershell.exe -ArgumentList ('-NoExit ' + (Get-ScriptArgs $Script $Extra)) }

if ($Menu) {
  while ($true) {
    Clear-Host
    Write-Host "=== TMS SERVER MANAGER ===`n"
    Write-Host (Get-StatusText)
    Write-Host "`n 1 Start   2 Stop   3 Restart   4 Backup database   5 Backup file"
    Write-Host " 6 Update dari GitHub   7 Lihat log   8 Buka aplikasi   0 Keluar (Enter = muat ulang status)"
    try {
      switch (Read-Host 'Pilih') {
        '1' { & "$PSScriptRoot\start.ps1" -InstallDir $InstallDir }
        '2' { if ((Read-Host 'Pengguna akan terputus. Ketik YA') -eq 'YA') { & "$PSScriptRoot\stop.ps1" } }
        '3' { & "$PSScriptRoot\restart.ps1" -InstallDir $InstallDir }
        '4' { & "$PSScriptRoot\backup.ps1" -InstallDir $InstallDir -Only Database }
        '5' { & "$PSScriptRoot\backup.ps1" -InstallDir $InstallDir -Only Files }
        '6' { & "$PSScriptRoot\update-github.ps1" -InstallDir $InstallDir }
        '7' { Write-Host (Get-LogText) }
        '8' { Start-Process (Get-AppUrl) }
        '0' { exit }
        default { continue }
      }
    } catch { Write-Host "GAGAL: $($_.Exception.Message)" -ForegroundColor Red }
    Read-Host 'Tekan Enter'
  }
}

try { Add-Type -AssemblyName System.Windows.Forms, System.Drawing }
catch { & $PSCommandPath -InstallDir $InstallDir -Menu; exit }
[Windows.Forms.Application]::EnableVisualStyles()

$form = New-Object Windows.Forms.Form
$form.Text = 'TMS Server Manager'
$form.ClientSize = New-Object Drawing.Size(720, 560)
$form.StartPosition = 'CenterScreen'
$form.FormBorderStyle = 'FixedSingle'
$form.MaximizeBox = $false
$form.Font = New-Object Drawing.Font('Segoe UI', 10)

function Add-Box($Y, $Height) {
  $t = New-Object Windows.Forms.TextBox
  $t.Multiline = $true; $t.ReadOnly = $true; $t.ScrollBars = 'Vertical'
  $t.Font = New-Object Drawing.Font('Consolas', 9.5)
  $t.SetBounds(12, $Y, 696, $Height)
  $form.Controls.Add($t)
  return $t
}
$statusBox = Add-Box 12 120
$outBox = Add-Box 300 248

$script:proc = $null
$script:outFile = $null
$script:buttons = @()

function Show-Out($Text) { $outBox.Text = $Text; $outBox.SelectionStart = $outBox.TextLength; $outBox.ScrollToCaret() }

# Pekerjaan lama dijalankan di proses lain supaya jendela tidak macet
function Start-Task($Script, $Extra) {
  $script:outFile = [IO.Path]::GetTempFileName()
  $script:proc = Start-Process powershell.exe -ArgumentList (Get-ScriptArgs $Script $Extra) -WindowStyle Hidden -PassThru -RedirectStandardOutput $script:outFile -RedirectStandardError "$($script:outFile).err"
  $null = $script:proc.Handle
  foreach ($b in $script:buttons) { if ($b.Text -ne 'Keluar') { $b.Enabled = $false } }
  Show-Out 'Sedang dikerjakan...'
}

function Confirm-Action($Text) { [Windows.Forms.MessageBox]::Show($Text, 'Konfirmasi', 'YesNo', 'Warning') -eq 'Yes' }

function Select-File($Filter, $Dir) {
  $d = New-Object Windows.Forms.OpenFileDialog
  $d.Filter = $Filter
  if ($Dir -and (Test-Path $Dir)) { $d.InitialDirectory = $Dir }
  if ($d.ShowDialog() -eq 'OK') { return $d.FileName }
}

$actions = @(
  @('Start Server', { Start-Task 'start.ps1' '' }),
  @('Stop Server', { if (Confirm-Action 'Pengguna tidak bisa memakai aplikasi. Hentikan server?') { Start-Task 'stop.ps1' '' } }),
  @('Restart Server', { if (Confirm-Action 'Restart server sekarang?') { Start-Task 'restart.ps1' '' } }),
  @('Health Check', { $statusBox.Text = Get-StatusText; $h = Get-Health; if ($h -and $h.status -eq 'ok') { Show-Out 'SEHAT: aplikasi dan database normal.' } else { Show-Out 'BERMASALAH: tekan Lihat Log, atau Kirim Diagnosa ke developer.' } }),
  @('Buka Aplikasi', { Start-Process (Get-AppUrl) }),
  @('Salin Alamat', { [Windows.Forms.Clipboard]::SetText((Get-AppUrl)); Show-Out "Disalin: $(Get-AppUrl)" }),
  @('Backup Database', { Start-Task 'backup.ps1' '-Only Database' }),
  @('Backup File', { Start-Task 'backup.ps1' '-Only Files' }),
  @('Restore', {
      $cfg = Read-DotEnv $p.Env
      $f = Select-File 'Backup database (*.dump)|*.dump' $cfg['BACKUP_DIR']
      if ($f -and (Confirm-Action "Data sekarang akan ditimpa oleh $f. Lanjutkan?")) { Start-Visible 'restore.ps1' "-Dump `"$f`"" }
    }),
  @('Update GitHub', { if (Confirm-Action 'Periksa dan pasang rilis terbaru dari GitHub? Butuh internet.') { Start-Visible 'update-github.ps1' '' } }),
  @('Update dari File', {
      $f = Select-File 'Paket TMS (tms-v*.zip)|tms-v*.zip' $null
      if (-not $f) { return }
      if (-not (Test-Path "$f.sha256")) { Show-Out "File $f.sha256 tidak ada."; return }
      $hash = ((Get-Content "$f.sha256" -Raw).Trim() -split '\s+')[0]
      if (Confirm-Action "Pasang $f?") { Start-Visible 'update.ps1' "-Package `"$f`" -Sha256 $hash" }
    }),
  @('Lihat Log', { Show-Out (Get-LogText) }),
  @('Folder Log', { Start-Process explorer.exe $p.Logs }),
  @('Kirim Diagnosa', { Start-Task 'diagnostics.ps1' '' }),
  @('Keluar', { $form.Close() })
)
for ($i = 0; $i -lt $actions.Count; $i++) {
  $b = New-Object Windows.Forms.Button
  $b.Text = $actions[$i][0]
  $b.SetBounds(12 + ($i % 3) * 234, 142 + [math]::Floor($i / 3) * 31, 228, 29)
  $b.Add_Click($actions[$i][1])
  $form.Controls.Add($b)
  $script:buttons += $b
}

$timer = New-Object Windows.Forms.Timer
$timer.Interval = 1500
$script:ticks = 0
$timer.Add_Tick({
    $script:ticks++
    if ($script:proc -and $script:proc.HasExited) {
      $text = @(Get-Content $script:outFile, "$($script:outFile).err" -ErrorAction SilentlyContinue) -join "`r`n"
      $head = 'SELESAI'; if ($script:proc.ExitCode -ne 0) { $head = 'GAGAL' }
      Show-Out "$head`r`n$text"
      Remove-Item $script:outFile, "$($script:outFile).err" -ErrorAction SilentlyContinue
      $script:proc = $null
      foreach ($x in $script:buttons) { $x.Enabled = $true }
      $statusBox.Text = Get-StatusText
    } elseif ($script:ticks % 7 -eq 0) { $statusBox.Text = Get-StatusText }
  })

if ($SelfTest) { Write-Output (Get-StatusText); Write-Output "Tombol: $($script:buttons.Count)"; $form.Dispose(); exit 0 }
$form.Add_Shown({ $statusBox.Text = Get-StatusText; $timer.Start() })
[void]$form.ShowDialog()
$timer.Stop()
