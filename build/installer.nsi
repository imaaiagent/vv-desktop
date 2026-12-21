; vv desktop installer (built with makensis, no wine needed)
Unicode true
SetCompressor /SOLID lzma
!include "MUI2.nsh"
!include "FileFunc.nsh"

!ifndef VERSION
  !define VERSION "1.0.0"
!endif
!define APPNAME "vv"
!define APPID "xyz.vvagents.desktop"
!define UNINSTKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPID}"

Name "${APPNAME}"
OutFile "..\dist\vv-Setup-${VERSION}.exe"
InstallDir "$LOCALAPPDATA\Programs\vv"
RequestExecutionLevel user
BrandingText "vvagents.xyz"
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "vv"
VIAddVersionKey "FileDescription" "vv installer"
VIAddVersionKey "CompanyName" "vv"
VIAddVersionKey "LegalCopyright" "vv"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"

!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_RUN "$INSTDIR\vv.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Start vv now"
!define MUI_WELCOMEPAGE_TITLE "Put your agent on your desktop"
!define MUI_WELCOMEPAGE_TEXT "This installs vv on this computer. It takes about a minute.$\r$\n$\r$\nAfter it starts, sign in with your vv account and pick one of your agents."
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Section "Install"
  ; close a running copy so files can be replaced
  nsExec::Exec 'taskkill /F /IM vv.exe'
  Sleep 600
  SetOutPath "$INSTDIR"
  RMDir /r "$INSTDIR\resources"
  File /r "..\dist\win-unpacked\*.*"
  WriteUninstaller "$INSTDIR\Uninstall vv.exe"

  CreateShortCut "$SMPROGRAMS\vv.lnk" "$INSTDIR\vv.exe" "" "$INSTDIR\vv.exe" 0
  CreateShortCut "$DESKTOP\vv.lnk" "$INSTDIR\vv.exe" "" "$INSTDIR\vv.exe" 0

  WriteRegStr HKCU "${UNINSTKEY}" "DisplayName" "vv"
  WriteRegStr HKCU "${UNINSTKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNINSTKEY}" "Publisher" "vv"
  WriteRegStr HKCU "${UNINSTKEY}" "URLInfoAbout" "https://vvagents.xyz"
  WriteRegStr HKCU "${UNINSTKEY}" "DisplayIcon" "$INSTDIR\vv.exe"
  WriteRegStr HKCU "${UNINSTKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNINSTKEY}" "UninstallString" '"$INSTDIR\Uninstall vv.exe"'
  WriteRegDWORD HKCU "${UNINSTKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINSTKEY}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  WriteRegDWORD HKCU "${UNINSTKEY}" "EstimatedSize" $0
SectionEnd

Section "Uninstall"
  nsExec::Exec 'taskkill /F /IM vv.exe'
  Sleep 600
  Delete "$SMPROGRAMS\vv.lnk"
  Delete "$DESKTOP\vv.lnk"
  DeleteRegKey HKCU "${UNINSTKEY}"
  ; "Start with Windows" entry, if it was turned on
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "${APPID}"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "electron.app.vv"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "vv"
  RMDir /r "$INSTDIR"
  ; settings and sign-in live in %APPDATA%\vv
  RMDir /r "$APPDATA\vv"
SectionEnd
