import * as Popover from "@radix-ui/react-popover";
import { forwardRef, useCallback, useRef, useState } from "react";
import type { SearchMode, SearchScopes } from "../hooks/useSearch";
import { ALL_SCOPES } from "../hooks/useSearch";
import type { RecentEntry } from "../lib/storage";
import { scopesPlaceholder } from "../lib/scopesLabel";
import { ScopeSelector } from "./ScopeSelector";

function scopeBadge(scopes: SearchScopes): string | null {
  if (
    scopes.title === ALL_SCOPES.title &&
    scopes.content === ALL_SCOPES.content &&
    scopes.section === ALL_SCOPES.section
  ) {
    return null;
  }
  const parts: string[] = [];
  if (scopes.section) parts.push("A");
  if (scopes.title) parts.push("T");
  if (scopes.content) parts.push("I");
  return parts.length ? parts.join("·") : "—";
}

function modeBadge(m: SearchMode): string | null {
  if (m === "regex") return ".*";
  if (m === "boolean") return "&|";
  return null;
}

interface SearchBarProps {
  query: string;
  onQueryChange: (q: string) => void;
  onCommit: () => void;
  onOpenCurrentMatch: () => void;
  mode: SearchMode;
  onModeChange: (m: SearchMode) => void;
  scopes: SearchScopes;
  onScopesChange: (s: SearchScopes) => void;
  recents: RecentEntry[];
  onRecentSelect: (entry: RecentEntry) => void;
  onRecentRemove: (entry: RecentEntry) => void;
  onRecentClear: () => void;
  hitCount: number;
  totalCount: number;
  isFiltering: boolean;
  currentMatchIndex: number;
  error: string | null;
  onNext: () => void;
  onPrev: () => void;
  onOpenRegexHelp: () => void;
  regexHelpOpen: boolean;
}

export const SearchBar = forwardRef<HTMLInputElement, SearchBarProps>(function SearchBar(
  {
    query,
    onQueryChange,
    onCommit,
    onOpenCurrentMatch,
    mode,
    onModeChange,
    scopes,
    onScopesChange,
    recents,
    onRecentSelect,
    onRecentRemove,
    onRecentClear,
    hitCount,
    totalCount,
    isFiltering,
    currentMatchIndex,
    error,
    onNext,
    onPrev,
    onOpenRegexHelp,
    regexHelpOpen,
  },
  ref,
) {
  const fmt = (n: number) => n.toLocaleString("de-CH");
  const counterText = isFiltering
    ? currentMatchIndex >= 0
      ? `${fmt(currentMatchIndex + 1)} / ${fmt(hitCount)} Treffer in ${fmt(totalCount)} Seiten`
      : `${fmt(hitCount)} Treffer in ${fmt(totalCount)} Seiten`
    : `Suche in ${fmt(totalCount)} Seiten`;
  const canNavigate = isFiltering && hitCount > 0;
  const hasRecent = recents.length > 0;

  const [recentsOpen, setRecentsOpen] = useState(false);
  const [inputFocused, setInputFocused] = useState(false);

  // Lokaler Ref aufs Input - kombiniert mit forwarded ref ueber Callback,
  // damit wir den Fokus aus Tastatur-Handlern wieder dorthin zurueckgeben
  // koennen.
  const localInputRef = useRef<HTMLInputElement | null>(null);
  const setInputRef = useCallback(
    (el: HTMLInputElement | null) => {
      localInputRef.current = el;
      if (typeof ref === "function") ref(el);
      else if (ref) (ref as React.MutableRefObject<HTMLInputElement | null>).current = el;
    },
    [ref],
  );

  // Refs auf die einzelnen Recent-Eintraege - fuer Pfeiltasten-Navigation.
  const recentRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function focusRecent(index: number) {
    const el = recentRefs.current[index];
    if (el) el.focus();
  }

  function handleRecentKeyDown(
    e: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    const n = recents.length;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      // Endlos: nach dem letzten zum ersten.
      focusRecent((index + 1) % n);
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      // Endlos: vor dem ersten zum letzten.
      focusRecent((index - 1 + n) % n);
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      setRecentsOpen(false);
      localInputRef.current?.focus();
    }
  }

  const isBoolean = mode === "boolean";
  const isRegex = mode === "regex";

  // Schrift schrumpft mit Query-Laenge, damit lange Queries einzeilig sichtbar
  // bleiben. Feld-Hoehe bleibt fix.
  const len = query.length;
  const fontSizeEm =
    len <= 50 ? 1.0
    : len <= 90 ? 0.9
    : len <= 130 ? 0.82
    : len <= 180 ? 0.74
    : 0.66;

  const placeholder = isBoolean
    ? "z.B. Debian AND Ubuntu AND (\"13\" OR \"26\")"
    : isRegex
      ? "z.B. (Debian|Ubuntu).*(13|26)"
      : scopesPlaceholder(scopes);

  return (
    <div className="search-bar">
      <div className="search-row">
        <ScopeSelector scopes={scopes} onChange={onScopesChange} />
        <div className="search-mode-toggles">
          <label className="search-toggle" title="AND/OR/NOT mit Klammern, z.B. test AND (foo OR bar)">
            <input
              type="checkbox"
              checked={isBoolean}
              onChange={(e) => onModeChange(e.target.checked ? "boolean" : "plain")}
            />
            AND/OR
          </label>
          <label className="search-toggle" title="Regex (case-insensitive)">
            <input
              type="checkbox"
              checked={isRegex}
              onChange={(e) => onModeChange(e.target.checked ? "regex" : "plain")}
            />
            Regex
          </label>
        </div>
        <button
          type="button"
          className={`regex-help-btn${regexHelpOpen ? " is-active" : ""}`}
          onClick={onOpenRegexHelp}
          title={
            regexHelpOpen
              ? "Such-Hilfe schliessen"
              : isBoolean
                ? "AND/OR-Hilfe oeffnen"
                : isRegex
                  ? "Regex-Hilfe oeffnen"
                  : "Such-Hilfe oeffnen (AND/OR und Regex)"
          }
          aria-label="Such-Hilfe"
          aria-pressed={regexHelpOpen}
        >
          ?
        </button>
        <Popover.Root open={recentsOpen && hasRecent} onOpenChange={setRecentsOpen}>
          <Popover.Anchor asChild>
            <div className="search-input-wrap">
              <input
                ref={setInputRef}
                type="text"
                className="search-input"
                placeholder={placeholder}
                value={query}
                style={{ fontSize: `${fontSizeEm}em` }}
                onChange={(e) => onQueryChange(e.target.value)}
                onFocus={() => setInputFocused(true)}
                onBlur={() => setInputFocused(false)}
                onClick={() => {
                  if (hasRecent) setRecentsOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    // Nicht leeren - nur Fokus rausnehmen (und ggf. die
                    // Recents-Popover schliessen).
                    setRecentsOpen(false);
                    (e.currentTarget as HTMLInputElement).blur();
                    return;
                  }
                  if (e.key === "Tab") {
                    // Tab triggert globalen Sprung zum ersten Treffer
                    // (siehe App.tsx). Popover muss hier mit zu - sonst
                    // bleibt sie nach dem Blur weiter offen.
                    setRecentsOpen(false);
                  }
                  if (e.key === "Enter") {
                    e.preventDefault();
                    onCommit();
                    onOpenCurrentMatch();
                    setRecentsOpen(false);
                    // Fokus aus dem Suchfeld nehmen. Doppelt - einmal sofort,
                    // einmal nach den React-State-Updates - damit nichts
                    // den Fokus zurueckholt.
                    const el = e.currentTarget as HTMLInputElement;
                    el.blur();
                    setTimeout(() => el.blur(), 0);
                    return;
                  }
                  // ArrowDown: wenn Recents offen - in die Liste springen.
                  if (e.key === "ArrowDown" && hasRecent) {
                    if (!recentsOpen) {
                      setRecentsOpen(true);
                      // Nach naechstem Render ersten Eintrag fokussieren.
                      setTimeout(() => focusRecent(0), 0);
                    } else {
                      e.preventDefault();
                      focusRecent(0);
                    }
                    return;
                  }
                  // ArrowUp: letzten Recent-Eintrag fokussieren (wenn offen).
                  if (e.key === "ArrowUp" && hasRecent && recentsOpen) {
                    e.preventDefault();
                    focusRecent(recents.length - 1);
                    return;
                  }
                }}
                aria-label="Suche"
              />
              {(query.length > 0 || inputFocused) && (
                <button
                  type="button"
                  className="search-clear"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onQueryChange("");
                    setRecentsOpen(false);
                  }}
                  title="Suche leeren"
                  aria-label="Suche leeren"
                  tabIndex={-1}
                >
                  ×
                </button>
              )}
              <button
                type="button"
                className="recents-toggle"
                onClick={() => setRecentsOpen((v) => !v)}
                onKeyDown={(e) => {
                  if (!hasRecent) return;
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    if (!recentsOpen) {
                      setRecentsOpen(true);
                      setTimeout(() => focusRecent(0), 0);
                    } else {
                      focusRecent(0);
                    }
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    if (!recentsOpen) {
                      setRecentsOpen(true);
                      setTimeout(() => focusRecent(recents.length - 1), 0);
                    } else {
                      focusRecent(recents.length - 1);
                    }
                  }
                }}
                disabled={!hasRecent}
                title={hasRecent ? "Letzte Suchen anzeigen" : "Noch keine letzten Suchen"}
                aria-label="Letzte Suchen"
                aria-expanded={recentsOpen}
              >
                ▾
              </button>
            </div>
          </Popover.Anchor>
          <Popover.Portal>
            <Popover.Content
              className="recents-popover"
              side="bottom"
              align="start"
              sideOffset={4}
              role="listbox"
              aria-label="Letzte Suchen"
              onOpenAutoFocus={(e) => e.preventDefault()}
            >
              <div className="recents-popover-label">Letzte Suchen</div>
              {recents.map((entry, idx) => {
                const key = `${entry.q}|${entry.mode}|${entry.scopes.title ? 1 : 0}${entry.scopes.content ? 1 : 0}${entry.scopes.section ? 1 : 0}`;
                const scopeB = scopeBadge(entry.scopes);
                const modeB = modeBadge(entry.mode);
                const tooltip = `${entry.q}${modeB ? ` · ${entry.mode}` : ""}${scopeB ? ` · ${scopeB}` : ""}`;
                return (
                  <div key={key} className="recent-row" role="option" aria-selected="false">
                    <span className="recent-row-icon" aria-hidden>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="9" />
                        <path d="M12 7v5l3 2" />
                      </svg>
                    </span>
                    <button
                      type="button"
                      ref={(el) => {
                        recentRefs.current[idx] = el;
                      }}
                      className="recent-row-text"
                      title={tooltip}
                      onKeyDown={(e) => handleRecentKeyDown(e, idx)}
                      onClick={() => {
                        onRecentSelect(entry);
                        setRecentsOpen(false);
                      }}
                    >
                      <span className="recent-row-q">{entry.q}</span>
                      {modeB && <span className="recent-row-badge" title={`Modus: ${entry.mode}`}>{modeB}</span>}
                      {scopeB && <span className="recent-row-badge" title={`Scopes: ${scopeB}`}>{scopeB}</span>}
                    </button>
                    <button
                      type="button"
                      className="recent-row-x"
                      title="Aus der Liste entfernen"
                      aria-label={`'${entry.q}' aus der Liste entfernen`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onRecentRemove(entry);
                      }}
                    >
                      ×
                    </button>
                  </div>
                );
              })}
              <hr className="recents-sep" />
              <button
                type="button"
                className="recents-clear"
                onClick={() => {
                  setRecentsOpen(false);
                  onRecentClear();
                }}
              >
                Alle letzten Suchen löschen
              </button>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      </div>
      <div className="search-status" aria-live="polite">
        {error ? (
          <span className="search-error" title={error}>
            {isBoolean ? "Ungültige Boolean-Query" : "Ungültiges Regex"}: {error}
          </span>
        ) : (
          <>
            {canNavigate && (
              <span className="search-nav-inline">
                <button
                  type="button"
                  className="search-nav-mini"
                  onClick={onPrev}
                  title="Voriger Treffer"
                  aria-label="Voriger Treffer"
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="search-nav-mini"
                  onClick={onNext}
                  title="Naechster Treffer (Enter)"
                  aria-label="Naechster Treffer"
                >
                  ↓
                </button>
              </span>
            )}
            <span className="search-counter">{counterText}</span>
          </>
        )}
      </div>
    </div>
  );
});
