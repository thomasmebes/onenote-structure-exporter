# Hinweise für Claude

Dieses Repo enthält **zwei** Teile:

1. **PowerShell-Skript** [src/Export-OneNoteStructure.ps1](src/Export-OneNoteStructure.ps1) -
   exportiert die OneNote-Hierarchie als Markdown, JSON sowie HTML +
   `.data.js`. Es ist Single-File-by-Design und der einzige
   COM-Gateway. Daneben das kleine Helfer-Skript
   [src/Update-NotebooksIndex.ps1](src/Update-NotebooksIndex.ps1)
   (Multi-Notebook-Vorbereitung).
2. **Viewer-SPA** unter [app/](app/) (Vite + React 18 + TypeScript 5,
   singlefile-Build via [docker/](docker/)) - interaktiver Viewer mit
   Volltextsuche in drei Modi (Plain / AND-OR Boolean / Regex),
   Scopes-Auswahl, Recent-Searches mit Tastatur-Navigation,
   Hover-Preview, dediziertes Such-Hilfe-Panel mit Tabs, allgemeines
   Hilfe-Fenster, Dark Mode, konfigurierbare Tastatur-Schrittweite und
   Snippet-Breite. Die SPA darf modular sein.

Für wiederkehrende Workflows liegen unter [scripts/](scripts/)
zwei Convenience-Wrapper (`regen-full.cmd` macht Viewer-Build +
COM-Export, `regen-html.cmd` macht nur Bundle + HTML aus existierender
JSON).

Die Auslieferung erfolgt als **zwei portable Dateien**: `<base>.html`
(Viewer-Bundle, ~200 KB) und `<base>.data.js` (Notebook-Daten, beliebig
gross). Die HTML lädt die `.data.js` per `document.write` synchron -
funktioniert sowohl auf `file://` als auch auf einem Webserver.

## Wichtige Spielregeln

1. **PowerShell-Skript bleibt Single-File-by-Design.**
   Nicht in Module aufsplitten, nicht "refactoren", keine Abstraktionen
   einziehen. Wenn ein Fix nötig ist, möglichst minimal-invasiv.
   Die Viewer-SPA unter `app/` ist davon nicht betroffen.

2. **Keine Emojis im PowerShell-Quelltext.**
   PS 5.1 interpretiert Dateien je nach Encoding manchmal als CP1252;
   Emojis im Quelltext brechen den Parser. Output-Dateien (Markdown,
   HTML, `.data.js`, JSON) dürfen sämtliche Unicode-Zeichen enthalten -
   sie werden als **UTF-8 ohne BOM** geschrieben.

3. **Encoding immer UTF-8 ohne BOM.**
   Beim Schreiben von Output-Files wird `System.Text.UTF8Encoding($false)`
   verwendet - nicht über `Out-File`/`Set-Content` gehen, die fügen je
   nach PS-Version eine BOM ein.

4. **Deep-Links nicht selbst zusammenbauen.**
   Die "kurzen" GUIDs in echten `onenote:`-Links sind nicht aus den
   "langen" IDs von `GetHierarchy` ableitbar. Immer
   `GetHyperlinkToObject()` der COM-API benutzen.

5. **OneNote-Desktop, nicht UWP. 32-bit PowerShell.**
   Die Store-/UWP-Variante stellt `OneNote.Application` nicht bereit.
   OneNote-Desktop ist 32-bit; die COM-Initialisierung muss aus einem
   32-bit-PowerShell laufen:
   `C:\Windows\SysWOW64\WindowsPowerShell\v1.0\powershell.exe`.
   Aus PS 7 (64-bit) kommt HRESULT 0x80004005.

6. **`-OutputDir` Default = `$PSScriptRoot`.**
   Nicht auf `Get-Location` ändern und nicht hartcodieren.

7. **JSON-Schema ist gemeinsam.**
   Vor Änderungen am Schema beide Seiten gemeinsam anfassen:
   PS-Writer (`src/Export-OneNoteStructure.ps1`) **und** App-Reader
   (`app/src/types.ts` + `app/src/lib/loadData.ts`). Sonst läuft das
   eine oder das andere stumm leer.

8. **Comment-Based-Help ist Single Source of Truth.**
   Die ausführliche Doku zu Parametern und Verhalten lebt im Header
   des Skripts. README/Changelog spiegeln nur eine Zusammenfassung -
   bei Konflikt gewinnt die Help.

9. **Fast-Path `-FromJson` nutzen, wenn nur HTML neu gebaut wird.**
   Ein voller COM-Walk inkl. `-IncludeContent` dauert mehrere Minuten.
   Wenn nur das Viewer-Bundle geändert wurde, mit dem Pfad zur
   existierenden JSON neu rendern (`-FromJson <pfad.json>`, < 1 s).

## Viewer-SPA Workflow

```powershell
# Dev (Hot-Reload, http://localhost:5173)
docker compose -f docker/docker-compose.yml up

# Production-Build (erzeugt app/dist/viewer.template.html)
docker compose -f docker/docker-compose.yml run --rm app npm run build
```

Das Template wird vom PS-Skript gelesen und um `__NOTEBOOK_DATA_URL__`
ergänzt. Die Daten landen separat in `<base>.data.js`.

## Viewer-SPA Architektur (kurz)

Code-Struktur unter [app/src/](app/src/):

- `App.tsx` - Root-State, globaler Keyboard-Handler, Komposition aller
  Komponenten.
- `components/` - SearchBar, ScopeSelector, SectionList, PageItem,
  PagePreview (Hover-Vorschau, resizable), Sidebar, HelpModal,
  SearchHelpPanel (AND/OR + Regex in einem Modal mit Tabs,
  Split-View neben main), SettingsMenu (mit NumberSetting-Pattern),
  ConfirmDialog, Toast, Highlight.
- `hooks/useSearch.ts` - Sucht & filtert Pages/Sections, baut
  Snippets. Schaltet zwischen Plain / Boolean (`liqe`) / Regex.
- `hooks/useDraggable.ts` - Title-Bar-Drag für alle Modals.
- `lib/booleanQuery.ts` - Liqe-Wrapper + eigener Evaluator für
  Substring-Match auf der Liqe-AST.
- `lib/storage.ts` - Single Source of Truth für **alles**, was
  in `localStorage` lebt (Prefix `onenote-viewer:`). `AppSettings`
  enthält `darkMode`, `saveRecentSearches`, `pageStep`,
  `snippetLength`. Bounds-Konstanten + Defaults dort definieren.
  Zusätzlich: `loadSidebarWidth/Collapsed`, `loadContentWidth`,
  `loadPreviewWidth`, `loadRegexHelpOpen`, `loadLastSearch`,
  `resetLayout()` (nur Layout-Keys), `resetAllSettings()` (alles).
- `lib/loadData.ts` - Liest `window.__NOTEBOOK_DATA__` (aus
  `.data.js`) oder Dev-Fixture.
- `types.ts` - Geteiltes JSON-Schema mit PS-Writer.

### Wichtige Patterns

- **Global-Keyboard-Handler in App.tsx**: ein zentraler `useEffect`
  hängt einen `keydown`-Listener an `window`. `isEditableTarget()`
  unterscheidet Inputs/Buttons (dort kein Hijacking der Pfeil-Tasten)
  von Body-Fokus. PageUp/PageDown wirken in beiden Fällen.
- **Skip-Scroll-Flag** (`skipNextScrollRef`): wenn currentMatchIndex
  per Klick gesetzt wird, nicht zentrieren. Bei Tastatur scrollen
  nur, wenn das Ziel nicht ohnehin sichtbar ist.
- **selectFirstAfterUpdateRef**: nach Recent-Auswahl wartet ein
  Effect, bis die neue `matchedPagesInOrder` da ist, und markiert
  dann den 1. Treffer.
- **forwardRef + Callback-Ref im Suchfeld**: erlaubt dem Parent
  Fokus zu erzwingen UND der SearchBar interne Logik (Blur nach
  Enter, Tab in Recents-Liste).
- **Dynamische Schrift-Skalierung**: Suchfeld und Scope-Selector
  setzen `fontSize` per inline style aus der Inhalts-Länge. Box-Höhe
  und -Breite sind fix. Width für Scope-Selector ist `rem` (nicht
  `em`), damit der Wert nicht mit der Schrift mitschrumpft.
- **`onenote:`-Links** werden via `window.location.href` ausgelöst -
  der Browser startet das Protokoll-Handler-App ohne die SPA zu
  unloaden.
- **UTF-8 ohne BOM** für alle Output-Files aus dem PS-Skript
  (`System.Text.UTF8Encoding($false)`).
- **Split-View Help-Panel**: `SearchHelpPanel` ist ein Flex-Item nach
  dem `content-resizer` (nicht `position: fixed`). main hat
  `flex: 0 1 auto` + `width: contentWidth`, Panel hat
  `flex: 1 1 auto`. Damit ist die *einzige* vertikale Trennlinie der
  `content-resizer` selbst: Drag verändert `contentWidth`, das Panel
  reagiert spiegelverkehrt. Beim Schliessen des Panels stellt
  `preHelpContentWidthRef` die `contentWidth` auf den Stand vor dem
  Öffnen zurück (Snapshot beim Öffnen, Restore beim Schliessen).
- **Internes Scrolling in `main`**: `.layout` ist
  `height: 100vh; overflow: hidden`, `.main` ist
  `height: 100vh; overflow-y: auto`. Der Scrollbalken erscheint
  damit am Inhalts-Rand (vor dem `content-resizer`) statt am
  Browser-Fenster-Rand. Search-Bar in main bleibt `position: sticky`,
  Sticky-Kontext ist jetzt main statt body.
- **Snippet-Längen-Boost durch Layout-Breite**:
  `effectiveSnippetLength = settings.snippetLength + boost` wobei
  `boost = max(0, (contentWidth - CONTENT_WIDTH_BOUNDS.default) / 8)`.
  Wird in `App.tsx` per `useMemo` berechnet und an `useSearch`
  übergeben. SettingsMenu zeigt den effektiven Wert als Hinweis,
  wenn er vom Setting abweicht.
- **Hover-Preview-Position via Custom-Middleware**:
  `placement: "bottom-start"` mit eigener `sectionAlignX`-Middleware
  in `PagePreview.tsx`, die das `x` der Preview auf die linke Kante
  des Section-Titles forciert. So bleibt die Vorschau genau unter
  dem Section-Block, statt über den Section-Rand hinauszuragen.
  Default-Breite = Section-Breite, eigener Resize-Griff am rechten
  Rand, persistiert via `loadPreviewWidth/savePreviewWidth`. Zeichen-
  Cap `charCapForWidth(width)` skaliert mit der Preview-Breite
  (~3.7 chars/px, geclamped 800-8000).
- **NumberSetting deferred-commit Pattern** (`SettingsMenu.tsx`):
  numerische Inputs haben lokalen Textzustand, committen erst auf
  `blur` / `Enter`. Verhindert das "tippen-clamp"-Springen
  (`100` darf nicht über `40 → 400` zur 100 werden). Ein
  `useEffect([value])` syncht den lokalen Text wenn die Quelle
  von aussen aendert - z.B. beim Drag am Content-Resizer schreibt
  sich der neue `contentWidth`-Wert live ins Settings-Feld.

## Sprache & Stil

- **Deutsch (Schweizer Rechtschreibung)** für README, CHANGELOG und
  Kommentare. `ss` statt `ß`.
- Konsolen-Output knapp, ein Eintrag pro Section, mit Dauer.
- Keine Screenshots oder Bild-Verweise im README.

## Testen ohne CI

Es gibt aktuell keine automatisierte Test-Suite. Schnelltest:

```powershell
C:\Windows\SysWOW64\WindowsPowerShell\v1.0\powershell.exe `
    -ExecutionPolicy Bypass `
    -File .\src\Export-OneNoteStructure.ps1 -IncludeContent
```

Voraussetzung: OneNote-Desktop offen, Notizbuch geladen. Prüfen ob
`onenote_struktur_links.{md,html,json,data.js}` korrekt im
Skript-Ordner erscheinen und der Viewer im Browser öffnet.

## Vor Commits

- Auf führende/nachfolgende BOMs in Output- oder Code-Dateien achten.
- Keine echten Notebook-Exports (`onenote_struktur_links.*`,
  `ON_TM.*`) committen - steht in `.gitignore`.
- `app/node_modules/` und `app/dist/` nicht committen.
- Commit-Messages folgen [Conventional Commits](https://www.conventionalcommits.org/de/)
  (`feat:`, `fix:`, `docs:`, `chore:`).

## Docker-Hygiene

Vor und nach längeren Docker-Arbeiten alte Artefakte abräumen:

```powershell
docker compose -f docker/docker-compose.yml down -v
docker container prune -f
docker image prune -f
```
