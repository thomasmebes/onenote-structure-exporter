@echo off
setlocal EnableDelayedExpansion

REM ============================================================
REM Fast-Path: nur Viewer-Bundle + HTML neu - kein COM-Walk.
REM Voraussetzung: Pro Notebook in %NOTEBOOKS% existiert
REM bereits <NOTEBOOK>.json im OUTDIR.
REM
REM   1) Viewer-Bundle bauen (Docker -> app/dist/viewer.template.html)
REM   2) Pro Notebook: HTML + .data.js aus existierender JSON
REM      neu rendern
REM   3) notebooks.{js,json} Index aktualisieren
REM
REM Laeuft in wenigen Sekunden. Nutzen, wenn nur das Viewer-
REM Geruest (React/CSS/etc.) geaendert wurde und die
REM Notebook-Daten gleich bleiben.
REM ============================================================

REM Dieselbe Liste wie in regen-full.cmd.
set "NOTEBOOKS=ON_TM"

set "OUTDIR=%USERPROFILE%\OneDrive\Schule\Wirtschaftsschule Five\temp\ontenote_struktur"

set "REPO=%~dp0.."
set "SCRIPT=%REPO%\src\Export-OneNoteStructure.ps1"
set "INDEX_SCRIPT=%REPO%\src\Update-NotebooksIndex.ps1"
set "PS32=C:\Windows\SysWOW64\WindowsPowerShell\v1.0\powershell.exe"
set "COMPOSE=%REPO%\docker\docker-compose.yml"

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
echo === Schritt 2: HTML + .data.js aus JSON rendern ===
echo.

set "RC=0"
for %%N in (%NOTEBOOKS%) do (
    if not exist "%OUTDIR%\%%~N.json" (
        echo FEHLER: %OUTDIR%\%%~N.json fehlt - regen-full.cmd zuerst starten.
        set "RC=1"
    ) else (
        echo --- Notebook: %%~N ---
        "%PS32%" -ExecutionPolicy Bypass -NoProfile -File "%SCRIPT%" ^
            -FromJson "%OUTDIR%\%%~N.json" ^
            -OutputHtml "%OUTDIR%\%%~N.html"
        if errorlevel 1 (
            echo Fehler beim Rendern von "%%~N".
            set "RC=1"
        )
    )
)

echo.
echo === Schritt 3: notebooks-Index aktualisieren ===
echo.
"%PS32%" -ExecutionPolicy Bypass -NoProfile -File "%INDEX_SCRIPT%" -OutputDir "%OUTDIR%"
if errorlevel 1 (
    echo Index-Update fehlgeschlagen.
    set "RC=1"
)

echo.
if "%RC%"=="0" (
    echo Fertig - HTML + .data.js + Index neu in %OUTDIR%.
) else (
    echo Mindestens ein Schritt fehlgeschlagen ^(siehe oben^).
)
echo.
pause
endlocal & exit /b %RC%
