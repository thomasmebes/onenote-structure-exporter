import * as Dialog from "@radix-ui/react-dialog";
import { useDraggable } from "../hooks/useDraggable";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "OK",
  cancelLabel = "Abbrechen",
  danger,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const { position, onHandleMouseDown } = useDraggable();

  const style: React.CSSProperties = position
    ? { left: position.x, top: position.y, transform: "none" }
    : {};

  function handleEnter(e: React.KeyboardEvent) {
    // Radix Dialog faengt Escape selbst (-> onCancel via onOpenChange).
    // Enter zusaetzlich als "OK" verdrahten, wie vorher.
    if (e.key === "Enter") {
      e.preventDefault();
      onConfirm();
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={(v) => { if (!v) onCancel(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="confirm-backdrop" />
        <Dialog.Content
          className="confirm-dialog draggable-dialog"
          style={style}
          onKeyDown={handleEnter}
          onPointerDownOutside={(e) => { e.preventDefault(); onCancel(); }}
        >
          <div className="confirm-header" onMouseDown={onHandleMouseDown}>
            <Dialog.Title className="confirm-title">{title}</Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                className="confirm-close"
                aria-label="Schliessen"
                title="Schliessen (Esc)"
              >
                ×
              </button>
            </Dialog.Close>
          </div>
          <Dialog.Description className="confirm-body">{message}</Dialog.Description>
          <div className="confirm-actions">
            <button type="button" className="confirm-btn" onClick={onCancel}>
              {cancelLabel}
            </button>
            <button
              type="button"
              className={`confirm-btn confirm-btn-primary${danger ? " confirm-btn-danger" : ""}`}
              onClick={onConfirm}
              autoFocus
            >
              {confirmLabel}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
