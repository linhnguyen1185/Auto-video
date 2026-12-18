; Bản cập nhật Xưởng Reel: chỉ chép phần chương trình đè lên bản đã cài. Dựng bằng: packaging/cap-nhat.sh
Unicode true
!include "MUI2.nsh"

Name "Xưởng Reel - Cập nhật"
OutFile "${OUT}"
InstallDir "C:\XuongReel"
RequestExecutionLevel user
SetCompressor /SOLID lzma

!define MUI_DIRECTORYPAGE_TEXT_TOP "Chọn đúng thư mục đã cài Xưởng Reel. Nhớ đóng Xưởng Reel (cả cửa sổ đen) trước khi bấm Install."
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_TEXT "Mở Xưởng Reel ngay"
!define MUI_FINISHPAGE_RUN_FUNCTION Launch
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_LANGUAGE "Vietnamese"

Function .onVerifyInstDir
  IfFileExists "$INSTDIR\python\python.exe" +2
    Abort
FunctionEnd

Function .onInit
  IfFileExists "$INSTDIR\python\python.exe" done
    MessageBox MB_ICONEXCLAMATION "Chưa thấy Xưởng Reel ở C:\XuongReel. Ở bước sau hãy chọn thư mục đã cài. Máy chưa từng cài thì cần bộ cài đầy đủ."
  done:
FunctionEnd

Function Launch
  SetOutPath "$INSTDIR\app"
  Exec '"$INSTDIR\python\python.exe" -X utf8 "$INSTDIR\app\server.py" --open'
FunctionEnd

Section
  SetOutPath "$INSTDIR\app"
  File "${STAGE}/app/server.py"
  File "${STAGE}/app/lam_dep.py"
  RMDir /r "$INSTDIR\app\web"
  SetOutPath "$INSTDIR\app\web"
  File "${STAGE}/app/web/*.*"
  SetOutPath "$INSTDIR"
  File "${STAGE}/HUONG-DAN-WINDOWS.txt"
SectionEnd
