import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { loadNotebookData } from "./lib/loadData";
import { useSearch, ALL_SCOPES, type SearchMode, type SearchScopes } from "./hooks/useSearch";
import { SearchBar } from "./components/SearchBar";
import { Sidebar } from "./components/Sidebar";
import { SectionList } from "./components/SectionList";
import { Toast } from "./components/Toast";
import { SearchHelpPanel, type SearchHelpTab } from "./components/SearchHelpPanel";
import { SettingsMenu } from "./components/SettingsMenu";
import { HelpModal } from "./components/HelpModal";
import { ConfirmDialog } from "./components/ConfirmDialog";
import {
  loadRecentEntries,
  addRecentEntry,
  removeRecentEntry,
  clearRecentEntries,
  loadScopes,
  saveScopes,
  loadSidebarWidth,
  saveSidebarWidth,
  loadSidebarCollapsed,
  saveSidebarCollapsed,
  loadSettings,
  saveSettings,
  resetLayout,
  loadContentWidth,
  saveContentWidth,
  CONTENT_WIDTH_BOUNDS,
  loadRegexHelpOpen,
  saveRegexHelpOpen,
  loadLastSearch,
  saveLastSearch,
  resetAllSettings,
  type AppSettings,
  type RecentEntry,
  SIDEBAR_BOUNDS,
} from "./lib/storage";

export function App() {
  const data = useMemo(() => loadNotebookData(), []);
  const lastSearch = useMemo(() => loadLastSearch(), []);
  const [query, setQuery] = useState(() => lastSearch?.query ?? "");
  const [mode, setMode] = useState<SearchMode>(() => lastSearch?.mode ?? "plain");
  const [scopes, setScopes] = useState<SearchScopes>(() => loadScopes() ?? ALL_SCOPES);
  const [recents, setRecents] = useState<RecentEntry[]>(() => loadRecentEntries());
  const [currentMatchIndex, setCurrentMatchIndex] = useState(-1);
  const [toast, setToast] = useState<string | null>(null);
  const [searchHelpOpen, setSearchHelpOpen] = useState<boolean>(() => loadRegexHelpOpen());
  const [searchHelpTab, setSearchHelpTab] = useState<SearchHelpTab>("andor");
  const [helpOpen, setHelpOpen] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message: string;
    onConfirm: () => void;
    danger?: boolean;
  } | null>(null);
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => loadSidebarWidth());
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => loadSidebarCollapsed());
  const [contentWidth, setContentWidth] = useState<number>(() => loadContentWidth());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const inputRef = useRef<HTMLInputElement>(null);

  // Settings persistieren + Body-Klasse fuer Dark-Mode setzen
  useEffect(() => {
    saveSettings(settings);
    document.body.classList.toggle("dark-mode", settings.darkMode);
  }, [settings]);

  useEffect(() => {
    saveRegexHelpOpen(searchHelpOpen);
  }, [searchHelpOpen]);

  // Wenn der User "Letzte Suchen speichern" deaktiviert: bestehende rauswerfen.
  useEffect(() => {
    if (!settings.saveRecentSearches) {
      clearRecentEntries();
      setRecents([]);
    }
  }, [settings.saveRecentSearches]);

  useEffect(() => { saveSidebarWidth(sidebarWidth); }, [sidebarWidth]);
  useEffect(() => { saveSidebarCollapsed(sidebarCollapsed); }, [sidebarCollapsed]);
  useEffect(() => { saveContentWidth(contentWidth); }, [contentWidth]);

  // Content-Breite vor dem Oeffnen des Hilfe-Panels merken, damit beim
  // Schliessen das alte Layout (gleiche main-Breite, kein Panel) wieder
  // hergestellt wird. Beim Resize waehrend Panel offen wird die "vor-Panel"-
  // Breite also nicht ueberschrieben.
  const preHelpContentWidthRef = useRef<number | null>(null);
  useEffect(() => {
    if (searchHelpOpen) {
      if (preHelpContentWidthRef.current === null) {
        preHelpContentWidthRef.current = contentWidth;
      }
    } else if (preHelpContentWidthRef.current !== null) {
      const restore = preHelpContentWidthRef.current;
      preHelpContentWidthRef.current = null;
      setContentWidth(restore);
    }
    // Absichtlich nur auf searchHelpOpen reagieren - die Capture-Logik
    // soll genau am Open/Close-Flank passieren.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchHelpOpen]);

  // Content-Breite per Drag rechts neben dem main-Bereich anpassen.
  const onContentResizeMouseDown = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = contentWidth;
    function move(ev: MouseEvent) {
      const next = startWidth + (ev.clientX - startX);
      setContentWidth(
        Math.max(CONTENT_WIDTH_BOUNDS.min, Math.min(CONTENT_WIDTH_BOUNDS.max, next)),
      );
    }
    function up() {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    }
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
    document.body.style.cursor = "ew-resize";
    document.body.style.userSelect = "none";
  }, [contentWidth]);

  const onSidebarResize = useCallback((newWidth: number) => {
    setSidebarWidth(Math.max(SIDEBAR_BOUNDS.min, Math.min(SIDEBAR_BOUNDS.max, newWidth)));
  }, []);

  const totalChars = useMemo(
    () => data.pages.reduce((sum, p) => sum + (p.contentText?.length ?? 0), 0),
    [data.pages],
  );

  // Effektive Snippet-Laenge: User-Setting + Bonus durch breiteres Content-
  // Layout. Default-Content-Breite ist 1000 px - dort entspricht die effektive
  // Laenge exakt dem User-Wert. Jedes Px daruber bringt ~1 Zeichen mehr.
  // So fuellt sich der inline Snippet automatisch, wenn man rechts aufzieht.
  const effectiveSnippetLength = useMemo(() => {
    const base = settings.snippetLength;
    const boost = Math.max(0, Math.floor((contentWidth - CONTENT_WIDTH_BOUNDS.default) / 8));
    return base + boost;
  }, [settings.snippetLength, contentWidth]);

  const search = useSearch(
    data.pages,
    data.sections,
    query,
    mode,
    scopes,
    effectiveSnippetLength,
  );

  // Scopes persistieren, wann immer sie sich aendern.
  useEffect(() => {
    saveScopes(scopes);
  }, [scopes]);

  // Letzten Such-Zustand (Query + Mode) persistieren, damit beim Reload
  // alles wieder so steht wie zuletzt verwendet.
  useEffect(() => {
    saveLastSearch({ query, mode });
  }, [query, mode]);

  // Recent-Commit (manuell - typischerweise auf Enter). Speichert auch die
  // dazugehoerigen Scopes + Mode mit, damit beim Klick auf einen
  // Eintrag der vollstaendige Such-State wiederhergestellt werden kann.
  const commitQuery = useCallback(() => {
    if (!settings.saveRecentSearches) return;
    const t = query.trim();
    if (!t) return;
    setRecents(addRecentEntry({ q: t, scopes, mode }));
  }, [query, scopes, mode, settings.saveRecentSearches]);

  // Zusaetzlich automatisch nach 1.5 s Tipp-Pause speichern.
  useEffect(() => {
    if (!settings.saveRecentSearches) return;
    const t = query.trim();
    if (!t) return;
    const id = window.setTimeout(() => {
      setRecents(addRecentEntry({ q: t, scopes, mode }));
    }, 1500);
    return () => window.clearTimeout(id);
  }, [query, scopes, mode, settings.saveRecentSearches]);

  // Geordnete Liste der matchenden Page-IDs - notwendig fuer F3/Pfeil-Navigation.
  const matchedPagesInOrder = useMemo(
    () => data.pages.filter((p) => search.matchingPageIds.has(p.pageId)),
    [data.pages, search.matchingPageIds],
  );

  // Bei jeder Query- / Modus-Aenderung den Match-Index zuruecksetzen.
  useEffect(() => {
    setCurrentMatchIndex(-1);
  }, [query, mode, scopes.title, scopes.content, scopes.section]);

  // Wenn ein Recent ausgewaehlt wurde -> sobald die neuen Treffer berechnet
  // sind, den ersten markieren UND den Fokus aus dem Eingabefeld nehmen.
  useEffect(() => {
    if (!selectFirstAfterUpdateRef.current) return;
    if (matchedPagesInOrder.length === 0) return;
    selectFirstAfterUpdateRef.current = false;
    setCurrentMatchIndex(0);
    // Fokus weg vom Suchfeld - damit anschliessende Pfeiltasten die
    // Match-Navigation triggern.
    inputRef.current?.blur();
  }, [matchedPagesInOrder]);

  // Bei Klick-Selektion soll NICHT automatisch gescrollt werden - die Zeile
  // ist ja schon im Blick. Tastatur-Navigation scrollt weiterhin.
  const skipNextScrollRef = useRef(false);

  // Nach Recent-Auswahl: ersten Treffer markieren sobald die neue
  // matchedPagesInOrder fuer die neue Query berechnet ist.
  const selectFirstAfterUpdateRef = useRef(false);

  // Match-Index wechselt -> zur entsprechenden Seite scrollen, aber nur wenn
  // das Element nicht ohnehin schon sichtbar ist. Bei Klick-Selektionen wird
  // ueber skipNextScrollRef zusaetzlich ganz uebersprungen.
  useEffect(() => {
    if (currentMatchIndex < 0) return;
    const p = matchedPagesInOrder[currentMatchIndex];
    if (!p) return;
    if (skipNextScrollRef.current) {
      skipNextScrollRef.current = false;
      return;
    }
    const el = document.getElementById(`page-${p.pageId}`);
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const vh = window.innerHeight || document.documentElement.clientHeight;
    // Die sticky Search-Bar deckt ca. die obersten 90px ab - innerhalb der
    // bleibt das Element sichtbar, aber halb verdeckt. Erst wenn weniger als
    // 60px Rand zur Search-Bar bleiben oder die Zeile unten rausfaellt, scrollen.
    const TOP_BUFFER = 90;
    const BOTTOM_BUFFER = 40;
    const fullyVisible =
      rect.top >= TOP_BUFFER && rect.bottom <= vh - BOTTOM_BUFFER;
    if (fullyVisible) return;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [currentMatchIndex, matchedPagesInOrder]);

  const goNext = useCallback(() => {
    setCurrentMatchIndex((prev) => {
      if (matchedPagesInOrder.length === 0) return -1;
      if (prev < 0) return 0;
      return (prev + 1) % matchedPagesInOrder.length;
    });
  }, [matchedPagesInOrder.length]);

  const goPrev = useCallback(() => {
    setCurrentMatchIndex((prev) => {
      const n = matchedPagesInOrder.length;
      if (n === 0) return -1;
      if (prev < 0) return n - 1;
      return (prev - 1 + n) % n;
    });
  }, [matchedPagesInOrder.length]);

  const goFirst = useCallback(() => {
    if (matchedPagesInOrder.length === 0) return;
    setCurrentMatchIndex(0);
  }, [matchedPagesInOrder.length]);

  const goLast = useCallback(() => {
    const n = matchedPagesInOrder.length;
    if (n === 0) return;
    setCurrentMatchIndex(n - 1);
  }, [matchedPagesInOrder.length]);

  const resetView = useCallback(() => {
    setQuery("");
    setCurrentMatchIndex(-1);
    if (window.location.hash) {
      history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    inputRef.current?.focus();
  }, []);

  // Recent-Klick: nicht nur die Query, sondern auch Scopes + Mode restoren.
  // Zusaetzlich Flag setzen, damit der erste Treffer markiert UND das Input
  // unscharf gestellt wird, sobald die neue Matchliste vorliegt - so wandert
  // der Fokus visuell von der Suchleiste in die Ergebnisliste.
  const onRecentSelect = useCallback((entry: RecentEntry) => {
    selectFirstAfterUpdateRef.current = true;
    setQuery(entry.q);
    setScopes(entry.scopes);
    setMode(entry.mode);
    // KEIN inputRef.focus() hier - der Fokus soll aus dem Eingabefeld weg.
  }, []);

  const onRecentRemove = useCallback((entry: RecentEntry) => {
    setRecents(removeRecentEntry(entry.q));
  }, []);

  const onRecentClear = useCallback(() => {
    setConfirmDialog({
      title: "Alle letzten Suchen löschen?",
      message: "Alle gespeicherten Suchbegriffe werden aus dem Speicher entfernt.",
      danger: true,
      onConfirm: () => {
        clearRecentEntries();
        setRecents([]);
        setConfirmDialog(null);
      },
    });
  }, []);

  const onResetLayout = useCallback(() => {
    setConfirmDialog({
      title: "Layout zurücksetzen?",
      message:
        "Sidebar-Breite/-Zustand, Such-Hilfe-Panel-Breite und Hover-Vorschau-Breite werden auf Default zurückgesetzt. Recent-Suchen, Dark Mode und andere Einstellungen bleiben erhalten.",
      onConfirm: () => {
        resetLayout();
        setSidebarWidth(SIDEBAR_BOUNDS.default);
        setSidebarCollapsed(false);
        setSearchHelpOpen(false);
        setContentWidth(CONTENT_WIDTH_BOUNDS.default);
        setConfirmDialog(null);
        setToast("Layout zurückgesetzt");
      },
    });
  }, []);

  const onResetAll = useCallback(() => {
    setConfirmDialog({
      title: "Alle Einstellungen zurücksetzen?",
      message:
        "Theme, letzte Suchen, Panel-Breiten und alle anderen Einstellungen werden auf die Defaults zurückgesetzt. Die Seite wird neu geladen.",
      danger: true,
      onConfirm: () => {
        resetAllSettings();
        window.location.reload();
      },
    });
  }, []);

  const onMarkClick = useCallback((term: string) => {
    if (!term) return;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(term).then(
        () => setToast(`Kopiert: "${term}" - in OneNote Ctrl+F + Ctrl+V`),
        () => setToast(`Konnte "${term}" nicht in die Zwischenablage kopieren`),
      );
    } else {
      setToast(`Zwischenablage nicht verfuegbar - Begriff: "${term}"`);
    }
  }, []);

  // Klick auf eine Zeile (nicht auf den Link) -> Zeile als aktuellen Treffer
  // markieren. Wenn die Page nicht in den Treffern ist (z.B. alle ohne Filter
  // sichtbar), trotzdem als "current" markieren - Index = ihre Position in
  // matchedPagesInOrder, falls vorhanden, sonst nichts tun.
  const onSelectPage = useCallback((pageId: string) => {
    const idx = matchedPagesInOrder.findIndex((p) => p.pageId === pageId);
    if (idx >= 0) {
      skipNextScrollRef.current = true;
      setCurrentMatchIndex(idx);
    }
  }, [matchedPagesInOrder]);

  const openCurrentMatch = useCallback(() => {
    // Wenn noch kein Treffer markiert ist, ersten markieren (NICHT oeffnen).
    // Erst beim naechsten Enter wird der markierte Treffer in OneNote
    // geoeffnet. So bleibt das erste Enter eine reine "Auswahl-Aktion".
    if (currentMatchIndex < 0) {
      if (matchedPagesInOrder.length > 0) {
        setCurrentMatchIndex(0);
      }
      return;
    }
    const p = matchedPagesInOrder[currentMatchIndex];
    if (!p?.deepLink) return;
    window.location.href = p.deepLink;
  }, [currentMatchIndex, matchedPagesInOrder]);

  // Globale Tastatur-Shortcuts:
  // - Ctrl/Cmd+F: Suchfeld fokussieren (faengt Browser-Suche ab).
  // - Pfeil hoch/runter: vor/zurueck im Match (nur wenn Fokus NICHT
  //   in einem Eingabefeld - dort soll der Cursor sich bewegen).
  useEffect(() => {
    function isEditableTarget(target: EventTarget | null): boolean {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
      if (target.isContentEditable) return true;
      // Scope-Selector-Button & andere Buttons - dort Pfeile nicht abfangen,
      // sie haben evtl. eigene Bedeutung (Popover-Navigation).
      if (tag === "BUTTON") return true;
      return false;
    }
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && (e.key === "f" || e.key === "F")) {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
        return;
      }
      const inField = isEditableTarget(e.target);
      // Tab im oberen Bedien-Block (Input / Checkbox / Scope-Button / Hilfe-Button)
      // springt zum ersten Treffer - statt zum naechsten Fokus-Element.
      if (e.key === "Tab" && !e.shiftKey && inField && matchedPagesInOrder.length > 0) {
        e.preventDefault();
        goFirst();
        if (e.target instanceof HTMLElement) e.target.blur();
        return;
      }
      // Ctrl+Home / Ctrl+End: erstes / letztes Ergebnis (nur ausserhalb von Inputs).
      if ((e.ctrlKey || e.metaKey) && !inField) {
        if (e.key === "Home") {
          e.preventDefault();
          goFirst();
          return;
        }
        if (e.key === "End") {
          e.preventDefault();
          goLast();
          return;
        }
      }
      // Enter ausserhalb eines Inputs: aktuellen Treffer in OneNote oeffnen
      // (gleich wie Klick auf den Titel-Link). Wenn noch nichts markiert ist,
      // waehlt openCurrentMatch automatisch den ersten Treffer aus.
      if (e.key === "Enter" && !inField) {
        if (matchedPagesInOrder.length === 0) return;
        e.preventDefault();
        openCurrentMatch();
        return;
      }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (inField) return;
        e.preventDefault();
        if (e.key === "ArrowDown") goNext();
        else goPrev();
        return;
      }
      // PageDown / PageUp: groessere Spruenge, immer ein Treffer markiert.
      // Erster Druck (noch kein Treffer aktiv) springt zum 1. bzw. letzten
      // Treffer. Folge-Drucke gehen um die konfigurierte Schrittweite weiter.
      // Funktioniert auch im Suchfeld.
      if (e.key === "PageDown" || e.key === "PageUp") {
        const n = matchedPagesInOrder.length;
        if (n === 0) return;
        e.preventDefault();
        const step = settings.pageStep;
        setCurrentMatchIndex((prev) => {
          if (e.key === "PageDown") {
            if (prev < 0) return 0;
            return Math.min(n - 1, prev + step);
          }
          // PageUp
          if (prev < 0) return n - 1;
          return Math.max(0, prev - step);
        });
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    goNext,
    goPrev,
    goFirst,
    goLast,
    matchedPagesInOrder.length,
    settings.pageStep,
    currentMatchIndex,
    openCurrentMatch,
  ]);

  // Beim ersten Render Suchfeld autofokussieren.
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Browser-Tab-Titel = Notebook-Name.
  useEffect(() => {
    if (data.meta.notebook) {
      document.title = data.meta.notebook;
    }
  }, [data.meta.notebook]);

  const currentMatchPageId =
    currentMatchIndex >= 0 && matchedPagesInOrder[currentMatchIndex]
      ? matchedPagesInOrder[currentMatchIndex].pageId
      : null;

  if (!data.meta.notebook || data.pages.length === 0) {
    return (
      <div className="no-data">
        <h1>Keine Daten geladen</h1>
        <p>
          Dieses HTML enthaelt noch kein eingebettetes Notebook-JSON. Mit dem PS-Skript generieren
          oder die Dev-Fixture verwenden.
        </p>
      </div>
    );
  }

  return (
    <div className="layout">
      <Sidebar
        notebookName={data.meta.notebook}
        exportedAt={data.meta.exportedAt}
        totalPages={data.pages.length}
        totalChars={totalChars}
        sections={data.sections}
        matchingSectionIds={search.matchingSectionIds}
        matchCountBySection={search.matchCountBySection}
        sectionNameMatches={search.sectionNameMatches}
        highlightTerms={search.highlightTerms}
        isRegex={mode === "regex"}
        isFiltering={search.isFiltering}
        onReset={resetView}
        width={sidebarWidth}
        collapsed={sidebarCollapsed}
        onToggleCollapsed={() => setSidebarCollapsed((v) => !v)}
        onResize={onSidebarResize}
      />
      <main className="main" style={{ width: `${contentWidth}px` }}>
        <SearchBar
          ref={inputRef}
          query={query}
          onQueryChange={setQuery}
          onCommit={commitQuery}
          onOpenCurrentMatch={openCurrentMatch}
          mode={mode}
          onModeChange={setMode}
          scopes={scopes}
          onScopesChange={setScopes}
          recents={recents}
          onRecentSelect={onRecentSelect}
          onRecentRemove={onRecentRemove}
          onRecentClear={onRecentClear}
          hitCount={search.hitCount}
          totalCount={data.pages.length}
          isFiltering={search.isFiltering}
          currentMatchIndex={currentMatchIndex}
          error={search.error}
          onNext={goNext}
          onPrev={goPrev}
          onOpenRegexHelp={() => {
            // Toggle: ist offen -> schliessen. Sonst oeffnen mit Tab passend zum Modus.
            if (searchHelpOpen) {
              setSearchHelpOpen(false);
              return;
            }
            setSearchHelpTab(mode === "regex" ? "regex" : "andor");
            setSearchHelpOpen(true);
          }}
          regexHelpOpen={searchHelpOpen}
        />
        <SectionList
          sections={data.sections}
          pages={data.pages}
          matchingPageIds={search.matchingPageIds}
          matchingSectionIds={search.matchingSectionIds}
          snippets={search.snippets}
          titleMatches={search.titleMatches}
          sectionNameMatches={search.sectionNameMatches}
          highlightTerms={search.highlightTerms}
          isRegex={mode === "regex"}
          isFiltering={search.isFiltering}
          currentMatchPageId={currentMatchPageId}
          onMarkClick={onMarkClick}
          onSelectPage={onSelectPage}
        />
      </main>
      <div
        className="content-resizer"
        onMouseDown={onContentResizeMouseDown}
        title={searchHelpOpen
          ? "Trennlinie - ziehen aendert Aufteilung zwischen Content und Hilfe-Panel"
          : "Inhalts-Breite anpassen (ziehen)"}
        aria-label="Inhalts-Breite anpassen"
        role="separator"
      />
      <SearchHelpPanel
        open={searchHelpOpen}
        initialTab={searchHelpTab}
        onClose={() => setSearchHelpOpen(false)}
        onInsertPattern={(pattern, tab) => {
          // Panel bleibt offen. Modus richtet sich danach, welcher Tab aktiv war.
          setMode(tab === "regex" ? "regex" : "boolean");
          setQuery(pattern);
        }}
      />
      <div className="floating-actions">
        <button
          type="button"
          className="help-toggle"
          onClick={() => setHelpOpen((v) => !v)}
          title="Hilfe &amp; Bedienung"
          aria-label="Hilfe"
          aria-expanded={helpOpen}
        >
          ?
        </button>
        <button
          type="button"
          className="layout-reset-toggle"
          onClick={onResetLayout}
          title="Layout zurücksetzen (Sidebar, Panel- und Vorschau-Breiten)"
          aria-label="Layout zurücksetzen"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M3 3h7v7H3z" />
            <path d="M14 3h7v7h-7z" />
            <path d="M14 14h7v7h-7z" />
            <path d="M3 14h7v7H3z" />
          </svg>
        </button>
        <SettingsMenu
          settings={settings}
          onChange={setSettings}
          onResetAll={onResetAll}
          effectiveSnippetLength={effectiveSnippetLength}
          contentWidth={contentWidth}
          onContentWidthChange={setContentWidth}
        />
      </div>
      <HelpModal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        onOpenSearchHelp={(tab) => {
          setSearchHelpTab(tab);
          setSearchHelpOpen(true);
        }}
      />
      <ConfirmDialog
        open={confirmDialog !== null}
        title={confirmDialog?.title ?? ""}
        message={confirmDialog?.message ?? ""}
        confirmLabel={confirmDialog?.danger ? "Löschen" : "OK"}
        cancelLabel="Abbrechen"
        danger={confirmDialog?.danger}
        onConfirm={() => confirmDialog?.onConfirm()}
        onCancel={() => setConfirmDialog(null)}
      />
      <Toast message={toast} onClose={() => setToast(null)} />
    </div>
  );
}
