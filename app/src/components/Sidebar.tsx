import { useCallback, useEffect, useMemo, useRef } from "react";
import type { Section } from "../types";
import { makeSlug } from "../lib/slug";
import { Highlight } from "./Highlight";

interface SidebarProps {
  notebookName: string;
  exportedAt: string;
  totalPages: number;
  totalChars: number;
  sections: Section[];
  matchingSectionIds: Set<string>;
  matchCountBySection: Map<string, number>;
  sectionNameMatches: Set<string>;
  highlightTerms: string[];
  isRegex: boolean;
  isFiltering: boolean;
  onReset: () => void;
  width: number;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onResize: (newWidth: number) => void;
}

interface SidebarRow {
  kind: "group" | "section";
  key: string;
  label: string;
  depth: number;
  groupKey?: string;
  color?: string | null;
  slug?: string;
  sectionId?: string;
}

function formatDate(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("de-CH", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function Sidebar({
  notebookName,
  exportedAt,
  totalPages,
  totalChars,
  sections,
  matchingSectionIds,
  matchCountBySection,
  sectionNameMatches,
  highlightTerms,
  isRegex,
  isFiltering,
  onReset,
  width,
  collapsed,
  onToggleCollapsed,
  onResize,
}: SidebarProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const dragStart = useRef<{ startX: number; startW: number } | null>(null);

  const startResize = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      e.preventDefault();
      dragStart.current = { startX: e.clientX, startW: width };
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
    },
    [width],
  );

  useEffect(() => {
    function onMove(e: MouseEvent) {
      if (!dragStart.current) return;
      const newW = dragStart.current.startW + (e.clientX - dragStart.current.startX);
      onResize(newW);
    }
    function onUp() {
      if (!dragStart.current) return;
      dragStart.current = null;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    }
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
    return () => {
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
    };
  }, [onResize]);

  const activeGroupPaths = useMemo<Set<string>>(() => {
    if (!isFiltering) return new Set();
    const out = new Set<string>();
    for (const s of sections) {
      if (!matchingSectionIds.has(s.id)) continue;
      for (let i = 1; i <= s.groupPath.length; i++) {
        out.add(s.groupPath.slice(0, i).join(" > "));
      }
    }
    return out;
  }, [sections, matchingSectionIds, isFiltering]);

  const rows = useMemo<SidebarRow[]>(() => {
    const out: SidebarRow[] = [];
    let lastGroup: string[] = [];
    for (const s of sections) {
      for (let i = 0; i < s.groupPath.length; i++) {
        if (lastGroup[i] !== s.groupPath[i]) {
          out.push({
            kind: "group",
            key: `g-${s.id}-${i}`,
            label: s.groupPath[i] ?? "",
            depth: i,
            groupKey: s.groupPath.slice(0, i + 1).join(" > "),
          });
        }
      }
      lastGroup = s.groupPath;
      out.push({
        kind: "section",
        key: `s-${s.id}`,
        label: s.name,
        depth: s.groupPath.length,
        color: s.color,
        slug: makeSlug(s.name, s.order),
        sectionId: s.id,
      });
    }
    return out;
  }, [sections]);

  if (collapsed) {
    return (
      <div className="sidebar-wrapper sidebar-collapsed" style={{ width: 32 }}>
        <button
          type="button"
          className="sidebar-toggle sidebar-toggle-expand"
          onClick={onToggleCollapsed}
          title="Seitenleiste einblenden"
          aria-label="Seitenleiste einblenden"
        >
          »
        </button>
      </div>
    );
  }

  return (
    <div
      className="sidebar-wrapper"
      style={{ width }}
      ref={wrapperRef}
    >
      <nav className="sidebar">
        <div className="sidebar-header">
          <button
            type="button"
            className="sb-title sb-title-reset"
            onClick={onReset}
            title="Suche zuruecksetzen und nach oben scrollen"
          >
            {notebookName}
          </button>
          <button
            type="button"
            className="sidebar-toggle"
            onClick={onToggleCollapsed}
            title="Seitenleiste ausblenden"
            aria-label="Seitenleiste ausblenden"
          >
            «
          </button>
        </div>
        <div className="sb-meta">
          {exportedAt && (
            <>
              Erzeugt am {formatDate(exportedAt)}
              <br />
            </>
          )}
          {totalPages.toLocaleString("de-CH")} Seiten
          {totalChars > 0 && ` · ${totalChars.toLocaleString("de-CH")} Zeichen`}
        </div>
        {rows.map((row) => {
          if (row.kind === "group") {
            if (isFiltering && !activeGroupPaths.has(row.groupKey ?? "")) return null;
            return (
              <div key={row.key} className="sb-group" style={{ paddingLeft: 12 + row.depth * 12 }}>
                {row.label}
              </div>
            );
          }
          const hidden = isFiltering && !matchingSectionIds.has(row.sectionId ?? "");
          if (hidden) return null;
          const hits = isFiltering ? (matchCountBySection.get(row.sectionId ?? "") ?? 0) : 0;
          const highlightLabel = sectionNameMatches.has(row.sectionId ?? "");
          return (
            <a
              key={row.key}
              className="sb-section"
              href={`#${row.slug}`}
              style={{ paddingLeft: 12 + row.depth * 12 }}
              onClick={() => {
                // Nach dem Scroll der Section eine kurze Highlight-Animation
                // antriggern. Funktioniert auch bei wiederholtem Klick auf
                // den gleichen Anker (CSS-Class wird re-applied).
                const slug = row.slug ?? "";
                window.requestAnimationFrame(() => {
                  const el = document.getElementById(slug);
                  if (!el) return;
                  el.classList.remove("section-flash");
                  void el.offsetWidth;
                  el.classList.add("section-flash");
                });
              }}
            >
              <span className="sb-bar" style={{ background: row.color ?? "#ccc" }} />
              <span className="sb-label">
                {highlightLabel ? (
                  <Highlight text={row.label} terms={highlightTerms} isRegex={isRegex} />
                ) : (
                  row.label
                )}
              </span>
              {isFiltering && hits > 0 && <span className="sb-count">({hits})</span>}
            </a>
          );
        })}
      </nav>
      <div
        className="sidebar-resizer"
        onMouseDown={startResize}
        title="Breite anpassen"
        aria-hidden
      />
    </div>
  );
}
