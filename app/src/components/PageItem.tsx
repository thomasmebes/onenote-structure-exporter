import { useEffect, useRef, useState } from "react";
import type { Page } from "../types";
import { Highlight } from "./Highlight";
import { PagePreview } from "./PagePreview";

interface PageItemProps {
  page: Page;
  visible: boolean;
  isCurrentMatch: boolean;
  snippet: string | undefined;
  highlightTitle: boolean;
  highlightTerms: string[];
  isRegex: boolean;
  onMarkClick: (term: string) => void;
  onSelectPage: (pageId: string) => void;
}

const HOVER_OPEN_DELAY_MS = 450;
const HOVER_CLOSE_DELAY_MS = 180;

export function PageItem({
  page,
  visible,
  isCurrentMatch,
  snippet,
  highlightTitle,
  highlightTerms,
  isRegex,
  onMarkClick,
  onSelectPage,
}: PageItemProps) {
  const cls = [
    `lvl${page.level}`,
    visible ? "" : "page-hidden",
    isCurrentMatch ? "is-current-match" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const linkRef = useRef<HTMLAnchorElement | HTMLSpanElement | null>(null);
  const openTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);

  const hasContent = !!page.contentText && page.contentText.trim().length > 0;

  function clearOpenTimer() {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
  }
  function clearCloseTimer() {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }

  function onEnterLink() {
    if (!hasContent) return;
    clearCloseTimer();
    if (anchorEl) return; // schon offen
    clearOpenTimer();
    openTimerRef.current = window.setTimeout(() => {
      if (linkRef.current) setAnchorEl(linkRef.current);
    }, HOVER_OPEN_DELAY_MS);
  }

  function scheduleClose() {
    clearOpenTimer();
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setAnchorEl(null);
    }, HOVER_CLOSE_DELAY_MS);
  }

  function onPreviewEnter() {
    clearCloseTimer();
  }

  function onPreviewLeave() {
    scheduleClose();
  }

  useEffect(() => {
    return () => {
      clearOpenTimer();
      clearCloseTimer();
    };
  }, []);

  const titleContent = highlightTitle ? (
    <Highlight text={page.name} terms={highlightTerms} isRegex={isRegex} onMarkClick={onMarkClick} />
  ) : (
    page.name
  );

  // title=-Attribut bewusst nur dann setzen, wenn KEIN Preview-Fenster
  // verfuegbar ist - sonst zeigt der Browser sein natives Tooltip
  // gleichzeitig mit unserer Vorschau.
  const nativeTitle = hasContent ? undefined : page.name;

  return (
    <li
      id={`page-${page.pageId}`}
      className={cls}
      onClick={(e) => {
        // Klick auf den Link selbst -> Standardverhalten (oeffnet OneNote).
        // Klick auf den Rest der Zeile -> Zeile als aktuellen Treffer markieren.
        const target = e.target as HTMLElement | null;
        if (target && target.closest("a.page-link")) return;
        onSelectPage(page.pageId);
      }}
    >
      {page.deepLink ? (
        <a
          ref={linkRef as React.RefObject<HTMLAnchorElement>}
          className="page-link"
          href={page.deepLink}
          title={nativeTitle}
          onMouseEnter={onEnterLink}
          onMouseLeave={scheduleClose}
        >
          {titleContent}
        </a>
      ) : (
        <span
          ref={linkRef as React.RefObject<HTMLSpanElement>}
          className="page-link"
          title={nativeTitle}
          onMouseEnter={onEnterLink}
          onMouseLeave={scheduleClose}
        >
          {titleContent} <em>(kein Link)</em>
        </span>
      )}
      {snippet && (
        <span className="page-snippet">
          <Highlight text={snippet} terms={highlightTerms} isRegex={isRegex} onMarkClick={onMarkClick} />
        </span>
      )}
      {anchorEl && hasContent && (
        <PagePreview
          anchorEl={anchorEl}
          title={page.name}
          text={page.contentText ?? ""}
          onMouseEnter={onPreviewEnter}
          onMouseLeave={onPreviewLeave}
        />
      )}
    </li>
  );
}
