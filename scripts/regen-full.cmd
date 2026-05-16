@echo off
setlocal EnableDelayedExpansion

REM ============================================================
REM Komplette Neu-Erzeugung in einem Rutsch:
REM   1) Viewer-Bundle bauen (Docker -> app/dist/viewer.template.html)
REM   2) Pro Notebook in %NOTEBOOKS%:
REM        OneNote-Export via COM-API ->
REM          <NOTEBOOK>.json
REM          <NOTEBOOK>.html
REM          <NOTEBOOK>.data.js
REM          <NOTEBOOK>.md
REM   3) notebooks.{js,json} Index ueber alle Exporte schreiben.
REM
REM Voraussetzungen:
REM   - Docker Desktop laeuft (fuer Schritt 1)
REM   - OneNote-Desktop ist offen und alle Notebooks aus
REM     %NOTEBOOKS% sind geladen
REM
REM Dauert je nach Notebook-Groesse einige Minuten, weil pro
REM Seite ein COM-Call faellt. Bei reinen Viewer-Aenderungen
REM regen-html.cmd nehmen - das nutzt die bestehende JSON.
REM ============================================================

REM Hier alle zu exportierenden Notebooks eintragen, durch Leerzeichen
REM getrennt. Namen muessen exakt mit den Notebook-Namen in OneNote
REM uebereinstimmen. Namen mit Leerzeichen "in Quotes" setzen.
set "NOTEBOOKS=ON_TM"

set "OUTDIR=%USERPROFILE%\OneDrive\Schule\Wirtschaftsschule Five\temp\ontenote_struktur"

set "REPO=%~dp0.."
set "SCRIPT=%REPO%\src\Export-OneNoteStructure.ps1"
set "INDEX_SCRIPT=%REPO%\src\Update-NotebooksIndex.ps1"
set "PS32=C:\Windows\SysWOW64\WindowsPowerShell\v1.0\powershell.exe"
set "COMPOSE=%REPO%\docker\docker-compose.yml"

if not exist "%OUTDIR%" (
    echo Erzeuge Ausgabe-Ordner: %OUTDIR%
    mkdir "%OUTDIR%" || (echo Konnte Ordner nicht anlegen. & pause & exit /b 1)
)

echo.
echo === Schritt 1: Viewer-Bundle bauen (Docker) ===
echo.
docker compose -f "%COMPOSE%" run --rm app npm run build
if errorlevel 1 (
    echo.
    echo Viewer-Build fehlgeschlagen. Laeuft Docker Desktop?
    pause
    exit /b 1
)

echo.
echo === Schritt 2: OneNote-Exporte ===
echo Notebooks : %NOTEBOOKS%
echo Output    : %OUTDIR%
echo.

REM -MaxContentChars 0 = kein Limit pro Seite (kompletter Inhalt + OCR).
REM Wer kleinere data.js-Dateien moechte, hier einen Zahlenwert
REM einsetzen, z.B. 7500. 0 = unbegrenzt.

set "EXPORT_RC=0"
for %%N in (%NOTEBOOKS%) do (
    echo.
    echo --- Notebook: %%~N ---
    "%PS32%" -ExecutionPolicy Bypass -NoProfile -File "%SCRIPT%" ^
        -NotebookName "%%~N" ^
        -IncludeContent ^
        -MaxContentChars 0 ^
        -OutputHtml "%OUTDIR%\%%~N.html" ^
        -OutputJson "%OUTDIR%\%%~N.json" ^
        -OutputMarkdown "%OUTDIR%\%%~N.md"
    if errorlevel 1 (
        echo.
        echo Export von "%%~N" fehlgeschlagen.
        set "EXPORT_RC=1"
    )
)

echo.
echo === Schritt 3: notebooks-Index aktualisieren ===
echo.
"%PS32%" -ExecutionPolicy Bypass -NoProfile -File "%INDEX_SCRIPT%" -OutputDir "%OUTDIR%"
if errorlevel 1 (
    echo.
    echo Index-Update fehlgeschlagen.
    set "EXPORT_RC=1"
)

echo.
if "%EXPORT_RC%"=="0" (
    echo Fertig - alle Dateien neu in %OUTDIR%.
) else (
    echo Mindestens ein Schritt fehlgeschlagen ^(siehe oben^).
)
echo.
pause
endlocal & exit /b %EXPORT_RC%
