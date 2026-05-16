import { autoUpdate, flip, offset, shift, useFloating } from "@floating-ui/react";
import type { Middleware } from "@floating-ui/react";
import { useEffect, useRef, useState } from "react";
import { PREVIEW_WIDTH_BOUNDS, loadPreviewWidth, savePreviewWidth } from "../lib/storage";

interface PagePreviewProps {
  anchorEl: HTMLElement;
  title: string;
  text: string;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
}

// Zeichen-Cap skaliert mit der aktuellen Preview-Breite. Default-Vorschau
// (~600 px) ergibt rund 2200 Zeichen wie zuvor. Beim Aufziehen auf 1200 px
// gibts ~4400 Zeichen, beim Schmaler-ziehen entsprechend weniger.
function charCapForWidth(width: number): number {
  return Math.max(800, Math.min(8000, Math.floor(width * 3.7)));
}

function findSectionTitle(anchor: HTMLElement): HTMLElement | null {
  const sectionWrap = anchor.closest("div");
  const sectionTitle = sectionWrap?.querySelector(".section-title");
  return sectionTitle instanceof HTMLElement ? sectionTitle : null;
}

function autoWidth(anchor: HTMLElement): number {
  const section = findSectionTitle(anchor);
  if (section) return section.getBoundingClientRect().width;
  const main = document.querySelector("main.main");
  if (main instanceof HTMLElement) return main.getBoundingClientRect().width - 24;
  return 600;
}

export function PagePreview({ anchorEl, title, text, onMouseEnter, onMouseLeave }: PagePreviewProps) {
  const auto = autoWidth(anchorEl);
  const stored = loadPreviewWidth();
  const initialWidth = stored ?? Math.min(auto, 1100);

  const [width, setWidth] = useState<number>(initialWidth);
  // Section-X-Position (linker Rand des Section-Titles in Viewport-Koordinaten).
  // Wird vom Custom-Middleware genutzt, damit das Preview-Fenster genau
  // bei der Section ausgerichtet ist (nicht beim Link selbst).
  const sectionXRef = useRef<number>(0);
  useEffect(() => {
    const section = findSectionTitle(anchorEl);
    if (section) {
      sectionXRef.current = section.getBoundingClientRect().left;
    }
  }, [anchorEl, width]);

  // Resize-Drag-Status: aktueller Start-X + Start-Width.
  const dragState = useRef<{ startX: number; startWidth: number } | null>(null);

  function onResizeMouseDown(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    dragState.current = { startX: e.clientX, startWidth: width };
    window.addEventListener("mousemove", onResizeMouseMove);
    window.addEventListener("mouseup", onResizeMouseUp);
    document.body.style.cursor = "ew-resize";
    document.body.style.userSelect = "none";
  }
  function onResizeMouseMove(e: MouseEvent) {
    const d = dragState.current;
    if (!d) return;
    const next = Math.max(
      PREVIEW_WIDTH_BOUNDS.min,
      Math.min(PREVIEW_WIDTH_BOUNDS.max, d.startWidth + (e.clientX - d.startX)),
    );
    setWidth(next);
  }
  function onResizeMouseUp() {
    if (dragState.current) {
      // Beim Loslassen aktuellen Wert persistieren.
      savePreviewWidth(width);
    }
    dragState.current = null;
    window.removeEventListener("mousemove", onResizeMouseMove);
    window.removeEventListener("mouseup", onResizeMouseUp);
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
  }
  // width-Aenderung waehrend Drag: aktuellen Stand merken fuer Save bei Mouseup.
  useEffect(() => {
    if (dragState.current) {
      savePreviewWidth(width);
    }
  }, [width]);

  // Custom-Middleware: X auf Section-Title aligen, Y bleibt unter dem Link.
  const sectionAlignX: Middleware = {
    name: "sectionAlignX",
    fn({ y }) {
      return { x: sectionXRef.current, y };
    },
  };

  const { refs, floatingStyles, isPositioned } = useFloating({
    strategy: "fixed",
    placement: "bottom-start",
    middleware: [
      offset(6),
      flip({ fallbackPlacements: ["top-start"] }),
      shift({ padding: 8 }),
      sectionAlignX,
    ],
    whileElementsMounted: autoUpdate,
    elements: { reference: anchorEl },
  });

  const maxChars = charCapForWidth(width);
  const trimmed = text.length > maxChars ? text.slice(0, maxChars).trimEnd() + " …" : text;

  return (
    <div
      ref={refs.setFloating}
      className="page-preview"
      style={{
        ...floatingStyles,
        width: `${width}px`,
        opacity: isPositioned ? 1 : 0,
        visibility: isPositioned ? "visible" : "hidden",
        pointerEvents: isPositioned ? "auto" : "none",
      }}
      role="tooltip"
      aria-label={`Vorschau: ${title}`}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <div className="page-preview-title">{title}</div>
      <div className="page-preview-body">{trimmed}</div>
      <div
        className="page-preview-resizer"
        onMouseDown={onResizeMouseDown}
        title="Ziehen zum Vergroessern/Verkleinern"
        aria-label="Breite anpassen"
      />
    </div>
  );
}
