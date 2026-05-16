import { useMemo } from "react";
import type { Page, Section } from "../types";
import { getContrastTextColor } from "../lib/contrast";
import { makeSlug } from "../lib/slug";
import { Highlight } from "./Highlight";
import { PageItem } from "./PageItem";

interface SectionListProps {
  sections: Section[];
  pages: Page[];
  matchingPageIds: Set<string>;
  matchingSectionIds: Set<string>;
  snippets: Map<string, string>;
  titleMatches: Set<string>;
  sectionNameMatches: Set<string>;
  highlightTerms: string[];
  isRegex: boolean;
  isFiltering: boolean;
  currentMatchPageId: string | null;
  onMarkClick: (term: string) => void;
  onSelectPage: (pageId: string) => void;
}

export function SectionList({
  sections,
  pages,
  matchingPageIds,
  matchingSectionIds,
  snippets,
  titleMatches,
  sectionNameMatches,
  highlightTerms,
  isRegex,
  isFiltering,
  currentMatchPageId,
  onMarkClick,
  onSelectPage,
}: SectionListProps) {
  const pagesBySection = useMemo(() => {
    const map = new Map<string, Page[]>();
    for (const p of pages) {
      const arr = map.get(p.sectionId) ?? [];
      arr.push(p);
      map.set(p.sectionId, arr);
    }
    return map;
  }, [pages]);

  return (
    <>
      {sections.map((section) => {
        const sectionPages = pagesBySection.get(section.id) ?? [];
        const sectionHidden = isFiltering && !matchingSectionIds.has(section.id);
        const bg = section.color ?? "#cccccc";
        const fg = getContrastTextColor(bg);
        const slug = makeSlug(section.name, section.order);
        const highlightSection = sectionNameMatches.has(section.id);

        return (
          <div key={section.id} className={sectionHidden ? "section-hidden" : ""}>
            <div
              id={slug}
              className="section-title"
              style={{ background: bg, color: fg }}
              title={section.color ? `Farbe ${section.color}` : undefined}
            >
              {highlightSection ? (
                <Highlight
                  text={section.name}
                  terms={highlightTerms}
                  isRegex={isRegex}
                  onMarkClick={onMarkClick}
                />
              ) : (
                section.name
              )}
            </div>
            <ul className="page-list">
              {sectionPages.map((p) => (
                <PageItem
                  key={p.pageId}
                  page={p}
                  visible={!isFiltering || matchingPageIds.has(p.pageId)}
                  isCurrentMatch={p.pageId === currentMatchPageId}
                  snippet={snippets.get(p.pageId)}
                  highlightTitle={titleMatches.has(p.pageId)}
                  highlightTerms={highlightTerms}
                  isRegex={isRegex}
                  onMarkClick={onMarkClick}
                  onSelectPage={onSelectPage}
                />
              ))}
            </ul>
          </div>
        );
      })}
    </>
  );
}
