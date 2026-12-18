; Bộ cài Xưởng Reel cho Windows 64-bit. Dựng bằng: packaging/dong-goi.sh
Unicode true
!include "MUI2.nsh"
!include "x64.nsh"

Name "Xưởng Reel"
OutFile "${OUT}"
InstallDir "C:\XuongReel"          ; đường dẫn ngắn, không dấu: thư viện nhận diện đọc được
RequestExecutionLevel user
SetCompressor /SOLID lzma

!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_TEXT "Mở Xưởng Reel ngay"
!define MUI_FINISHPAGE_RUN_FUNCTION Launch
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Vietnamese"

!define UNKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\XuongReel"
!define ARGS '-X utf8 "$INSTDIR\app\server.py" --open'

Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "Xưởng Reel cần Windows 64-bit."
    Abort
  ${EndIf}
FunctionEnd

Function Launch
  SetOutPath "$INSTDIR\app"
  Exec '"$INSTDIR\python\python.exe" ${ARGS}'
FunctionEnd

Section
  SetOutPath "$INSTDIR"
  File /r "${STAGE}/*.*"
  SetOutPath "$INSTDIR\app"
  CreateShortcut "$DESKTOP\Xưởng Reel.lnk" "$INSTDIR\python\python.exe" '${ARGS}'
  CreateDirectory "$SMPROGRAMS\Xưởng Reel"
  CreateShortcut "$SMPROGRAMS\Xưởng Reel\Xưởng Reel.lnk" "$INSTDIR\python\python.exe" '${ARGS}'
  CreateDirectory "$INSTDIR\app\xuat"
  CreateShortcut "$SMPROGRAMS\Xưởng Reel\Video đã xuất.lnk" "$INSTDIR\app\xuat"
  CreateShortcut "$SMPROGRAMS\Xưởng Reel\Gỡ cài đặt.lnk" "$INSTDIR\go-cai-dat.exe"
  WriteUninstaller "$INSTDIR\go-cai-dat.exe"
  WriteRegStr HKCU "${UNKEY}" "DisplayName" "Xưởng Reel"
  WriteRegStr HKCU "${UNKEY}" "UninstallString" '"$INSTDIR\go-cai-dat.exe"'

  ; bộ thư viện C++ của Microsoft: đa số máy có sẵn, thiếu thì chỉ chỗ tải chính thức
  ${DisableX64FSRedirection}
  IfFileExists "$SYSDIR\msvcp140.dll" vc_ok
    MessageBox MB_YESNO|MB_ICONEXCLAMATION "Máy chưa có Microsoft Visual C++ Redistributable, thiếu nó thì không tạo phụ đề được.$\n$\nMở trang tải chính thức của Microsoft?" /SD IDNO IDNO vc_ok
    ExecShell "open" "https://aka.ms/vs/17/release/vc_redist.x64.exe"
  vc_ok:
  ${EnableX64FSRedirection}
SectionEnd

Section "Uninstall"
  ; giữ lại video đã xuất
  RMDir /r "$INSTDIR\python"
  RMDir /r "$INSTDIR\app\web"
  RMDir /r "$INSTDIR\app\remotion"
  RMDir /r "$INSTDIR\node"
  RMDir /r "$INSTDIR\chrome"
  RMDir /r "$INSTDIR\app\ffmpeg"
  RMDir /r "$INSTDIR\app\du-lieu"
  Delete "$INSTDIR\app\server.py"
  Delete "$INSTDIR\app\lam_dep.py"
  RMDir "$INSTDIR\app\xuat"
  RMDir "$INSTDIR\app"
  Delete "$INSTDIR\HUONG-DAN-WINDOWS.txt"
  Delete "$INSTDIR\go-cai-dat.exe"
  RMDir "$INSTDIR"
  Delete "$DESKTOP\Xưởng Reel.lnk"
  RMDir /r "$SMPROGRAMS\Xưởng Reel"
  DeleteRegKey HKCU "${UNKEY}"
SectionEnd
