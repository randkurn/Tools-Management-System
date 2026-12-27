; Dirakit oleh installer/build.mjs. Mengekstrak paket lalu menjalankan wizard setup.ps1.
Unicode true
!include "LogicLib.nsh"
Name "Tool Management System ${VERSION}"
OutFile "${OUTFILE}"
InstallDir "C:\TMS-Setup"
RequestExecutionLevel admin
ShowInstDetails show
Page instfiles

Section
  SetOutPath "$INSTDIR"
  File /r "${PAYLOAD}\*.*"
  ; Sysnative: installer 32-bit harus memanggil PowerShell 64-bit
  ExecWait '"$WINDIR\Sysnative\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy Bypass -File "$INSTDIR\scripts\setup.ps1" -UsbDir "$INSTDIR" -PrereqDir "$EXEDIR\prasyarat"' $0
  ${If} $0 != 0
    MessageBox MB_ICONSTOP "Instalasi belum selesai. Baca TROUBLESHOOTING.md di $INSTDIR, lalu jalankan lagi."
    Abort
  ${EndIf}
SectionEnd
