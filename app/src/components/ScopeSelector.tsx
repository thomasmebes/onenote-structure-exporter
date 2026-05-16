import * as Popover from "@radix-ui/react-popover";
import { useState } from "react";
import type { SearchScopes } from "../hooks/useSearch";
import { SCOPE_LABELS, SCOPE_ORDER, scopesLabel } from "../lib/scopesLabel";

interface ScopeSelectorProps {
  scopes: SearchScopes;
  onChange: (scopes: SearchScopes) => void;
}

export function ScopeSelector({ scopes, onChange }: ScopeSelectorProps) {
  const [open, setOpen] = useState(false);

  function toggle(key: keyof SearchScopes) {
    onChange({ ...scopes, [key]: !scopes[key] });
  }

  const allSelected = scopes.title && scopes.content && scopes.section;

  function toggleAll() {
    if (allSelected) {
      onChange({ title: false, content: false, section: false });
    } else {
      onChange({ title: true, content: true, section: true });
    }
  }

  // Schrift schrumpft mit Label-Laenge, damit der gesamte Text immer sichtbar
  // bleibt - die Button-Breite ist fix.
  const labelText = `Suchen in: ${scopesLabel(scopes)}`;
  const len = labelText.length;
  const fontSizeEm =
    len <= 17 ? 0.9
    : len <= 22 ? 0.82
    : len <= 27 ? 0.72
    : 0.65;

  return (
    <div className="scope-selector">
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>
          <button
            type="button"
            className="scope-summary"
            title="Such-Bereiche auswaehlen"
            style={{ fontSize: `${fontSizeEm}em` }}
          >
            <span className="scope-summary-label">
              Suchen in: <strong>{scopesLabel(scopes)}</strong>
            </span>
            <span className="scope-caret" aria-hidden>
              ▾
            </span>
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            className="scope-popover"
            side="bottom"
            align="start"
            sideOffset={4}
          >
            {SCOPE_ORDER.map((key) => (
              <label key={key} className="scope-option">
                <input
                  type="checkbox"
                  checked={scopes[key]}
                  onChange={() => toggle(key)}
                />
                {SCOPE_LABELS[key]}
              </label>
            ))}
            <hr className="scope-sep" />
            <button type="button" className="scope-quick" onClick={toggleAll}>
              {allSelected ? "Alles abwählen" : "Alles auswählen"}
            </button>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
