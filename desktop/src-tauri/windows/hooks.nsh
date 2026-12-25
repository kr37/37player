; PujaPlayer was "37 Player" (com.player37.app) up to shell 2.13.2 (renamed.rs).
; Tauri's installer keys everything on the product's name: the folder it
; installs into, its line in Windows' list of apps, its shortcuts. So this
; installer, run over a 37 Player (by hand, or as the app's own update), would
; leave 37 Player installed beside PujaPlayer, both opening the same libraries.
;
; After PujaPlayer is in place, 37 Player's own uninstaller is run silently.
; It removes the program, its shortcuts and its line in the list of apps, and
; nothing of the person's: the libraries are in their own folders, and the
; settings (%APPDATA%\com.player37.app, which PujaPlayer copies at its first
; start) are only deleted by an uninstall where the person ticks that box,
; which a silent one never does.
;
; Run as the app's update (/UPDATE), Tauri's installer makes no shortcuts,
; since an update keeps the ones it has; here they were 37 Player's and have
; just gone, so PujaPlayer's are made: the Start menu's always, the desktop's
; if 37 Player had one.
;
; Not covered: a 37 Player installed from the .msi (Windows' list holds it
; for all users, and removing it asks for an administrator). PujaPlayer's own
; .msi replaces it (the same upgrade code, tauri.conf.json).
!macro NSIS_HOOK_POSTINSTALL
  Push $R7
  Push $R8
  Push $R9
  Push $0
  ReadRegStr $R8 SHCTX "Software\Microsoft\Windows\CurrentVersion\Uninstall\37 Player" "UninstallString"
  ReadRegStr $R9 SHCTX "Software\player37\37 Player" ""
  ${If} $R8 != ""
  ${AndIf} $R9 != ""
  ${AndIf} $R9 != $INSTDIR
    StrCpy $R7 0
    ${If} ${FileExists} "$DESKTOP\37 Player.lnk"
      StrCpy $R7 1
    ${EndIf}
    ; In place (_?=), so that it is waited for; it then can't delete itself.
    ClearErrors
    ExecWait '$R8 /S _?=$R9' $0
    ${IfNot} ${Errors}
    ${AndIf} $0 = 0
      Delete "$R9\uninstall.exe"
      RMDir "$R9"
      DeleteRegKey SHCTX "Software\player37\37 Player"
      DeleteRegKey /ifempty SHCTX "Software\player37"
      ${If} $UpdateMode = 1
        CreateShortcut "$SMPROGRAMS\${PRODUCTNAME}.lnk" "$INSTDIR\${MAINBINARYNAME}.exe"
        !insertmacro SetLnkAppUserModelId "$SMPROGRAMS\${PRODUCTNAME}.lnk"
        ${If} $R7 = 1
          CreateShortcut "$DESKTOP\${PRODUCTNAME}.lnk" "$INSTDIR\${MAINBINARYNAME}.exe"
          !insertmacro SetLnkAppUserModelId "$DESKTOP\${PRODUCTNAME}.lnk"
        ${EndIf}
      ${EndIf}
    ${EndIf}
  ${EndIf}
  Pop $0
  Pop $R9
  Pop $R8
  Pop $R7
!macroend
