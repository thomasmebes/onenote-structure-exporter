import { useDeferredValue, useMemo } from "react";
import type { Page, Section } from "../types";
import { evaluateBoolean, parseBooleanQuery } from "../lib/booleanQuery";

export interface SearchScopes {
  title: boolean;
  content: boolean;
  section: boolean;
}

export const ALL_SCOPES: SearchScopes = { title: true, content: true, section: true };

export function scopesAreAll(s: SearchScopes): boolean {
  return s.title && s.content && s.section;
}

export function scopesEmpty(s: SearchScopes): boolean {
  return !s.title && !s.content && !s.section;
}

export type SearchMode = "plain" | "regex" | "boolean";

export interface SearchResult {
  /** Set der Page-IDs, die zur Query passen. Bei leerer Query: alle. */
  matchingPageIds: Set<string>;
  /** Set der Section-IDs, in denen mindestens eine Seite passt. */
  matchingSectionIds: Set<string>;
  /** Treffer-Anzahl pro Section (nur Sections mit >= 1 Treffer). */
  matchCountBySection: Map<string, number>;
  /** Plain-Text-Snippet (Fenster um den ersten Content-Treffer) pro Page-ID. */
  snippets: Map<string, string>;
  /** Page-IDs, deren Titel matcht (Highlighting im Titel anzeigen). */
  titleMatches: Set<string>;
  /** Section-IDs, deren Name matcht (Highlighting im Section-Header anzeigen). */
  sectionNameMatches: Set<string>;
  /** Terme, die fuer Highlighting markiert werden sollen.
   *  Bei plain/regex: 1 Eintrag mit der Query. Bei boolean: die positiven Literale. */
  highlightTerms: string[];
  hitCount: number;
  isFiltering: boolean;
  error: string | null;
}

const DEFAULT_SNIPPET_LENGTH = 120;

function buildSnippet(
  content: string,
  matchStart: number,
  matchLen: number,
  totalLength: number,
): string {
  // totalLength = ungefaehr gewuenschte Snippet-Gesamtlaenge in Zeichen
  // (ohne Ellipsen). Halbiere fuer den Radius beidseits des Treffers.
  const radius = Math.max(10, Math.floor((totalLength - matchLen) / 2));
  const start = Math.max(0, matchStart - radius);
  const end = Math.min(content.length, matchStart + matchLen + radius);
  const prefix = start > 0 ? "..." : "";
  const suffix = end < content.length ? "..." : "";
  return prefix + content.slice(start, end) + suffix;
}

/** Findet die erste Vorkommen eines der Terme (case-insensitive). */
function firstHitOf(
  terms: string[],
  lower: string,
): { idx: number; len: number; term: string } | null {
  let best: { idx: number; len: number; term: string } | null = null;
  for (const t of terms) {
    const needle = t.toLowerCase();
    if (!needle) continue;
    const i = lower.indexOf(needle);
    if (i < 0) continue;
    if (!best || i < best.idx) best = { idx: i, len: needle.length, term: t };
  }
  return best;
}

export function useSearch(
  pages: Page[],
  sections: Section[],
  rawQuery: string,
  mode: SearchMode,
  scopesIn: SearchScopes,
  snippetLength: number = DEFAULT_SNIPPET_LENGTH,
): SearchResult {
  const scopes = scopesEmpty(scopesIn) ? ALL_SCOPES : scopesIn;
  const query = useDeferredValue(rawQuery);
  const trimmed = query.trim();

  const haystacks = useMemo(() => {
    const map = new Map<
      string,
      { titleLower: string; contentLower: string; titleOrig: string; contentOrig: string }
    >();
    for (const p of pages) {
      const t = p.name;
      const c = p.contentText ?? "";
      map.set(p.pageId, {
        titleLower: t.toLowerCase(),
        contentLower: c.toLowerCase(),
        titleOrig: t,
        contentOrig: c,
      });
    }
    return map;
  }, [pages]);

  const sectionLowerById = useMemo(() => {
    const map = new Map<string, { lower: string; original: string }>();
    for (const s of sections) {
      map.set(s.id, { lower: s.name.toLowerCase(), original: s.name });
    }
    return map;
  }, [sections]);

  return useMemo<SearchResult>(() => {
    if (!trimmed) {
      const all = new Set(pages.map((p) => p.pageId));
      const allSec = new Set(pages.map((p) => p.sectionId));
      return {
        matchingPageIds: all,
        matchingSectionIds: allSec,
        matchCountBySection: new Map(),
        snippets: new Map(),
        titleMatches: new Set(),
        sectionNameMatches: new Set(),
        highlightTerms: [],
        hitCount: pages.length,
        isFiltering: false,
        error: null,
      };
    }

    type HitField = "title" | "content";
    type Hit = { idx: number; len: number; field: HitField };

    let testTitle: ((h: { titleLower: string; titleOrig: string }) => Hit | null) | null = null;
    let testContent: ((h: { contentLower: string; contentOrig: string }) => Hit | null) | null =
      null;
    let testSectionName: ((s: { lower: string; original: string }) => boolean) | null = null;
    let highlightTerms: string[] = [];
    let error: string | null = null;

    if (mode === "regex") {
      let re: RegExp;
      try {
        re = new RegExp(trimmed, "i");
      } catch (e) {
        error = e instanceof Error ? e.message : String(e);
        return {
          matchingPageIds: new Set(),
          matchingSectionIds: new Set(),
          matchCountBySection: new Map(),
          snippets: new Map(),
          titleMatches: new Set(),
          sectionNameMatches: new Set(),
          highlightTerms: [],
          hitCount: 0,
          isFiltering: true,
          error,
        };
      }
      highlightTerms = [trimmed];
      testTitle = (h) => {
        const m = re.exec(h.titleOrig);
        return m ? { idx: m.index, len: m[0].length, field: "title" } : null;
      };
      testContent = (h) => {
        const m = re.exec(h.contentOrig);
        return m ? { idx: m.index, len: m[0].length, field: "content" } : null;
      };
      testSectionName = (s) => re.test(s.original);
    } else if (mode === "boolean") {
      const parsed = parseBooleanQuery(trimmed);
      if (parsed.error) {
        return {
          matchingPageIds: new Set(),
          matchingSectionIds: new Set(),
          matchCountBySection: new Map(),
          snippets: new Map(),
          titleMatches: new Set(),
          sectionNameMatches: new Set(),
          highlightTerms: [],
          hitCount: 0,
          isFiltering: true,
          error: parsed.error,
        };
      }
      const ast = parsed.ast;
      if (!ast) {
        const all = new Set(pages.map((p) => p.pageId));
        const allSec = new Set(pages.map((p) => p.sectionId));
        return {
          matchingPageIds: all,
          matchingSectionIds: allSec,
          matchCountBySection: new Map(),
          snippets: new Map(),
          titleMatches: new Set(),
          sectionNameMatches: new Set(),
          highlightTerms: [],
          hitCount: pages.length,
          isFiltering: false,
          error: null,
        };
      }
      highlightTerms = parsed.terms;
      testTitle = (h) => {
        if (!evaluateBoolean(ast, h.titleLower)) return null;
        const hit = firstHitOf(parsed.terms, h.titleLower);
        if (!hit) return { idx: 0, len: 0, field: "title" };
        return { idx: hit.idx, len: hit.len, field: "title" };
      };
      testContent = (h) => {
        if (!evaluateBoolean(ast, h.contentLower)) return null;
        const hit = firstHitOf(parsed.terms, h.contentLower);
        if (!hit) return { idx: 0, len: 0, field: "content" };
        return { idx: hit.idx, len: hit.len, field: "content" };
      };
      testSectionName = (s) => evaluateBoolean(ast, s.lower);
    } else {
      // plain
      const needle = trimmed.toLowerCase();
      highlightTerms = [trimmed];
      testTitle = (h) => {
        const i = h.titleLower.indexOf(needle);
        return i >= 0 ? { idx: i, len: needle.length, field: "title" } : null;
      };
      testContent = (h) => {
        const i = h.contentLower.indexOf(needle);
        return i >= 0 ? { idx: i, len: needle.length, field: "content" } : null;
      };
      testSectionName = (s) => s.lower.includes(needle);
    }

    const sectionNameMatches = new Set<string>();
    if (scopes.section) {
      for (const [id, s] of sectionLowerById) {
        if (testSectionName!(s)) sectionNameMatches.add(id);
      }
    }

    const pageIds = new Set<string>();
    const sectionIds = new Set<string>();
    const matchCountBySection = new Map<string, number>();
    const snippets = new Map<string, string>();
    const titleMatches = new Set<string>();

    for (const p of pages) {
      const h = haystacks.get(p.pageId);
      if (!h) continue;

      if (sectionNameMatches.has(p.sectionId)) {
        pageIds.add(p.pageId);
        sectionIds.add(p.sectionId);
        matchCountBySection.set(p.sectionId, (matchCountBySection.get(p.sectionId) ?? 0) + 1);
        continue;
      }

      let titleHit: Hit | null = null;
      let contentHit: Hit | null = null;
      if (scopes.title) titleHit = testTitle!(h);
      if (scopes.content) contentHit = testContent!(h);
      if (!titleHit && !contentHit) continue;

      pageIds.add(p.pageId);
      sectionIds.add(p.sectionId);
      matchCountBySection.set(p.sectionId, (matchCountBySection.get(p.sectionId) ?? 0) + 1);

      if (titleHit) titleMatches.add(p.pageId);
      if (contentHit && p.contentText) {
        snippets.set(
          p.pageId,
          buildSnippet(p.contentText, contentHit.idx, contentHit.len, snippetLength),
        );
      }
    }

    return {
      matchingPageIds: pageIds,
      matchingSectionIds: sectionIds,
      matchCountBySection,
      snippets,
      titleMatches,
      sectionNameMatches,
      highlightTerms,
      hitCount: pageIds.size,
      isFiltering: true,
      error,
    };
  }, [pages, haystacks, sectionLowerById, trimmed, mode, scopes.title, scopes.content, scopes.section, snippetLength]);
}
