<#
.SYNOPSIS
    Exportiert die Hierarchie eines OneNote-Notizbuchs als Markdown, HTML
    und/oder JSON inklusive klickbarer OneNote-Deep-Links pro Seite.

.DESCRIPTION
    Liest die OneNote-Hierarchie ueber die COM-Schnittstelle der OneNote-
    Desktop-Anwendung (OneNote.Application) ein und erstellt drei moegliche
    Output-Varianten:

      Markdown (.md)
        - H1 Notebook, hierarchische Ueberschriften fuer SectionGroups
        - Sections als farbig hinterlegte Inline-HTML-Blocks
          (OneNote-Section-Farbe als Hintergrund, automatischer Kontrast
          fuer die Schriftfarbe)
        - Pages als Markdown-Liste mit Deep-Link + Hover-Tooltip
        - Lange Page-Titel werden auf MaxLabelLength gekuerzt

      HTML (.html)
        - Eigenstaendiges Dokument mit CSS
        - Sticky-Sidebar links mit Section-Index (klickbar)
        - Farbige Section-Header wie in OneNote selbst
        - Saubere Bullet-Hierarchie fuer Unterseiten

      JSON (.json)
        - Flat-Liste aller Seiten mit
          notebook, path, section, sectionId, sectionColor, pageName,
          pageId, pageLevel, order, deepLink
        - Geeignet fuer Lookups oder weitere Automation

    Deep-Links werden ueber GetHyperlinkToObject() der OneNote-COM-API
    erzeugt - identisch mit "Rechtsklick > Link zur Seite kopieren".

.PARAMETER NotebookName
    Name des zu exportierenden OneNote-Notizbuchs.
    Wenn nicht angegeben, listet das Skript die verfuegbaren Notizbuecher
    und fragt interaktiv nach.

.PARAMETER OutputDir
    Zielverzeichnis fuer die Output-Dateien.
    Wenn nicht angegeben, wird interaktiv gefragt; als Default wird der
    Ordner vorgeschlagen, in dem das Skript selbst liegt ($PSScriptRoot).

.PARAMETER Markdown
    Switch: Markdown-Datei erzeugen.

.PARAMETER Html
    Switch: HTML-Datei erzeugen.

.PARAMETER Json
    Switch: JSON-Datei erzeugen.

.PARAMETER OutputMarkdown
    Pfad oder Dateiname fuer die Markdown-Datei.
    - Absolute Pfade werden direkt verwendet.
    - Relative Pfade / reine Dateinamen werden in -OutputDir abgelegt.
    - Wird der Parameter gesetzt, impliziert das -Markdown.
    Default: kein eigener Pfad - wenn -Markdown gesetzt ist, wird
    "onenote_struktur_links.md" in -OutputDir erzeugt.

.PARAMETER OutputHtml
    Pfad oder Dateiname fuer die HTML-Datei (analog zu -OutputMarkdown).
    Impliziert -Html.

.PARAMETER OutputJson
    Pfad oder Dateiname fuer die JSON-Datei (analog zu -OutputMarkdown).
    Impliziert -Json.

.PARAMETER MaxLabelLength
    Maximale Laenge fuer Page-Labels in Markdown/HTML. Default: 0
    (keine Kuerzung - der vollstaendige Titel wird angezeigt).
    Bei einem Wert > 0 werden laengere Titel an Wortgrenze gekuerzt und
    mit "..." ergaenzt; der vollstaendige Titel bleibt als Tooltip
    erhalten.

.EXAMPLE
    .\Export-OneNoteStructure.ps1

    Interaktiver Lauf: fragt Notebook und Output-Verzeichnis ab, erzeugt
    alle drei Formate (Markdown, HTML, JSON) mit Default-Dateinamen.

.EXAMPLE
    .\Export-OneNoteStructure.ps1 -NotebookName "ON_TM" -Html

    Exportiert nur eine HTML-Datei (Default-Name) fuer das Notizbuch
    "ON_TM" in $PSScriptRoot.

.EXAMPLE
    .\Export-OneNoteStructure.ps1 -NotebookName "ON_TM" `
        -OutputHtml "D:\Exports\ON_TM.html"

    HTML-Export an einen absoluten Pfad - -Html wird automatisch
    aktiviert, -OutputDir ist nicht noetig.

.EXAMPLE
    .\Export-OneNoteStructure.ps1 -NotebookName "ON_TM" `
        -OutputDir "D:\Exports" -OutputMarkdown "struktur.md" -OutputJson "struktur.json"

    Markdown nach D:\Exports\struktur.md und JSON nach
    D:\Exports\struktur.json. Beides ohne separate -Markdown/-Json-
    Switches - die werden durch die -Output*-Parameter aktiviert.

.EXAMPLE
    .\Export-OneNoteStructure.ps1 -NotebookName "ON_TM" -MaxLabelLength 60

    Aktiviert die Wortgrenzen-Kuerzung mit 60 Zeichen Maximum.

.EXAMPLE
    .\Export-OneNoteStructure.ps1 -NotebookName "ON_TM" -IncludeContent `
        -OutputJson "D:\Exports\ON_TM-full.json"

    Exportiert die Hierarchie zusammen mit Plain-Text-Inhalt jeder Seite.
    Aktiviert Volltextsuche im Viewer. Achtung: dauert deutlich laenger
    (zusaetzlicher COM-Call pro Seite, typisch 2-5 Seiten/Sekunde).

.PARAMETER IncludeContent
    Switch: Plain-Text-Inhalt jeder Seite mit in den JSON-Export aufnehmen
    (Feld "contentText" pro Page). Voraussetzung fuer die Inhaltssuche im
    interaktiven Viewer. Erhoeht die Laufzeit deutlich.

.PARAMETER MaxContentChars
    Maximale Laenge des Plain-Text pro Seite (Zeichen). Verhindert, dass
    sehr lange Seiten den JSON-Export aufblaehen. Default: 7500.
    0 = unbegrenzt. Pro Section wird in der Konsole zusammengefasst,
    wieviele Seiten ueber diesem Limit lagen und entsprechend gekuerzt
    wurden.

.PARAMETER FromJson
    Pfad zu einer bereits exportierten JSON-Datei. Wenn gesetzt, ueberspringt
    das Skript den COM-Walk komplett und baut nur das HTML aus dem Template
    + dieser JSON. Spart bei wiederholten HTML-Builds Minuten.
    Nur sinnvoll mit -OutputHtml / -Html.

.NOTES
    Voraussetzung : OneNote-Desktop installiert (NICHT die Store-/UWP-App).
                    Das Notizbuch muss in OneNote geoeffnet sein.
                    Mit 32-bit-PowerShell ausfuehren
                    (C:\Windows\SysWOW64\WindowsPowerShell\v1.0\powershell.exe),
                    da OneNote-Desktop als x86 installiert ist.
    Encoding      : Alle Output-Dateien werden als UTF-8 ohne BOM geschrieben.
    Performance   : Pro Seite ein COM-Call fuer den Deep-Link
                    (typisch ~5-10 Seiten/Sekunde).
                    Mit -IncludeContent zusaetzlich ein COM-Call pro Seite
                    fuer den Inhalt (typisch ~2-5 Seiten/Sekunde).

    Author        : OneNote-Exporter fuer ON_TM
    Last update   : 2026-05-15
#>

[CmdletBinding()]
param(
    [string]$NotebookName,
    [string]$OutputDir,
    [switch]$Markdown,
    [switch]$Html,
    [switch]$Json,
    [string]$OutputMarkdown,
    [string]$OutputHtml,
    [string]$OutputJson,
    [int]   $MaxLabelLength = 0,
    [switch]$IncludeContent,
    [int]   $MaxContentChars = 7500,
    [string]$FromJson
)

$ErrorActionPreference = "Stop"
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }

# -Output*-Parameter implizieren den jeweiligen Format-Switch
if ($OutputMarkdown) { $Markdown = $true }
if ($OutputHtml)     { $Html     = $true }
if ($OutputJson)     { $Json     = $true }

# Wenn kein Format angegeben -> alle drei
if (-not ($Markdown -or $Html -or $Json)) {
    $Markdown = $true
    $Html     = $true
    $Json     = $true
}

# ============================================================
# FAST PATH: -FromJson <pfad>
# Wenn eine bereits exportierte JSON vorliegt, ueberspringen wir den
# COM-Walk komplett und bauen nur das HTML aus dem Template. Spart bei
# wiederholten Builds Minuten.
# ============================================================
if ($FromJson) {
    if (-not (Test-Path $FromJson)) {
        Write-Host "FEHLER: -FromJson-Datei nicht gefunden: $FromJson" -ForegroundColor Red
        exit 1
    }
    if (-not $Html) {
        Write-Host "FEHLER: -FromJson nur sinnvoll mit -Html bzw. -OutputHtml." -ForegroundColor Red
        exit 1
    }

    $htmlPathFast = if ($OutputHtml) {
        if ([System.IO.Path]::IsPathRooted($OutputHtml)) { $OutputHtml }
        else {
            $dir = if ([string]::IsNullOrWhiteSpace($OutputDir)) { Split-Path -Parent $FromJson } else { $OutputDir }
            Join-Path $dir $OutputHtml
        }
    } else {
        $dir = if ([string]::IsNullOrWhiteSpace($OutputDir)) { Split-Path -Parent $FromJson } else { $OutputDir }
        Join-Path $dir "onenote-structure-exporter.html"
    }

    $templatePath = Join-Path $PSScriptRoot "..\app\dist\viewer.template.html"
    if (-not (Test-Path $templatePath)) {
        Write-Host "FEHLER: Viewer-Template fehlt: $templatePath" -ForegroundColor Red
        Write-Host "Bitte einmal:" -ForegroundColor Yellow
        Write-Host '  docker compose -f docker/docker-compose.yml run --rm app npm run build' -ForegroundColor Cyan
        exit 1
    }

    $htmlBaseFast   = [System.IO.Path]::GetFileNameWithoutExtension($htmlPathFast)
    $htmlDirAbsFast = [System.IO.Path]::GetDirectoryName($htmlPathFast)
    $dataJsPathFast = Join-Path $htmlDirAbsFast ($htmlBaseFast + ".data.js")

    Write-Host ""
    Write-Host "Fast-Path: HTML + data.js aus existierender JSON bauen" -ForegroundColor Cyan
    Write-Host "  JSON     : $FromJson"
    Write-Host "  Template : $templatePath"
    Write-Host "  HTML     : $htmlPathFast"
    Write-Host "  data.js  : $dataJsPathFast"
    Write-Host ""

    $jsonRaw     = [System.IO.File]::ReadAllText($FromJson)
    $template    = [System.IO.File]::ReadAllText($templatePath)
    $safeJson    = $jsonRaw -replace '</script>', '<\/script>'
    $dataContent = "window.__NOTEBOOK_DATA = " + $safeJson + ";`n"

    if ($htmlDirAbsFast -and -not (Test-Path $htmlDirAbsFast)) {
        New-Item -ItemType Directory -Path $htmlDirAbsFast -Force | Out-Null
    }
    $utf8NoBomFast = New-Object System.Text.UTF8Encoding $false
    [System.IO.File]::WriteAllText($htmlPathFast,   $template,    $utf8NoBomFast)
    [System.IO.File]::WriteAllText($dataJsPathFast, $dataContent, $utf8NoBomFast)
    Write-Host "Fertig - HTML + data.js geschrieben." -ForegroundColor Green
    exit 0
}

# ============================================================
# HELPERS
# ============================================================

function Clean-Title {
    param([string]$Value)
    if ([string]::IsNullOrEmpty($Value)) { return "" }
    $v = $Value -replace '[\x0B\x0C\r\n\t]+', ' '
    $v = $v -replace '\s+', ' '
    return $v.Trim()
}

function Format-Label {
    param([string]$Value, [int]$MaxLen)
    if ([string]::IsNullOrEmpty($Value)) { return "(ohne Titel)" }
    $clean = Clean-Title $Value
    $clean = $clean -replace '\[','(' -replace '\]',')'
    $clean = $clean -replace '\|','\|'
    if ($MaxLen -le 0 -or $clean.Length -le $MaxLen) { return $clean }
    $cut = $clean.Substring(0, $MaxLen)
    $lastSpace = $cut.LastIndexOf(' ')
    if ($lastSpace -gt ($MaxLen - 20)) { $cut = $cut.Substring(0, $lastSpace) }
    return "$($cut.TrimEnd(' ,;:-/.'))..."
}

function Resolve-OutputPath {
    param([string]$Custom, [string]$DefaultName, [string]$Dir)
    if ([string]::IsNullOrWhiteSpace($Custom)) {
        return (Join-Path $Dir $DefaultName)
    }
    if ([System.IO.Path]::IsPathRooted($Custom)) {
        return $Custom
    }
    return (Join-Path $Dir $Custom)
}

function Escape-MdTitle {
    param([string]$Value)
    if ([string]::IsNullOrEmpty($Value)) { return "" }
    return ((Clean-Title $Value) -replace '"','\"')
}

function Escape-Html {
    param([string]$Value)
    if ([string]::IsNullOrEmpty($Value)) { return "" }
    return ($Value -replace '&','&amp;' -replace '<','&lt;' -replace '>','&gt;' -replace '"','&quot;')
}

function Normalize-Color {
    param([string]$Value)
    if ([string]::IsNullOrEmpty($Value)) { return $null }
    if ($Value -match '^#?([0-9A-Fa-f]{6})$') { return "#" + $Matches[1].ToUpper() }
    return $null
}

function Get-ContrastTextColor {
    param([string]$HexColor)
    if ([string]::IsNullOrEmpty($HexColor)) { return "#1a1a1a" }
    $h = $HexColor.TrimStart('#')
    if ($h.Length -ne 6) { return "#1a1a1a" }
    $r = [Convert]::ToInt32($h.Substring(0,2), 16)
    $g = [Convert]::ToInt32($h.Substring(2,2), 16)
    $b = [Convert]::ToInt32($h.Substring(4,2), 16)
    $lum = (0.299 * $r + 0.587 * $g + 0.114 * $b) / 255
    if ($lum -gt 0.6) { return "#1a1a1a" } else { return "#FFFFFF" }
}

function Make-Slug {
    param([string]$Value, [int]$Index)
    $v = Clean-Title $Value
    $v = $v.ToLower()
    $v = $v -replace '[^a-z0-9]+','-'
    $v = $v.Trim('-')
    if ([string]::IsNullOrEmpty($v)) { $v = "s" }
    return "sec-$Index-$v"
}

# Schreibt eine Zeile, die sich selbst ueberschreibt (Live-Status in Konsole)
function Write-Status {
    param([string]$Text)
    # Deaktiviert - wir loggen pro Section statt pro Page
}

# ============================================================
# VERBINDUNG ZU ONENOTE + NOTEBOOK-AUSWAHL
# ============================================================

try {
    $OneNote = New-Object -ComObject OneNote.Application
} catch {
    Write-Host "FEHLER: Keine Verbindung zu OneNote-Desktop." -ForegroundColor Red
    Write-Host "Die OneNote-Desktop-App muss installiert und gestartet sein." -ForegroundColor Yellow
    exit 1
}

Write-Host ""
Write-Host "OneNote verbunden. Lese Hierarchie..." -ForegroundColor Cyan

$rawXml = ""
$OneNote.GetHierarchy("", 4, [ref]$rawXml)
$xml = [xml]$rawXml

$allNotebooks = @($xml.Notebooks.ChildNodes | Where-Object { $_.LocalName -eq "Notebook" })

if ($allNotebooks.Count -eq 0) {
    Write-Host "Keine Notizbuecher gefunden." -ForegroundColor Red
    exit 1
}

# Notebook-Auswahl
if ([string]::IsNullOrWhiteSpace($NotebookName)) {
    Write-Host ""
    Write-Host "Verfuegbare Notizbuecher:" -ForegroundColor Cyan
    for ($i = 0; $i -lt $allNotebooks.Count; $i++) {
        Write-Host ("  [{0}] {1}" -f ($i + 1), $allNotebooks[$i].name)
    }
    Write-Host ""
    $choice = Read-Host "Nummer waehlen oder Notizbuch-Namen eingeben"

    if ($choice -match '^\d+$' -and [int]$choice -ge 1 -and [int]$choice -le $allNotebooks.Count) {
        $NotebookName = $allNotebooks[[int]$choice - 1].name
    } else {
        $NotebookName = $choice
    }
}

$notebook = $allNotebooks | Where-Object { $_.name -eq $NotebookName } | Select-Object -First 1
if (-not $notebook) {
    Write-Host "Notizbuch '$NotebookName' nicht gefunden." -ForegroundColor Red
    exit 1
}

# Output-Verzeichnis
# Wenn alle aktiven Formate einen absoluten -Output*-Pfad haben, ist OutputDir
# nicht mehr noetig - wir setzen still $PSScriptRoot als Default.
$needsDir = ($Markdown -and -not ($OutputMarkdown -and [System.IO.Path]::IsPathRooted($OutputMarkdown))) -or `
            ($Html     -and -not ($OutputHtml     -and [System.IO.Path]::IsPathRooted($OutputHtml)))     -or `
            ($Json     -and -not ($OutputJson     -and [System.IO.Path]::IsPathRooted($OutputJson)))

if ([string]::IsNullOrWhiteSpace($OutputDir)) {
    $defaultDir = if ($PSScriptRoot) { $PSScriptRoot } else { (Get-Location).Path }
    if ($needsDir) {
        Write-Host ""
        $inputDir = Read-Host "Output-Verzeichnis [$defaultDir]"
        if ([string]::IsNullOrWhiteSpace($inputDir)) { $OutputDir = $defaultDir } else { $OutputDir = $inputDir }
    } else {
        $OutputDir = $defaultDir
    }
}

if (-not (Test-Path $OutputDir)) {
    New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null
}

# ============================================================
# SEITEN ZAEHLEN
# ============================================================

function Count-Pages {
    param($Node)
    $cnt = 0
    foreach ($child in $Node.ChildNodes) {
        if ($child.LocalName -eq "Section") {
            $cnt += ($child.ChildNodes | Where-Object { $_.LocalName -eq "Page" }).Count
        }
        elseif ($child.LocalName -eq "SectionGroup" -and $child.isRecycleBin -ne "true") {
            $cnt += Count-Pages -Node $child
        }
    }
    return $cnt
}

$totalPages = Count-Pages -Node $notebook

# ============================================================
# ZUSAMMENFASSUNG VOR DEM LAUF
# ============================================================

$formats = @()
if ($Markdown) { $formats += "Markdown" }
if ($Html)     { $formats += "HTML" }
if ($Json)     { $formats += "JSON" }

Write-Host ""
Write-Host ("=" * 60)
Write-Host "Notebook   : $($notebook.name)"   -ForegroundColor Cyan
Write-Host "Seiten     : $totalPages"          -ForegroundColor Cyan
Write-Host "Output-Dir : $OutputDir"           -ForegroundColor Cyan
Write-Host "Formate    : $($formats -join ', ')" -ForegroundColor Cyan
Write-Host "Content    : $(if ($IncludeContent) { if ($MaxContentChars -le 0) { "ja (unbegrenzt)" } else { "ja (max $MaxContentChars Zeichen/Seite)" } } else { "nein" })" -ForegroundColor Cyan
Write-Host ("=" * 60)
Write-Host ""

# ============================================================
# EXPORT
# ============================================================

$md           = New-Object System.Text.StringBuilder
$flat         = New-Object System.Collections.Generic.List[object]
$sections     = New-Object System.Collections.Generic.List[object]

[void]$md.AppendLine("# Notebook: $(Clean-Title $notebook.name)")
[void]$md.AppendLine("")
[void]$md.AppendLine("_Erzeugt am $(Get-Date -Format 'yyyy-MM-dd HH:mm')._")
[void]$md.AppendLine("")

function Get-OneNoteHyperlink {
    param([string]$ObjectId)
    try {
        $link = ""
        $OneNote.GetHyperlinkToObject($ObjectId, "", [ref]$link)
        return $link
    } catch {
        return $null
    }
}

# Liefert den Plain-Text-Inhalt einer Seite. Sammelt:
#  - <one:T> = normale Textlaeufe (geschriebener Text)
#  - <one:OCRText> = OCR-Daten aus eingefuegten Bildern
#  - <one:Image>/@alt = Bild-Alt-Text
# HTML-Entities werden decodiert, HTML-Tags entfernt, Whitespace normalisiert.
# Bei $Max > 0 wird der Text gekuerzt. Fehler werden zu leerem String.
function Get-OneNotePageText {
    param([string]$PageId, [int]$Max)
    try {
        $pageXml = ""
        $OneNote.GetPageContent($PageId, [ref]$pageXml, 7)
        if ([string]::IsNullOrEmpty($pageXml)) { return "" }
        $xmlDoc = New-Object System.Xml.XmlDocument
        $xmlDoc.LoadXml($pageXml)
        $ns = New-Object System.Xml.XmlNamespaceManager $xmlDoc.NameTable
        $ns.AddNamespace("one", "http://schemas.microsoft.com/office/onenote/2013/onenote")

        $sb = New-Object System.Text.StringBuilder
        $append = {
            param($node)
            $raw = $node.InnerText
            if ([string]::IsNullOrEmpty($raw)) { return }
            $decoded  = [System.Net.WebUtility]::HtmlDecode($raw)
            $stripped = $decoded -replace '<[^>]+>', ' '
            [void]$sb.Append($stripped)
            [void]$sb.Append(' ')
        }

        foreach ($t in $xmlDoc.SelectNodes("//one:T", $ns)) { & $append $t }
        foreach ($o in $xmlDoc.SelectNodes("//one:OCRText", $ns)) { & $append $o }
        foreach ($img in $xmlDoc.SelectNodes("//one:Image[@alt]", $ns)) {
            $alt = $img.GetAttribute("alt")
            if (-not [string]::IsNullOrEmpty($alt)) {
                [void]$sb.Append($alt)
                [void]$sb.Append(' ')
            }
        }

        $cleaned = Clean-Title $sb.ToString()
        $rawLen  = $cleaned.Length
        $truncated = $false
        if ($Max -gt 0 -and $cleaned.Length -gt $Max) {
            $cleaned = $cleaned.Substring(0, $Max)
            $truncated = $true
        }
        return [pscustomobject]@{
            Text      = $cleaned
            RawLength = $rawLen
            Truncated = $truncated
        }
    } catch {
        return [pscustomobject]@{ Text = ""; RawLength = 0; Truncated = $false }
    }
}

$script:processedPages = 0
$script:sectionIndex   = 0
$script:startTime      = Get-Date

function Walk-Node {
    param(
        $Node,
        [int]$HeadingLevel,
        [string[]]$PathChain,
        [int]$SidebarDepth = 0
    )

    foreach ($child in $Node.ChildNodes) {
        switch ($child.LocalName) {

            "SectionGroup" {
                if ($child.isRecycleBin -eq "true") { continue }
                $cleanName = Clean-Title $child.name

                Write-Host ""
                Write-Host "[GRP] $cleanName" -ForegroundColor Yellow

                if ($Markdown) {
                    $hashes = "#" * ([Math]::Min($HeadingLevel, 6))
                    [void]$md.AppendLine("")
                    [void]$md.AppendLine("$hashes $cleanName")
                    [void]$md.AppendLine("")
                }

                $newChain = $PathChain + @($cleanName)
                Walk-Node -Node $child -HeadingLevel ($HeadingLevel + 1) -PathChain $newChain -SidebarDepth ($SidebarDepth + 1)
            }

            "Section" {
                $sectionId    = [string]$child.ID
                $sectionPath  = [string]$child.path
                $sectionColor = Normalize-Color ([string]$child.color)
                $cleanName    = Clean-Title ([string]$child.name)
                $hexDisplay   = if ($sectionColor) { $sectionColor } else { "-" }

                $pagesInSection = @($child.ChildNodes | Where-Object { $_.LocalName -eq "Page" }).Count
                $script:sectionIndex++

                # Section-Record fuer das neue JSON-Schema:
                # PathChain enthaelt [Notebook, ...Groups] - wir wollen nur die Groups.
                # [string[]]-Cast verhindert, dass leere Arrays in PS 5.1 als {} serialisiert werden.
                $groupPath = if ($PathChain.Length -gt 1) {
                    [string[]]@($PathChain[1..($PathChain.Length - 1)])
                } else {
                    [string[]]@()
                }
                $sectionRec = [ordered]@{}
                $sectionRec['id']        = $sectionId
                $sectionRec['name']      = $cleanName
                $sectionRec['path']      = $sectionPath
                $sectionRec['color']     = $sectionColor
                $sectionRec['order']     = $script:sectionIndex
                $sectionRec['groupPath'] = $groupPath
                $sections.Add($sectionRec)

                # Konsole: kompakter Section-Header
                $loadHint = if ($IncludeContent) { "Seiten+Inhalt" } else { "Seiten" }
                Write-Host ("  [SEC {0,3}] {1,-50} {2,-9} ({3,3} $loadHint) ... " -f $script:sectionIndex, $cleanName, $hexDisplay, $pagesInSection) -NoNewline -ForegroundColor White
                $sectionStart = Get-Date

                $bg = if ($sectionColor) { $sectionColor } else { "#CCCCCC" }
                $fg = Get-ContrastTextColor $bg

                if ($Markdown) {
                    $mdStyle  = "display:block;padding:6px 10px;background:$bg;color:$fg;border-radius:4px;font-weight:600;margin:1em 0 .5em 0;"
                    $mdTitle  = if ($sectionColor) { " title=`"Farbe $sectionColor`"" } else { "" }
                    [void]$md.AppendLine("")
                    [void]$md.AppendLine("<div style=`"$mdStyle`"$mdTitle>$(Escape-Html $cleanName)</div>")
                    [void]$md.AppendLine("")
                }

                $newChain = $PathChain + @($cleanName)
                $pageIndex = 0
                $sectionCharSum = 0
                $sectionTruncatedCount = 0

                foreach ($page in $child.ChildNodes) {
                    if ($page.LocalName -ne "Page") { continue }
                    $pageIndex++
                    $script:processedPages++

                    $pageId    = [string]$page.ID
                    $pageLevel = [int]$page.pageLevel
                    $pageName  = Clean-Title ([string]$page.name)

                    $deepLink = Get-OneNoteHyperlink -ObjectId $pageId
                    if ([string]::IsNullOrEmpty($deepLink)) { $deepLink = "" }

                    $pageContent = ""
                    if ($IncludeContent) {
                        $pageResult = Get-OneNotePageText -PageId $pageId -Max $MaxContentChars
                        $pageContent = $pageResult.Text
                        $sectionCharSum += $pageResult.Text.Length
                        if ($pageResult.Truncated) { $sectionTruncatedCount++ }
                    }

                    if ($Markdown) {
                        $pageIndentMd = "  " * ($pageLevel - 1)
                        $label        = Format-Label -Value $pageName -MaxLen $MaxLabelLength
                        $tooltip      = Escape-MdTitle $pageName
                        if ($deepLink) {
                            [void]$md.AppendLine("$pageIndentMd- [$label]($deepLink ""$tooltip"")")
                        } else {
                            [void]$md.AppendLine("$pageIndentMd- $label  _(kein Link)_")
                        }
                    }

                    # $flat fuettert BEIDE Output-Pfade: -Json schreibt das pur,
                    # -Html injiziert es als <script id="data"> ins Template.
                    if ($Json -or $Html) {
                        $pageRec = [ordered]@{}
                        $pageRec['sectionId'] = $sectionId
                        $pageRec['pageId']    = $pageId
                        $pageRec['name']      = $pageName
                        $pageRec['level']     = $pageLevel
                        $pageRec['order']     = $pageIndex
                        $pageRec['deepLink']  = $deepLink
                        if ($IncludeContent) {
                            $pageRec['contentText'] = $pageContent
                        }
                        $flat.Add($pageRec)
                    }
                }

                # Section fertig - Dauer ausgeben (gleiche Zeile, nach "...")
                $secDuration = ((Get-Date) - $sectionStart).TotalSeconds
                if ($IncludeContent) {
                    $finish = "fertig ({0:N1}s, {1:N0} Zeichen" -f $secDuration, $sectionCharSum
                    if ($sectionTruncatedCount -gt 0) {
                        $finish += ", {0} ueber {1}-Limit gekuerzt" -f $sectionTruncatedCount, $MaxContentChars
                    }
                    $finish += ")"
                    $finishColor = if ($sectionTruncatedCount -gt 0) { "Yellow" } else { "Green" }
                    Write-Host $finish -ForegroundColor $finishColor
                } else {
                    Write-Host ("fertig ({0:N1}s)" -f $secDuration) -ForegroundColor Green
                }
            }
        }
    }
}

Walk-Node -Node $notebook -HeadingLevel 2 -PathChain @((Clean-Title $notebook.name))

Write-Host ""

# ============================================================
# DATEIEN SCHREIBEN
# ============================================================

$utf8NoBom = New-Object System.Text.UTF8Encoding $false
$writtenFiles = @()

# Das JSON brauchen wir fuer JSON-Output UND fuer den HTML-Template-Inject.
# Einmal bauen, doppelt nutzen.
$jsonNeeded = $Json -or $Html
$jsonText = $null
if ($jsonNeeded) {
    # Multi-Line [ordered]@{ ... } mit if-Expression-Values bricht in PS 5.1 -
    # deshalb Dictionaries Schluessel fuer Schluessel aufbauen.
    $metaDict = [ordered]@{}
    $metaDict['notebook']        = Clean-Title $notebook.name
    $metaDict['exportedAt']      = (Get-Date -Format "o")
    $metaDict['pageCount']       = $script:processedPages
    $metaDict['sectionCount']    = $script:sectionIndex
    $metaDict['includesContent'] = [bool]$IncludeContent
    $metaDict['maxContentChars'] = if ($IncludeContent) { $MaxContentChars } else { 0 }

    $jsonDoc = [ordered]@{}
    $jsonDoc['meta']     = $metaDict
    $jsonDoc['sections'] = $sections.ToArray()
    $jsonDoc['pages']    = $flat.ToArray()

    $jsonText = $jsonDoc | ConvertTo-Json -Depth 6 -Compress
    # PS 5.1 ConvertTo-Json-Quirks fuer das einzige Array-Feld (groupPath):
    # - leere Arrays werden als {} statt [] serialisiert
    # - 1-Element-Arrays werden auf Scalar kollabiert
    # Wir kennen das Feld, also gezielt nachbessern.
    $jsonText = $jsonText -replace '"groupPath":\{\}', '"groupPath":[]'
    $jsonText = [regex]::Replace($jsonText, '"groupPath":"((?:[^"\\]|\\.)*)"', '"groupPath":["$1"]')
}

if ($Markdown) {
    $mdPath = Resolve-OutputPath -Custom $OutputMarkdown -DefaultName "onenote_struktur_links.md" -Dir $OutputDir
    $mdDir  = Split-Path -Parent $mdPath
    if ($mdDir -and -not (Test-Path $mdDir)) { New-Item -ItemType Directory -Path $mdDir -Force | Out-Null }
    [System.IO.File]::WriteAllText($mdPath, $md.ToString(), $utf8NoBom)
    $writtenFiles += "Markdown : $mdPath"
}

if ($Html) {
    $htmlPath = Resolve-OutputPath -Custom $OutputHtml -DefaultName "onenote-structure-exporter.html" -Dir $OutputDir
    $htmlDir  = Split-Path -Parent $htmlPath
    if ($htmlDir -and -not (Test-Path $htmlDir)) { New-Item -ItemType Directory -Path $htmlDir -Force | Out-Null }

    # Template aus dem App-Build laden.
    $templatePath = Join-Path $PSScriptRoot "..\app\dist\viewer.template.html"
    if (-not (Test-Path $templatePath)) {
        Write-Host "" -ForegroundColor Red
        Write-Host "FEHLER: Viewer-Template fehlt unter:" -ForegroundColor Red
        Write-Host "  $templatePath" -ForegroundColor Yellow
        Write-Host "Bitte einmal den App-Build erzeugen:" -ForegroundColor Yellow
        Write-Host '  docker compose -f docker/docker-compose.yml run --rm app npm run build' -ForegroundColor Cyan
        exit 1
    }
    $template = [System.IO.File]::ReadAllText($templatePath)

    # NEU: Daten kommen aus einer separaten <basename>.data.js neben dem HTML.
    # Vorteile: kleinere HTML, JSON unabhaengig austauschbar, mehrere Notebooks
    # vorbereitet. Funktioniert ueber file:// (via <script src>) und Webserver.
    $htmlBase    = [System.IO.Path]::GetFileNameWithoutExtension($htmlPath)
    $htmlDirAbs  = [System.IO.Path]::GetDirectoryName($htmlPath)
    $dataJsPath  = Join-Path $htmlDirAbs ($htmlBase + ".data.js")

    # data.js-Inhalt: window.__NOTEBOOK_DATA = {...};
    # </script> im JSON-String escapen, sonst kann ein Notebook-Inhalt das
    # script-Tag prematurely beenden.
    $safeJson    = $jsonText -replace '</script>', '<\/script>'
    $dataContent = "window.__NOTEBOOK_DATA = " + $safeJson + ";`n"

    [System.IO.File]::WriteAllText($htmlPath,   $template,    $utf8NoBom)
    [System.IO.File]::WriteAllText($dataJsPath, $dataContent, $utf8NoBom)
    $writtenFiles += "HTML     : $htmlPath"
    $writtenFiles += "data.js  : $dataJsPath"
}

if ($Json) {
    $jsonPath = Resolve-OutputPath -Custom $OutputJson -DefaultName "onenote_struktur_links.json" -Dir $OutputDir
    $jsonDir  = Split-Path -Parent $jsonPath
    if ($jsonDir -and -not (Test-Path $jsonDir)) { New-Item -ItemType Directory -Path $jsonDir -Force | Out-Null }
    [System.IO.File]::WriteAllText($jsonPath, [string]$jsonText, $utf8NoBom)
    $writtenFiles += "JSON     : $jsonPath"
}

# ============================================================
# ZUSAMMENFASSUNG
# ============================================================

$elapsed = (Get-Date) - $script:startTime
$rate    = if ($elapsed.TotalSeconds -gt 0) { [Math]::Round($script:processedPages / $elapsed.TotalSeconds, 1) } else { 0 }

Write-Host ""
Write-Host ("=" * 60)
Write-Host "Fertig." -ForegroundColor Green
Write-Host ("  Seiten gesamt  : {0}" -f $script:processedPages)
Write-Host ("  Sections       : {0}" -f $script:sectionIndex)
Write-Host ("  Dauer          : {0:hh\:mm\:ss}" -f $elapsed)
Write-Host ("  Rate           : {0} Seiten/s" -f $rate)
foreach ($f in $writtenFiles) {
    Write-Host "  $f"
}
Write-Host ("=" * 60)

[System.Runtime.InteropServices.Marshal]::ReleaseComObject($OneNote) | Out-Null
