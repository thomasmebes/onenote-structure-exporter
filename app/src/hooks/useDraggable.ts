import { useCallback, useEffect, useRef, useState } from "react";

interface Position {
  x: number;
  y: number;
}

interface UseDraggableResult {
  position: Position | null;
  onHandleMouseDown: (e: React.MouseEvent<HTMLElement>) => void;
}

/**
 * Macht ein Element via Drag-Handle verschiebbar.
 * initialPosition: null -> Element bleibt zunaechst in CSS-Position,
 * bis der User es zum ersten Mal verschiebt.
 */
export function useDraggable(initial: Position | null = null): UseDraggableResult {
  const [position, setPosition] = useState<Position | null>(initial);
  const dragState = useRef<{
    startMouseX: number;
    startMouseY: number;
    startPosX: number;
    startPosY: number;
    elementRect: { left: number; top: number };
  } | null>(null);

  const onHandleMouseDown = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      // Ignorieren wenn der Klick auf einen Interactive-Child geht (Button etc.)
      const target = e.target as HTMLElement;
      if (target.closest("button, input, a, select, textarea, [data-no-drag]")) return;

      const wrap = e.currentTarget.closest(".draggable-dialog") as HTMLElement | null;
      const rect = wrap?.getBoundingClientRect() ?? { left: 0, top: 0 };
      dragState.current = {
        startMouseX: e.clientX,
        startMouseY: e.clientY,
        startPosX: position?.x ?? rect.left,
        startPosY: position?.y ?? rect.top,
        elementRect: { left: rect.left, top: rect.top },
      };
      e.preventDefault();
      document.body.style.userSelect = "none";
      document.body.style.cursor = "grabbing";
    },
    [position],
  );

  useEffect(() => {
    function onMove(e: MouseEvent) {
      if (!dragState.current) return;
      const dx = e.clientX - dragState.current.startMouseX;
      const dy = e.clientY - dragState.current.startMouseY;
      const next: Position = {
        x: dragState.current.startPosX + dx,
        y: dragState.current.startPosY + dy,
      };
      // Im Viewport halten (mind. 40px sichtbar)
      next.x = Math.max(-9999, Math.min(window.innerWidth - 40, next.x));
      next.y = Math.max(0, Math.min(window.innerHeight - 40, next.y));
      setPosition(next);
    }
    function onUp() {
      if (!dragState.current) return;
      dragState.current = null;
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    }
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
    return () => {
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
    };
  }, []);

  return { position, onHandleMouseDown };
}
