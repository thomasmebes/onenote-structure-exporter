# onenote-structure-exporter

PowerShell-Skript und Single-Page-Viewer, die ein OneNote-Notizbuch
(Section Groups, Sections, Pages) über die OneNote-COM-API auslesen
und als **interaktive HTML mit Volltextsuche**, **Markdown** und
**JSON** exportieren - inklusive klickbarer Deep-Links zu jeder Seite.

Die HTML ist ein Vite-Bundle (React + TypeScript, Radix UI für Dialoge
und Popover, Floating UI für die Hover-Preview, react-highlight-words
für Treffer-Markierung). Sie lädt die Notebook-Daten aus einer neben
ihr liegenden `.data.js` - funktioniert auf `file://` und auf einem
Webserver.

## Inhalt

- [Voraussetzungen](#voraussetzungen)
- [Setup](#setup)
- [Verwendung](#verwendung)
- [Viewer-Features](#viewer-features)
- [Output-Formate](#output-formate)
- [Wie die Deep-Links funktionieren](#wie-die-deep-links-funktionieren)
- [Bekannte Einschränkungen](#bekannte-einschränkungen)
- [Hinweise für Claude / Co-Autoren](#hinweise-für-claude--co-autoren)
- [Lizenz](#lizenz)

## Voraussetzungen

### Für den Export (PowerShell)

- **OneNote-Desktop** (Microsoft 365 / Office), gestartet und mit dem
  zu exportierenden Notizbuch geöffnet. Die UWP-/Store-Version stellt
  die COM-API **nicht** bereit.
- **PowerShell 5.1 in 32-bit**: OneNote-Desktop ist x86. Aus PS 7 oder
  64-bit-PS schlägt `New-Object -ComObject OneNote.Application` mit
  HRESULT 0x80004005 fehl.

  ```powershell
  C:\Windows\SysWOW64\WindowsPowerShell\v1.0\powershell.exe
  ```

- Nichts via `Install-Module` nötig - das Skript ist purer PS 5.1 +
  COM. PSScriptAnalyzer ist optional (für Lint beim Entwickeln).

### Für den Viewer-Build

- **Docker Desktop** - alles andere (Node, Vite, npm, TypeScript)
  läuft im Container. Es muss nichts lokal installiert werden.

### Dependencies (laufen alle im Container)

Runtime (in der Viewer-SPA gebündelt, siehe `app/package.json`):

| Paket                     | Wozu                                                  |
|---------------------------|-------------------------------------------------------|
| `react` / `react-dom`     | UI-Framework.                                         |
| `@radix-ui/react-dialog`  | Help-Modal + Confirm-Dialog (Focus-Trap + a11y).      |
| `@radix-ui/react-popover` | Recents-, Settings-, Scope-Selector-Popover.          |
| `@floating-ui/react`      | Hover-Preview (autoUpdate, flip, shift).              |
| `react-highlight-words`   | Treffer-Highlighting mit Custom `findChunks`.         |
| `liqe`                    | Lucene-Parser für die AND/OR-Boolean-Suche.           |

Dev-Tools (nur im Container, nicht ausgeliefert): Vite 6 +
`vite-plugin-singlefile` (Inline-Bundle), TypeScript 5, ESLint 9,
Prettier, `@vitejs/plugin-react`.

## Setup

### Erstinstallation (Schritt für Schritt)

```powershell
# 1. Repo klonen
git clone git@github.com:thomasmebes/onenote-structure-exporter.git
cd onenote-structure-exporter

# 2. Docker Desktop starten (falls nicht läuft).

# 3. Viewer-Bundle einmalig bauen - lädt im Hintergrund alle
#    npm-Pakete in einen Docker-Volume und erzeugt
#    app/dist/viewer.template.html.
docker compose -f docker/docker-compose.yml run --rm app npm run build

# 4. (Optional) VS Code Workspace öffnen - schlägt die empfohlenen
#    Extensions vor (siehe .vscode/extensions.json).
code .
```

Damit ist alles bereit. Für den eigentlichen Export:

```powershell
# 5. OneNote-Desktop öffnen, Notizbuch laden (z.B. "ON_TM").

# 6. Export starten (32-bit PowerShell!):
C:\Windows\SysWOW64\WindowsPowerShell\v1.0\powershell.exe `
    -ExecutionPolicy Bypass `
    -File .\src\Export-OneNoteStructure.ps1 `
    -NotebookName "ON_TM" -IncludeContent
```

Resultat: `onenote_struktur_links.{md,html,json,data.js}` im
Skript-Ordner. HTML doppelklicken → Viewer öffnet im Browser.

### Viewer-Bundle neu bauen (nach App-Änderungen)

```powershell
docker compose -f docker/docker-compose.yml run --rm app npm run build
```

Erzeugt `app/dist/viewer.template.html`. Diese Datei wird vom
PS-Skript als Template gelesen (`__NOTEBOOK_DATA_URL__` wird
ersetzt).

### Dev-Server (Hot-Reload für App-Entwicklung)

```powershell
docker compose -f docker/docker-compose.yml up
```

Vite läuft auf <http://localhost:5173> mit Hot-Reload. Dev-Daten
kommen aus `app/public/fixtures/notebook.json` - ein
COM-Export ist nicht nötig zum Entwickeln.

### PowerShell-Module (optional)

```powershell
Install-Module -Name PSScriptAnalyzer -Scope CurrentUser -Force
```

## Verwendung

Das Skript liegt unter [src/Export-OneNoteStructure.ps1](src/Export-OneNoteStructure.ps1).
Die vollständige Hilfe ist als Comment-Based Help hinterlegt:

```powershell
Get-Help .\src\Export-OneNoteStructure.ps1 -Detailed
```

### Convenience-Scripts

Wer immer dasselbe Notebook in denselben Ordner exportiert: in
[scripts/](scripts/) liegen zwei `.cmd`-Wrapper zum Doppelklicken:

- [scripts/regen-full.cmd](scripts/regen-full.cmd) - baut Viewer-Bundle
  via Docker und macht danach den OneNote-Voll-Export inkl. Inhalt.
  Verwendet 32-bit PS automatisch.
- [scripts/regen-html.cmd](scripts/regen-html.cmd) - Fast-Path: nur
  Bundle + HTML aus existierender JSON neu rendern (Sekunden statt
  Minuten).

Notebook-Name (`ON_TM`) und Output-Pfad sind in den Scripts oben
hardcodiert - bei Änderungen einfach editieren.

### Beispiele

Voller Export inkl. Seiteninhalt (Markdown + HTML + JSON), 32-bit:

```powershell
C:\Windows\SysWOW64\WindowsPowerShell\v1.0\powershell.exe `
    -ExecutionPolicy Bypass `
    -File .\src\Export-OneNoteStructure.ps1 `
    -NotebookName "ON_TM" -IncludeContent `
    -OutputHtml "D:\Exports\ON_TM.html"
```

Erzeugt `D:\Exports\ON_TM.html` + `D:\Exports\ON_TM.data.js`.
Die HTML in den Browser ziehen - fertig.

Schneller Re-Build der HTML aus existierender JSON (kein COM-Walk,
< 1 Sekunde):

```powershell
.\src\Export-OneNoteStructure.ps1 `
    -FromJson "D:\Exports\ON_TM.json" `
    -OutputHtml "D:\Exports\ON_TM.html"
```

Nützlich, wenn nur das Viewer-Bundle (`app/dist/viewer.template.html`)
neu gebaut wurde und die Daten gleich bleiben.

Nur Markdown:

```powershell
.\src\Export-OneNoteStructure.ps1 -NotebookName "ON_TM" `
    -OutputMarkdown "D:\Exports\ON_TM.md"
```

### Parameter (Kurzübersicht)

| Parameter           | Typ    | Default                          | Beschreibung                                                |
|---------------------|--------|----------------------------------|-------------------------------------------------------------|
| `-NotebookName`     | string | (interaktiv)                     | Name des Notizbuchs. Leer = Auswahl-Menü.                   |
| `-OutputDir`        | string | Skript-Ordner (`$PSScriptRoot`)  | Zielordner für die erzeugten Dateien.                       |
| `-Markdown`         | switch | -                                | Markdown erzeugen.                                          |
| `-Html`             | switch | -                                | HTML + `.data.js` erzeugen.                                 |
| `-Json`             | switch | -                                | JSON erzeugen.                                              |
| `-OutputMarkdown`   | string | `onenote_struktur_links.md`      | Pfad/Dateiname Markdown (impliziert `-Markdown`).           |
| `-OutputHtml`       | string | `onenote_struktur_links.html`    | Pfad/Dateiname HTML (impliziert `-Html`).                   |
| `-OutputJson`       | string | `onenote_struktur_links.json`    | Pfad/Dateiname JSON (impliziert `-Json`).                   |
| `-IncludeContent`   | switch | -                                | Plain-Text + OCR pro Seite extrahieren (für Volltextsuche). |
| `-MaxContentChars`  | int    | `7500`                           | Max. Zeichen pro Seite (kappt Content im JSON). Section-Zusammenfassung in der Konsole zeigt Gesamt-Zeichen und Anzahl gekuerzter Seiten. |
| `-FromJson`         | string | -                                | Fast-Path: HTML aus vorhandener JSON neu rendern.           |
| `-MaxLabelLength`   | int    | `0` (aus)                        | Markdown-Label-Kürzung (HTML ignoriert das).                |

Wird keiner der Switches `-Markdown`, `-Html`, `-Json` gesetzt, erzeugt
das Skript automatisch alle drei Formate.

### Konsolen-Output während des Laufs

Pro Section ein Statuseintrag mit Farbe, Seitenzahl und Dauer:

```text
[GRP] Network Management (691, 692)
  [SEC   4] Network Management (691, 692)   #B7C997   (217 Seiten) ... fertig (24.8s)
```

Bei `-IncludeContent` läuft anschliessend eine zweite Phase
("Inhalte lesen ...").

## Viewer-Features

- **Volltextsuche** über Abschnitt-Namen, Titel und Inhalt mit
  Scope-Auswahl (Checkboxen in dieser Reihenfolge, Default: alles).
  Box-Breite ist fix, Schrift schrumpft mit Label-Länge.
- **Drei Such-Modi** über Checkboxen rechts neben dem Such-Feld
  (mutually exclusive):
  - **Plain** (Default) - Teilstring-Match, case-insensitive.
  - **AND/OR** (Boolean) - Lucene-Syntax via `liqe`, z.B.
    `Debian AND Ubuntu AND ("13" OR "26")`. Operatoren nur GROSS,
    implizites AND, Phrasen in Anführungszeichen, Klammern für Gruppen.
  - **Regex** - direkt an die JS-Regex-Engine mit `i`-Flag.
- **Such-Hilfe-Panel** (`?`-Button neben den Checkboxen): right-docked,
  draggable, resizable, mit Tabs für **AND/OR** und **Regex**. Tab-Wechsel
  ändert die Panel-Grösse nicht. Alt+Klick auf eine Beispielzeile fügt
  das Pattern in die Suche ein. Offen-Zustand persistent über Reloads.
- **Recent Searches**: dedup nach Query (case-insensitive). Speichert
  Query + Scopes + Modus - Klick stellt den vollen Zustand wieder her
  und markiert automatisch den ersten Treffer. Pfeiltasten navigieren
  endlos durch die Liste. Badges in der Liste: `.*` für Regex, `&|` für
  AND/OR, `A·T·I` für Scopes (A = Abschnitt, T = Titel, I = Inhalt).
- **Such-Input**: Höhe fix, **Schrift schrumpft dynamisch** mit
  Query-Länge - lange Queries bleiben einzeilig sichtbar. Kleines `×`
  rechts im Feld leert die Eingabe.
- **Letzter Such-Zustand** (Query + Modus) wird persistiert -
  beim Neuladen ist die Suche wieder da.
- **Highlight**: Treffer in Page-Titel, Section-Namen und einem
  Content-Snippet sind markiert. Klick auf einen markierten Begriff
  kopiert ihn in die Zwischenablage.
- **Hover-Preview** auf Page-Titel: nach ~450 ms erscheint ein
  floatendes Vorschau-Fenster mit den ersten ~1400 Zeichen Inhalt.
  Funktioniert nur bei Exporten mit `-IncludeContent`.
- **Sticky-Suchleiste** mit dezenter Status-Zeile (Counter im Schweizer
  Format, z.B. `1 / 153 Treffer in 1'162 Seiten`). Mini-Pfeile ↑/↓ in
  der Status-Zeile sichtbar wenn Treffer vorhanden.
- **Klick auf eine Ergebnis-Zeile**: markiert sie als aktuellen Treffer
  (blauer Rand). Klick auf den **Titel-Link** öffnet die Seite in
  OneNote-Desktop.
- **Tastatur** (Fokus im Suchfeld):
  - `Ctrl+F` fokussiert das Suchfeld.
  - `Enter` wählt den 1. Treffer (oder öffnet den markierten Treffer
    in OneNote, wenn schon einer aktiv ist) - Fokus geht aus dem Feld
    raus, damit anschliessende Pfeiltasten direkt navigieren.
  - `Tab` springt zum 1. Treffer (Popover wird mit zu).
  - `Esc` gibt den Fokus frei (leert nicht mehr - dafür das `×`).
  - `Bild↑/Bild↓` (PageUp/PageDown) - grosse Sprünge, Schrittweite
    konfigurierbar (Default 5).
- **Tastatur** (Fokus ausserhalb des Suchfelds):
  - `↑ / ↓` - voriger / nächster Treffer.
  - `Bild↑/Bild↓` - grosse Sprünge.
  - `Ctrl+Pos1 / Ctrl+Ende` - erster / letzter Treffer.
  - `Enter` - aktuellen Treffer in OneNote öffnen.
- **Section-Filter**: Sections ohne Treffer werden ausgeblendet.
- **Section-Flash** beim Klick in der Sidebar.
- **Resizable, einklappbare Sidebar**.
- **Dark Mode** im Settings-Menü unten rechts.
- **Sprungweite Bild↑/↓** im Settings-Menü konfigurierbar (2 - 50,
  Default 5).
- **Hilfe-Button** (`?`) unten rechts neben dem Zahnrad: öffnet eine
  verschiebbare Übersicht über alle Bedienelemente. AND/OR und Regex
  in der Schnellnavigation öffnen direkt das dedizierte Such-Hilfe-Panel.
- **Alle Dialoge sind movable** (`useDraggable`-Hook), nie
  `window.confirm`.

## Output-Formate

### HTML + `.data.js`

Vite-Bundle (~200 KB) plus separate Daten-Datei. Die HTML lädt
`<base>.data.js` per `document.write` synchron aus dem gleichen
Verzeichnis. Beide Files müssen zusammen ausgeliefert werden.

### Markdown

Selbe Struktur wie früher: Inline-HTML-Section-Header, Bullet-Listen
für Seiten und Unterseiten. Lange Titel werden bei `-MaxLabelLength`
an einer Wortgrenze gekürzt.

### JSON

```jsonc
{
  "meta": {
    "notebook": "ON_TM",
    "exportedAt": "2026-05-15T11:20:43+02:00",
    "pageCount": 1164,
    "sectionCount": 23,
    "includesContent": true
  },
  "sections": [
    { "id": "...", "name": "...", "path": "...", "color": "#9595AA",
      "groupPath": ["Prüfungsvorbereitung", "01 Praktische Prüfung"] }
  ],
  "pages": [
    { "sectionId": "...", "pageId": "...", "name": "...",
      "level": 1, "order": 12, "deepLink": "onenote:...",
      "contentText": "Plain-Text inkl. OCR ..."
    }
  ]
}
```

Alle Dateien werden als **UTF-8 ohne BOM** geschrieben.

## Wie die Deep-Links funktionieren

OneNote unterscheidet zwischen zwei ID-Systemen:

1. Die **langen IDs** aus `OneNote.Application.GetHierarchy()`.
2. Die **kurzen GUIDs** in echten `onenote:`-Links - **nicht**
   ableitbar aus den langen IDs.

Das Skript fragt deshalb pro Seite die COM-API:

```powershell
$OneNote.GetHyperlinkToObject($pageId, "", [ref]$link)
```

Ergebnis: derselbe Link wie *Rechtsklick auf eine Seite > Link zur
Seite kopieren*. Funktioniert in OneNote-Desktop und in der Web-App.

Kehrseite: ein COM-Aufruf pro Seite, was die Geschwindigkeit begrenzt.

## Bekannte Einschränkungen

- **Nur OneNote-Desktop, 32-bit.** Siehe Voraussetzungen.
- **Notizbuch muss geöffnet sein** in der aktuellen OneNote-Instanz.
- **Performance ca. 5-10 Seiten/Sekunde.** Bei mehreren tausend Seiten
  + `-IncludeContent` dauert der Export Minuten. Für reine
  HTML-Updates `-FromJson` nutzen.
- **PowerShell + Encoding.** Das Skript enthält bewusst keine Emojis
  im Code. Output-Dateien dürfen sämtliche Unicode-Zeichen enthalten.

## Hinweise für Claude / Co-Autoren

Spielregeln für Beiträge (mit oder ohne Claude Code) sind in
[CLAUDE.md](CLAUDE.md) dokumentiert: PS-Skript ist Single-File,
SPA unter `app/` darf modular sein, JSON-Schema-Änderungen immer auf
beiden Seiten anfassen, UTF-8 ohne BOM, Deep-Links via COM-API,
32-bit PS für OneNote.

## Lizenz

[MIT](LICENSE) - © 2026 Thomas Mebes
