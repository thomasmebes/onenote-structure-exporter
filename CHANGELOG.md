# Changelog

Alle nennenswerten Änderungen an diesem Projekt werden in dieser Datei
dokumentiert.

Format gemäss [Keep a Changelog](https://keepachangelog.com/de/1.1.0/),
Versionsschema folgt [Semantic Versioning](https://semver.org/lang/de/).

## [Unreleased]

### Added

- **AND/OR-Boolean-Suche** (Lucene-Syntax via `liqe`): dritter Such-Modus
  neben Plain und Regex. Operatoren `AND` / `OR` / `NOT` nur in GROSS,
  implizites AND zwischen Wörtern, Klammern für Gruppen, Phrasen in
  Anführungszeichen. Match auf Teilstrings, case-insensitive.
  Beispiel: `Debian AND Ubuntu AND ("13" OR "26")`.
- **Such-Hilfe-Panel** mit Tabs für AND/OR und Regex (vorher zwei
  getrennte Modals - jetzt ein Panel, Tab-Wechsel ändert die Grösse
  nicht). `?`-Button neben den Such-Checkboxen öffnet kontextabhängig
  den passenden Tab.
- **Letzter Such-Zustand** (Query + Modus) persistiert über Reloads
  hinweg.
- **Klick auf Ergebnis-Zeile** markiert sie als aktuellen Treffer
  (blauer Rand). Klick auf den Titel-Link weiterhin = OneNote öffnen.
- **Hover-Highlight** auf Ergebnis-Zeilen.
- **× Clear-Knopf** rechts im Suchfeld, sichtbar wenn Inhalt da oder
  Feld fokussiert. Esc gibt jetzt nur den Fokus frei (leert nicht
  mehr).
- **Dynamische Schrift-Skalierung**: Such-Feld und Scope-Selector
  schrumpfen mit Inhalts-Länge - Box-Höhe/-Breite bleibt fix.
- **Globale Tastatur-Shortcuts** (Fokus ausserhalb von Inputs):
  - `↑ / ↓` voriger / nächster Treffer.
  - `Bild↑ / Bild↓` grosse Sprünge (konfigurierbare Schrittweite,
    Default 5). Aktiv auch im Suchfeld; erster Druck markiert den
    1. Treffer.
  - `Ctrl+Pos1 / Ctrl+Ende` erster / letzter Treffer.
  - `Enter` aktuellen Treffer in OneNote öffnen (gleich wie Klick
    auf Titel-Link).
  - `Tab` aus Suchfeld / Checkbox / Scope-Button springt zum
    1. Treffer (Recents-Popover wird mit geschlossen).
- **Tastatur-Navigation in der Recents-Liste**: aus dem Suchfeld
  `↓` springt in den 1. Eintrag, danach endlose `↑/↓`-Navigation;
  Esc geht zurück ins Suchfeld. Pfeil auf dem ▾-Button öffnet die
  Liste und navigiert hinein.
- **Smartes Auto-Scroll**: bei Match-Wechsel wird nur gescrollt,
  wenn das Ziel-Element nicht ohnehin sichtbar ist. Klick-Selektion
  scrollt grundsätzlich nicht.
- **Settings**:
  - **Sprungweite Bild↑/Bild↓** (PageUp/PageDown) konfigurierbar
    (2 - 50, Default 5).
  - **Treffer-Vorschau (Zeichen)** konfigurierbar - Gesamtlänge des
    Inline-Snippets (40 - 800, Default 120). Setting wird mit der
    Inhalts-Breite automatisch hochgerechnet; der effektive Wert
    erscheint als Hinweis im Settings-Menü.
- **Inhalts-Breite anpassbar**: vertikale Linie am rechten Rand des
  Content-Bereichs - genau wie der Sidebar-Resizer links - lässt sich
  ziehen. Der Wert wird in `localStorage` persistiert und kann
  zusätzlich im Settings-Menü als Zahl (px) exakt eingestellt werden;
  beim Ziehen am Resizer aktualisiert sich der Wert im Settings-Feld
  live. Snippet-Länge wächst mit (mehr Treffer-Kontext bei breitem
  Layout).
- **Hover-Vorschau** ist anpassbar: rechter Rand des Preview-Fensters
  hat einen Resize-Griff; Default-Breite = Section-Breite, mit eigener
  Persistenz. Anzahl gezeigter Zeichen wächst mit der Preview-Breite
  (von ~800 bis ~8000).
- **Hilfe-Panel als Split-View**: das AND/OR/Regex-Hilfe-Panel ist
  jetzt ein Flex-Bereich rechts neben main, kein Overlay mehr. Es
  teilt sich die *einzige* vertikale Trennlinie mit dem Content -
  Drag nach links macht das Panel breiter und main schmaler (und
  umgekehrt). Beim Schliessen wird die Inhalts-Breite wieder auf den
  Stand von vor dem Öffnen zurückgesetzt.
- **Layout-Reset-Button** unten rechts (Raster-Icon) setzt nur Sidebar,
  Panel- und Preview-Breite zurück. Sucheinstellungen und Dark-Mode
  bleiben.

### Changed

- **Esc** im Suchfeld leert nicht mehr - blurrt nur den Fokus.
  Zum Leeren das `×` rechts im Feld klicken.
- **Recent-Dedup** ist jetzt strikt nach Query (case-insensitive) -
  gleicher Suchstring ersetzt den älteren Eintrag, Scopes/Modus
  spielen für die Eindeutigkeit keine Rolle (werden aber zum Eintrag
  gespeichert).
- **Counter im Schweizer Format**: `1 / 153 Treffer in 1'162 Seiten`
  (Apostrophe als Tausender-Trennzeichen via `toLocaleString("de-CH")`).
- **Layout**: Such-Bar nutzt jetzt die volle Content-Breite (bündig
  mit den Section-Headern). Pfeil-Buttons sind als dezente Mini-Pfeile
  in die Status-Zeile unter dem Suchfeld gewandert und erscheinen nur,
  wenn Treffer da sind.
- **Hilfe-Modal aufgeräumt**: AND/OR- und Regex-Sektion sind raus, die
  entsprechenden Chips in der Schnellnavigation öffnen direkt das
  dedizierte Such-Hilfe-Panel. Doppelte Pflege vermieden.
- **Such-Bar und Section-Header bündig** in der Breite (gleiches
  `max-width` via Content-Resizer).
- **Scrollbalken läuft jetzt im Content-Bereich** (`main` ist der
  scrollende Container), nicht am Browser-Fenster-Rand. Beim Aufmachen
  des Hilfe-Panels bleibt der Scroll-Container des Inhalts intakt.
- **Hover-Vorschau-Position**: Floating-UI Custom-Middleware
  (`sectionAlignX`) richtet die Preview an der linken Section-Kante
  aus statt am Link selbst (`placement: "bottom-start"`). Verhindert,
  dass die Vorschau über den Section-Rand hinausragt.
- **NumberSetting**-Pattern in den Settings: numerische Eingaben
  haben lokalen Textzustand und committen erst bei Blur / Enter.
  Verhindert das "tippen → live-clamp → springen"-Verhalten
  (`100` → `100`, nicht über `40 → 400 → ...` zwischen Zuständen).

### Fixed

- **Hover-Preview-Sprung** beim ersten Anzeigen: CSS-Keyframe-Animation
  mit `transform: translateY(...)` kollidierte mit dem
  Floating-UI-Positions-Transform und liess das Preview-Fenster
  kurz an die linke obere Ecke zucken. Durch reine `opacity`-Transition
  ersetzt.

## [2.0.0] - 2026-05-15

**Breaking Change.** Aus dem Inline-HTML wird ein interaktiver
Single-Page-Viewer (Vite + React + TypeScript) mit Volltextsuche.
Die HTML-Output-Struktur ist nicht mehr byte-identisch mit 1.x. Der
Viewer-Bundle wird per Docker gebaut; der PS-Export bleibt der einzige
COM-Gateway und schreibt JSON sowie HTML + `.data.js`.

### Added

- Viewer-SPA unter [app/](app/) mit:
  - Volltextsuche über Abschnitt-Namen, Titel und Inhalt
    (Scope-Auswahl mit Checkboxen in dieser Reihenfolge, Default: alle).
  - Regex-Suche mit `?`-Hilfe-Panel (right-docked, draggable,
    resizable; Alt+Klick auf eine Zeile fügt das Pattern ein).
    Offen-Zustand wird über Page-Reloads hinweg gespeichert.
  - Recent-Searches: Dedup nach Query (case-insensitive) - gleiche
    Eingabe ersetzt den aelteren Eintrag unabhaengig von Scopes/Regex.
    Beim Klick wird der volle Suchzustand (Scopes + Regex-Flag)
    wiederhergestellt. Badges in der Liste: `.*` für Regex,
    `A·T·I` für die aktiven Scopes (A = Abschnitt, T = Titel, I = Inhalt).
    Eintrag-spezifisches Entfernen und "alle löschen" im Popover unter
    dem Suchfeld.
  - Treffer-Highlighting in Page-Title, Section-Name und Content-Snippet
    (`<mark>`), Klick auf eine markierte Stelle kopiert den Begriff in
    die Zwischenablage.
  - Sticky-Suchleiste mit Counter (`current / hits (von total)`).
  - Ctrl+F fokussiert die Suche; ArrowUp/Down springt zwischen
    Treffern; Enter öffnet den aktuellen Treffer in OneNote-Desktop.
  - Resizable, einklappbare Sidebar mit Section-Flash beim Klick.
    Unter dem Erzeugt-Datum stehen Gesamt-Seiten und Gesamt-Zeichen
    (de-CH Tausendertrennung). Section-Namen werden bei Section-Scope-
    Treffern in der Sidebar gehighlightet.
  - Hover-Preview auf Page-Titel: 450 ms Verzögerung, dann erscheint
    ein floatendes Vorschau-Fenster mit den ersten ~1400 Zeichen
    Inhalt; bleibt offen während die Maus auf der Vorschau ist
    (180 ms Karenz beim Verlassen).
  - Dark Mode (Toggle im Settings-Menü unten rechts).
  - Settings-Menü mit "Recent Searches speichern" und
    "Alle Einstellungen zurücksetzen" (movable Confirm-Dialog,
    nie `window.confirm`).
  - Allgemeines Hilfe-Fenster (`?`-Button unten rechts neben dem
    Zahnrad), verschiebbar, mit Übersicht über alle Bedienelemente.
- PowerShell-Parameter:
  - `-IncludeContent` aktiviert Page-Level Volltext + OCR-Extraktion
    via `OneNote.GetPageContent`.
  - `-MaxContentChars` (Default 7500) kappt den extrahierten Text pro
    Seite. Die Section-Zusammenfassung in der Konsole zeigt die Anzahl
    Zeichen und wieviele Seiten ueber dem Limit lagen und gekuerzt
    wurden.
  - `-FromJson <pfad.json>` Fast-Path: rendert HTML + `.data.js` aus
    einer existierenden JSON neu, ohne COM-Walk (<1 s).
- Externes Daten-Format: HTML lädt `<base>.data.js` per `document.write`
  synchron - funktioniert auf `file://` und auf einem Webserver.
- Docker-Setup unter [docker/](docker/) (Dockerfile + Compose, Node 20,
  Hot-Reload via `usePolling`, named Volume für `node_modules`).
- `.gitattributes` mit `eol=lf` für `app/**` und `docker/**`.
- Convenience-Wrapper unter [scripts/](scripts/):
  - `regen-full.cmd` - baut Viewer-Bundle via Docker und macht danach
    den OneNote-Voll-Export inkl. Inhalt. Loop ueber `%NOTEBOOKS%`,
    Default-Export passt `-MaxContentChars 0` (unbegrenzt) an.
  - `regen-html.cmd` - Fast-Path: nur Bundle + HTML aus existierender
    JSON neu rendern (auch hier Loop pro Notebook).
- Multi-Notebook-Vorbereitung (PS-Seite):
  - `src/Update-NotebooksIndex.ps1` liest alle `*.json` im Output-Dir
    und schreibt `notebooks.js` (`window.__NOTEBOOKS__ = [...]`) sowie
    `notebooks.json` als Index. Wird von beiden Convenience-Scripts
    am Ende aufgerufen.
  - Viewer ist heute noch single-notebook; Selector im UI folgt,
    sobald ein zweites Notebook tatsaechlich exportiert wird.

### Changed

- HTML-Generierung im PS-Skript ersetzt durch Template-Inject:
  `app/dist/viewer.template.html` wird gelesen, der Daten-Platzhalter
  ersetzt und neben der HTML das `.data.js` geschrieben.
- JSON-Schema erweitert: `meta` (notebook, exportedAt, includesContent,
  pageCount, sectionCount), separate `sections` und `pages` Arrays
  inkl. `groupPath`, `color`, optionalem `contentText`.
- UI-Komponenten auf etablierte Bibliotheken migriert (statt
  hand-rolled Click-Outside/Escape/Focus-Trap):
  - **Radix Dialog** fuer Confirm- und Help-Modal (a11y + Focus-Trap).
  - **Radix Popover** fuer Recents-, Settings- und Scope-Selector
    (Auto-Positioning, Anchor-Width-Matching ueber
    `--radix-popper-anchor-width`).
  - **Floating UI** fuer die Hover-Preview (autoUpdate, flip, shift,
    offset; `strategy: "fixed"` + `isPositioned`-Gate verhindert
    Flicker beim ersten Render).
  - **react-highlight-words** fuer das Treffer-Highlighting mit
    Custom-`findChunks` fuer Regex.
- Bundle ~64 KB → ~90 KB gzip durch die Bibliotheken; Tradeoff
  gegen ~200 Zeilen entfallene Boilerplate.

### Removed

- Inline-HTML-Generierung (`Walk-Node` HTML-Branch) aus dem PS-Skript.
- `Get-ContrastTextColor`, `Make-Slug`, `Escape-Html` als PS-Funktionen
  (TS-Ports in `app/src/lib/`).
- Parameter `-MaxLabelLength` für HTML-Output wirkungslos (CSS
  `text-overflow: ellipsis` übernimmt das im Browser); für Markdown
  bleibt das Verhalten erhalten.

## [1.0.0] - 2026-05-15

### Added

- Erstes öffentliches Release des **OneNote Structure Exporter**.
- HTML-Export mit Sticky-Sidebar und Section-Index.
- Markdown-Export mit Inline-HTML-Section-Headern.
- JSON-Export als Flat-Liste aller Seiten (für Lookups und Automation).
- Farbige Section-Header mit automatischer Hell-/Dunkel-Kontrast-Wahl
  der Schriftfarbe (Luminanz-Schwelle).
- Deep-Links zu jeder Seite über `GetHyperlinkToObject` der
  OneNote-COM-API (identisch mit "Link zur Seite kopieren").
- Interaktive Notebook-Auswahl, wenn kein `-NotebookName` übergeben wird.
- Konfigurierbarer Output (Zielordner, Dateinamen, Format-Switches,
  maximale Labellänge mit Wortgrenzen-Kürzung).
- UTF-8-ohne-BOM-Output für saubere Darstellung von Umlauten und
  Sonderzeichen.

[2.0.0]: https://github.com/thomasmebes/onenote-structure-exporter/releases/tag/v2.0.0
[1.0.0]: https://github.com/thomasmebes/onenote-structure-exporter/releases/tag/v1.0.0
