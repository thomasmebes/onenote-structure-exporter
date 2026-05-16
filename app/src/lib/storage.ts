// Wrapper um localStorage, der bei file:// nicht crasht (Browser kann
// localStorage verweigern, z.B. im Private-Mode oder bei restriktiven
// Settings). Alle Fehler werden geschluckt - persistieren ist ein
// Nice-to-have, nicht kritisch.

const PREFIX = "onenote-viewer:";

export function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw == null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // ignore
  }
}

const RECENT_KEY = "recent-entries";
const RECENT_MAX = 12;

import type { SearchMode, SearchScopes } from "../hooks/useSearch";

export interface RecentEntry {
  q: string;
  scopes: SearchScopes;
  mode: SearchMode;
  /** Zeitstempel beim Speichern - aktuell nicht angezeigt, hilft Debugging. */
  ts: number;
}

function isValidMode(v: unknown): v is SearchMode {
  return v === "plain" || v === "regex" || v === "boolean";
}

function isValidEntry(x: unknown): x is RecentEntry {
  if (!x || typeof x !== "object") return false;
  const e = x as Partial<RecentEntry> & { isRegex?: boolean };
  if (
    typeof e.q !== "string" ||
    e.q.length === 0 ||
    typeof e.scopes !== "object" ||
    e.scopes == null ||
    typeof (e.scopes as SearchScopes).title !== "boolean" ||
    typeof (e.scopes as SearchScopes).content !== "boolean" ||
    typeof (e.scopes as SearchScopes).section !== "boolean"
  ) {
    return false;
  }
  // Backward-compat: alte Entries hatten isRegex statt mode.
  if (!isValidMode(e.mode)) {
    if (typeof e.isRegex === "boolean") {
      (e as RecentEntry).mode = e.isRegex ? "regex" : "plain";
      return true;
    }
    return false;
  }
  return true;
}

export function loadRecentEntries(): RecentEntry[] {
  const v = loadJson<unknown>(RECENT_KEY, []);
  if (!Array.isArray(v)) return [];
  return v.filter(isValidEntry).slice(0, RECENT_MAX);
}

export function addRecentEntry(entry: Omit<RecentEntry, "ts">): RecentEntry[] {
  const q = entry.q.trim();
  if (!q) return loadRecentEntries();
  const full: RecentEntry = { ...entry, q, ts: Date.now() };
  const existing = loadRecentEntries();
  // Dedup: gleiche Query (case-insensitive) zaehlt als selber Eintrag,
  // unabhaengig von Scopes/Regex-Flag. Neuer Eintrag ersetzt aelteren.
  const qLower = full.q.toLowerCase();
  const deduped = [full, ...existing.filter((e) => e.q.toLowerCase() !== qLower)].slice(0, RECENT_MAX);
  saveJson(RECENT_KEY, deduped);
  return deduped;
}

export function removeRecentEntry(q: string): RecentEntry[] {
  const existing = loadRecentEntries();
  const qLower = q.toLowerCase();
  const filtered = existing.filter((e) => e.q.toLowerCase() !== qLower);
  saveJson(RECENT_KEY, filtered);
  return filtered;
}

export function clearRecentEntries(): void {
  saveJson(RECENT_KEY, []);
}

// Backward-Compat-Aliases (alte Namen, jetzt auf Entries gemappt)
export function loadRecentQueries(): string[] {
  return loadRecentEntries().map((e) => e.q);
}

export function clearRecentQueries(): void {
  clearRecentEntries();
}

const SIDEBAR_WIDTH_KEY = "sidebar-width";
const SIDEBAR_COLLAPSED_KEY = "sidebar-collapsed";
const SIDEBAR_DEFAULT_WIDTH = 320;
const SIDEBAR_MIN = 180;
const SIDEBAR_MAX = 640;

export function loadSidebarWidth(): number {
  const v = loadJson<unknown>(SIDEBAR_WIDTH_KEY, SIDEBAR_DEFAULT_WIDTH);
  const n = typeof v === "number" ? v : SIDEBAR_DEFAULT_WIDTH;
  return Math.max(SIDEBAR_MIN, Math.min(SIDEBAR_MAX, n));
}

export function saveSidebarWidth(width: number): void {
  saveJson(SIDEBAR_WIDTH_KEY, Math.max(SIDEBAR_MIN, Math.min(SIDEBAR_MAX, width)));
}

export const SIDEBAR_BOUNDS = { min: SIDEBAR_MIN, max: SIDEBAR_MAX, default: SIDEBAR_DEFAULT_WIDTH };

export function loadSidebarCollapsed(): boolean {
  return loadJson<boolean>(SIDEBAR_COLLAPSED_KEY, false) === true;
}

export function saveSidebarCollapsed(collapsed: boolean): void {
  saveJson(SIDEBAR_COLLAPSED_KEY, collapsed);
}

export interface AppSettings {
  darkMode: boolean;
  saveRecentSearches: boolean;
  pageStep: number;
  /** Gesamtanzahl Zeichen der Treffer-Vorschau (Snippet), inkl. Kontext beidseits.
   *  Intern wird daraus ein Radius (length/2) gebildet. */
  snippetLength: number;
}

const SETTINGS_KEY = "settings";

export const PAGE_STEP_BOUNDS = { min: 2, max: 50, default: 5 } as const;
export const SNIPPET_LENGTH_BOUNDS = { min: 40, max: 800, default: 120 } as const;

export function loadSettings(): AppSettings {
  const v = loadJson<unknown>(SETTINGS_KEY, null);
  const defaults: AppSettings = {
    darkMode: false,
    saveRecentSearches: true,
    pageStep: PAGE_STEP_BOUNDS.default,
    snippetLength: SNIPPET_LENGTH_BOUNDS.default,
  };
  if (!v || typeof v !== "object") return defaults;
  const s = v as Partial<AppSettings> & { snippetRadius?: number };
  const rawStep = typeof s.pageStep === "number" ? s.pageStep : defaults.pageStep;
  // Migration: alte snippetRadius-Werte (Radius pro Seite) auf snippetLength
  // (Gesamtlaenge) umrechnen, falls ein alter Wert im localStorage liegt.
  const rawLength =
    typeof s.snippetLength === "number"
      ? s.snippetLength
      : typeof s.snippetRadius === "number"
        ? s.snippetRadius * 2
        : defaults.snippetLength;
  return {
    darkMode: typeof s.darkMode === "boolean" ? s.darkMode : defaults.darkMode,
    saveRecentSearches:
      typeof s.saveRecentSearches === "boolean"
        ? s.saveRecentSearches
        : defaults.saveRecentSearches,
    pageStep: Math.max(
      PAGE_STEP_BOUNDS.min,
      Math.min(PAGE_STEP_BOUNDS.max, Math.round(rawStep)),
    ),
    snippetLength: Math.max(
      SNIPPET_LENGTH_BOUNDS.min,
      Math.min(SNIPPET_LENGTH_BOUNDS.max, Math.round(rawLength)),
    ),
  };
}

export function saveSettings(settings: AppSettings): void {
  saveJson(SETTINGS_KEY, settings);
}

const REGEX_PANEL_WIDTH_KEY = "regex-panel-width";
const REGEX_PANEL_MIN = 320;
const REGEX_PANEL_MAX = 1100;
const REGEX_PANEL_DEFAULT = 700;

export function loadRegexPanelWidth(): number {
  const v = loadJson<unknown>(REGEX_PANEL_WIDTH_KEY, null);
  if (typeof v === "number") {
    return Math.max(REGEX_PANEL_MIN, Math.min(REGEX_PANEL_MAX, v));
  }
  // Kein gespeicherter Wert -> dynamisch nach Viewport, aber grosszuegig.
  if (typeof window !== "undefined") {
    const w = window.innerWidth;
    const computed = Math.round(w * 0.55);
    return Math.max(REGEX_PANEL_MIN, Math.min(REGEX_PANEL_MAX, computed));
  }
  return REGEX_PANEL_DEFAULT;
}

export function saveRegexPanelWidth(width: number): void {
  saveJson(REGEX_PANEL_WIDTH_KEY, Math.max(REGEX_PANEL_MIN, Math.min(REGEX_PANEL_MAX, width)));
}

export const REGEX_PANEL_BOUNDS = {
  min: REGEX_PANEL_MIN,
  max: REGEX_PANEL_MAX,
  default: REGEX_PANEL_DEFAULT,
};

const REGEX_HELP_OPEN_KEY = "regex-help-open";

export function loadRegexHelpOpen(): boolean {
  return loadJson<boolean>(REGEX_HELP_OPEN_KEY, false) === true;
}

export function saveRegexHelpOpen(open: boolean): void {
  saveJson(REGEX_HELP_OPEN_KEY, open);
}

const CONTENT_WIDTH_KEY = "content-width";
export const CONTENT_WIDTH_BOUNDS = { min: 640, max: 2400, default: 1000 } as const;

export function loadContentWidth(): number {
  const v = loadJson<unknown>(CONTENT_WIDTH_KEY, CONTENT_WIDTH_BOUNDS.default);
  if (typeof v !== "number") return CONTENT_WIDTH_BOUNDS.default;
  return Math.max(
    CONTENT_WIDTH_BOUNDS.min,
    Math.min(CONTENT_WIDTH_BOUNDS.max, Math.round(v)),
  );
}

export function saveContentWidth(w: number): void {
  saveJson(
    CONTENT_WIDTH_KEY,
    Math.max(CONTENT_WIDTH_BOUNDS.min, Math.min(CONTENT_WIDTH_BOUNDS.max, Math.round(w))),
  );
}

const PREVIEW_WIDTH_KEY = "preview-width";
export const PREVIEW_WIDTH_BOUNDS = { min: 280, max: 1600 } as const;

/** null = automatisch (Section-Breite). Sonst manueller Override in px. */
export function loadPreviewWidth(): number | null {
  const v = loadJson<unknown>(PREVIEW_WIDTH_KEY, null);
  if (typeof v !== "number") return null;
  return Math.max(PREVIEW_WIDTH_BOUNDS.min, Math.min(PREVIEW_WIDTH_BOUNDS.max, Math.round(v)));
}

export function savePreviewWidth(w: number | null): void {
  if (w === null) {
    try {
      localStorage.removeItem(PREFIX + PREVIEW_WIDTH_KEY);
    } catch {
      // ignore
    }
    return;
  }
  saveJson(
    PREVIEW_WIDTH_KEY,
    Math.max(PREVIEW_WIDTH_BOUNDS.min, Math.min(PREVIEW_WIDTH_BOUNDS.max, Math.round(w))),
  );
}

/**
 * Setzt nur Layout-relevante Persistenz zurueck: Sidebar-Breite/-Zustand,
 * Regex-Panel-Breite, Preview-Width-Override. Dark-Mode, Recent-Queries,
 * Scopes etc. bleiben unangetastet.
 */
export function resetLayout(): void {
  const keys = [
    SIDEBAR_WIDTH_KEY,
    SIDEBAR_COLLAPSED_KEY,
    REGEX_PANEL_WIDTH_KEY,
    REGEX_HELP_OPEN_KEY,
    PREVIEW_WIDTH_KEY,
    CONTENT_WIDTH_KEY,
  ];
  for (const k of keys) {
    try {
      localStorage.removeItem(PREFIX + k);
    } catch {
      // ignore
    }
  }
}

/**
 * Loescht ALLE vom Viewer persistierten Settings aus dem localStorage.
 * Recent-Queries, Scopes, Sidebar-State, Regex-Panel-Breite, Theme.
 */
export function resetAllSettings(): void {
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIX)) keys.push(k);
    }
    keys.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore
  }
}

const SCOPES_KEY = "scopes";

export function loadScopes(): SearchScopes | null {
  const v = loadJson<unknown>(SCOPES_KEY, null);
  if (!v || typeof v !== "object") return null;
  const s = v as Partial<SearchScopes>;
  if (typeof s.title !== "boolean") return null;
  if (typeof s.content !== "boolean") return null;
  if (typeof s.section !== "boolean") return null;
  return { title: s.title, content: s.content, section: s.section };
}

export function saveScopes(scopes: SearchScopes): void {
  saveJson(SCOPES_KEY, scopes);
}

const LAST_SEARCH_KEY = "last-search";

export interface LastSearchState {
  query: string;
  mode: SearchMode;
}

export function loadLastSearch(): LastSearchState | null {
  const v = loadJson<unknown>(LAST_SEARCH_KEY, null);
  if (!v || typeof v !== "object") return null;
  const s = v as Partial<LastSearchState>;
  if (typeof s.query !== "string") return null;
  if (!isValidMode(s.mode)) return null;
  return { query: s.query, mode: s.mode };
}

export function saveLastSearch(state: LastSearchState): void {
  saveJson(LAST_SEARCH_KEY, state);
}
