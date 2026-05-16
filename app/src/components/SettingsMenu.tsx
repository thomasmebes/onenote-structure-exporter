import * as Popover from "@radix-ui/react-popover";
import { useEffect, useState } from "react";
import type { AppSettings } from "../lib/storage";
import {
  CONTENT_WIDTH_BOUNDS,
  PAGE_STEP_BOUNDS,
  SNIPPET_LENGTH_BOUNDS,
} from "../lib/storage";

interface SettingsMenuProps {
  settings: AppSettings;
  onChange: (s: AppSettings) => void;
  onResetAll: () => void;
  effectiveSnippetLength: number;
  contentWidth: number;
  onContentWidthChange: (v: number) => void;
}

interface NumberSettingProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  onCommit: (v: number) => void;
}

/** Number-Input ohne Live-Clamp - hat lokalen Textzustand, committet erst
 *  beim Blur oder Enter. So funktioniert das schrittweise Tippen ("100"
 *  wird auch wirklich 100, nicht 40 → 400 → ...) korrekt. */
function NumberSetting({ value, min, max, step, onCommit }: NumberSettingProps) {
  const [text, setText] = useState(String(value));

  useEffect(() => {
    setText(String(value));
  }, [value]);

  function commit() {
    const v = parseInt(text, 10);
    if (Number.isNaN(v)) {
      setText(String(value));
      return;
    }
    const clamped = Math.max(min, Math.min(max, v));
    setText(String(clamped));
    if (clamped !== value) onCommit(clamped);
  }

  return (
    <input
      type="number"
      min={min}
      max={max}
      step={step}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          commit();
          (e.currentTarget as HTMLInputElement).blur();
        }
      }}
    />
  );
}

export function SettingsMenu({
  settings,
  onChange,
  onResetAll,
  effectiveSnippetLength,
  contentWidth,
  onContentWidthChange,
}: SettingsMenuProps) {
  const hasBoost = effectiveSnippetLength > settings.snippetLength;
  const [open, setOpen] = useState(false);

  return (
    <div className="settings-menu">
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>
          <button
            type="button"
            className="settings-toggle"
            aria-label="Einstellungen"
            title="Einstellungen"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            className="settings-popover"
            side="top"
            align="end"
            sideOffset={6}
            aria-label="Einstellungen"
          >
            <div className="settings-title">Einstellungen</div>
            <label className="settings-option">
              <input
                type="checkbox"
                checked={settings.darkMode}
                onChange={(e) => onChange({ ...settings, darkMode: e.target.checked })}
              />
              <span>Dunkles Design</span>
            </label>
            <label className="settings-option">
              <input
                type="checkbox"
                checked={settings.saveRecentSearches}
                onChange={(e) => onChange({ ...settings, saveRecentSearches: e.target.checked })}
              />
              <span>Letzte Suchen speichern</span>
            </label>
            <label
              className="settings-option settings-option-num"
              title="Breite des Inhalts-Bereichs in Pixeln. Wird beim Ziehen am vertikalen Resizer rechts vom Content automatisch aktualisiert."
            >
              <span>
                Inhalts-Breite (px)
                <br />
                <small className="settings-hint">
                  Aenderbar auch per Drag an der vertikalen Linie rechts vom Inhalt.
                </small>
              </span>
              <NumberSetting
                value={contentWidth}
                min={CONTENT_WIDTH_BOUNDS.min}
                max={CONTENT_WIDTH_BOUNDS.max}
                step={20}
                onCommit={onContentWidthChange}
              />
            </label>
            <label
              className="settings-option settings-option-num"
              title="Wie viele Treffer pro Tastendruck von Bild↑ / Bild↓ (PageUp/PageDown) übersprungen werden."
            >
              <span>
                Bild↑/Bild↓ springt um
                <br />
                <small className="settings-hint">PageUp/PageDown - grosse Sprünge in den Treffern</small>
              </span>
              <NumberSetting
                value={settings.pageStep}
                min={PAGE_STEP_BOUNDS.min}
                max={PAGE_STEP_BOUNDS.max}
                onCommit={(v) => onChange({ ...settings, pageStep: v })}
              />
            </label>
            <label
              className="settings-option settings-option-num"
              title="Gesamtlaenge der Treffer-Vorschau im Inhalt (Default 120 Zeichen, gleichmaessig links und rechts vom Treffer)."
            >
              <span>
                Treffer-Vorschau (Zeichen)
                <br />
                <small className="settings-hint">
                  Wie lang der Inhalts-Auszug rund um den Treffer ist (Gesamtlaenge)
                  {hasBoost && (
                    <>
                      <br />
                      Aktuell effektiv: <strong>{effectiveSnippetLength}</strong> Zeichen
                      (Layout-Breite gibt +{effectiveSnippetLength - settings.snippetLength})
                    </>
                  )}
                </small>
              </span>
              <NumberSetting
                value={settings.snippetLength}
                min={SNIPPET_LENGTH_BOUNDS.min}
                max={SNIPPET_LENGTH_BOUNDS.max}
                step={20}
                onCommit={(v) => onChange({ ...settings, snippetLength: v })}
              />
            </label>
            <hr className="settings-sep" />
            <button
              type="button"
              className="settings-action settings-action-danger"
              onClick={() => {
                setOpen(false);
                onResetAll();
              }}
            >
              Alle Einstellungen zurücksetzen
            </button>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
