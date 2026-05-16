<#
.SYNOPSIS
    Erzeugt eine Notebook-Index-Datei (notebooks.js + notebooks.json)
    aus den .json-Exporten in einem Ordner.

.DESCRIPTION
    Liest alle *.json-Files im OutputDir, extrahiert deren meta-Block
    plus Anzahl Sections und Pages, und schreibt eine zusammengefasste
    Liste als:

      notebooks.js    -> window.__NOTEBOOKS__ = [...]   (fuer file://)
      notebooks.json  -> [...]                          (fuer HTTP/Tools)

    Die App lese im Boot zuerst notebooks.js und entscheidet danach,
    welche .data.js sie laed.

    Skript ist read-only ueber die JSON-Quellen und schreibt nur die
    beiden Index-Files. UTF-8 ohne BOM.

.PARAMETER OutputDir
    Ordner mit den .json-Exporten. Default: aktuelles Verzeichnis.

.PARAMETER IndexBase
    Basis-Dateiname fuer die Index-Files. Default: 'notebooks'.
    Ergibt 'notebooks.js' + 'notebooks.json'.

.EXAMPLE
    .\src\Update-NotebooksIndex.ps1 -OutputDir "D:\Exports"

    Liest alle *.json in D:\Exports, schreibt D:\Exports\notebooks.js
    und D:\Exports\notebooks.json.

.NOTES
    Nicht der Single-File-by-Design-Regel des Haupt-Skripts unterworfen.
    Dieses Helfer-Skript ist bewusst klein und separat, damit das
    Haupt-Export-Skript (Export-OneNoteStructure.ps1) unveraendert
    bleibt.
#>

[CmdletBinding()]
param(
    [string]$OutputDir = (Get-Location).Path,
    [string]$IndexBase = "notebooks"
)

$ErrorActionPreference = "Stop"
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }

if (-not (Test-Path -LiteralPath $OutputDir -PathType Container)) {
    Write-Error "OutputDir nicht gefunden: $OutputDir"
    exit 1
}

$OutputDir = (Resolve-Path -LiteralPath $OutputDir).Path
$indexBaseName  = [System.IO.Path]::GetFileNameWithoutExtension($IndexBase)
$indexJsPath    = Join-Path $OutputDir ($indexBaseName + ".js")
$indexJsonPath  = Join-Path $OutputDir ($indexBaseName + ".json")

Write-Host ""
Write-Host ("=" * 60)
Write-Host "Update-NotebooksIndex"
Write-Host "Verzeichnis : $OutputDir"
Write-Host ("=" * 60)
Write-Host ""

$entries = New-Object System.Collections.Generic.List[object]
$jsonFiles = Get-ChildItem -LiteralPath $OutputDir -Filter "*.json" -File | Where-Object {
    # Den Index selbst ueberspringen.
    $_.BaseName -ne $indexBaseName
}

foreach ($f in $jsonFiles) {
    $base = $f.BaseName
    $dataJs = "$base.data.js"
    $dataJsPath = Join-Path $OutputDir $dataJs

    # Wir verlangen, dass auch die .data.js existiert - sonst hat die
    # JSON kein zugehoeriges Bundle und gehoert nicht in den Index.
    if (-not (Test-Path -LiteralPath $dataJsPath -PathType Leaf)) {
        Write-Host ("  [skip ] {0,-40} (keine {1})" -f $f.Name, $dataJs) -ForegroundColor DarkGray
        continue
    }

    try {
        $raw = Get-Content -LiteralPath $f.FullName -Raw -Encoding UTF8
        $obj = $raw | ConvertFrom-Json
    } catch {
        Write-Host ("  [skip ] {0,-40} (JSON ungueltig: {1})" -f $f.Name, $_.Exception.Message) -ForegroundColor Yellow
        continue
    }

    $meta = $obj.meta
    if (-not $meta -or -not $meta.notebook) {
        Write-Host ("  [skip ] {0,-40} (kein meta.notebook)" -f $f.Name) -ForegroundColor Yellow
        continue
    }

    $pageCount    = if ($meta.pageCount)    { [int]$meta.pageCount }    else { 0 }
    $sectionCount = if ($meta.sectionCount) { [int]$meta.sectionCount } else { 0 }
    $exportedAt   = [string]$meta.exportedAt
    $includesCnt  = [bool]$meta.includesContent

    $entry = [ordered]@{}
    $entry['id']              = $base
    $entry['name']            = [string]$meta.notebook
    $entry['file']            = $dataJs
    $entry['pageCount']       = $pageCount
    $entry['sectionCount']    = $sectionCount
    $entry['exportedAt']      = $exportedAt
    $entry['includesContent'] = $includesCnt
    $entries.Add($entry)

    Write-Host ("  [ok   ] {0,-40} {1,4} Seiten / {2,3} Sections{3}" -f `
        $f.Name, $pageCount, $sectionCount, $(if ($includesCnt) { " (mit Inhalt)" } else { "" })) `
        -ForegroundColor Green
}

if ($entries.Count -eq 0) {
    Write-Host ""
    Write-Host "Keine gueltigen Notebook-JSONs gefunden - Index wird nicht geschrieben." -ForegroundColor Yellow
    exit 0
}

# Stabile Reihenfolge: alphabetisch nach name.
$ordered = $entries | Sort-Object -Property { $_['name'] }
$indexArray = @($ordered)

# JSON-Serialisierung: PS 5.1 ConvertTo-Json kappt Depth bei Bedarf.
$indexJson = $indexArray | ConvertTo-Json -Depth 5
# Wenn nur ein Eintrag drin ist, gibt ConvertTo-Json ein einzelnes Objekt
# zurueck statt einem Array - per Klammern erzwingen.
if ($indexArray.Count -eq 1) {
    $indexJson = "[" + ($indexArray[0] | ConvertTo-Json -Depth 5) + "]"
}

$utf8NoBom = New-Object System.Text.UTF8Encoding $false
[System.IO.File]::WriteAllText($indexJsonPath, $indexJson, $utf8NoBom)

# notebooks.js -> window.__NOTEBOOKS__ = <json>;
# Defensiv: </script> im JSON escapen, falls jemand das in einer
# HTML inlinen will.
$jsSafe = $indexJson -replace '</script', '<\/script'
$jsContent = "window.__NOTEBOOKS__ = $jsSafe;`r`n"
[System.IO.File]::WriteAllText($indexJsPath, $jsContent, $utf8NoBom)

Write-Host ""
Write-Host ("Geschrieben:")
Write-Host ("  {0}" -f $indexJsonPath)
Write-Host ("  {0}" -f $indexJsPath)
Write-Host ""
Write-Host ("Eintraege im Index: {0}" -f $entries.Count) -ForegroundColor Cyan
Write-Host ""
