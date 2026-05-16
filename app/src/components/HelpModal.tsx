import * as Dialog from "@radix-ui/react-dialog";
import { useCallback, useRef } from "react";
import { useDraggable } from "../hooks/useDraggable";

interface HelpModalProps {
  open: boolean;
  onClose: () => void;
  onOpenSearchHelp: (tab: "andor" | "regex") => void;
}

interface IndexItem {
  id: string;
  label: string;
  // Spezial-Aktion: statt scrollen schliesst das Modal und oeffnet die
  // dedizierte AND/OR- bzw. Regex-Hilfe.
  jumpTo?: "andor" | "regex";
}

const INDEX: IndexItem[] = [
  { id: "help-sec-suche", label: "Suche" },
  { id: "help-sec-eingrenzen", label: "Eingrenzen" },
  { id: "", label: "AND/OR", jumpTo: "andor" },
  { id: "", label: "Regex", jumpTo: "regex" },
  { id: "help-sec-recent", label: "Letzte Suchen" },
  { id: "help-sec-nav", label: "Navigation" },
  { id: "help-sec-layout", label: "Layout" },
  { id: "help-sec-settings", label: "Einstellungen" },
  { id: "help-sec-info", label: "Gut zu wissen" },
];

export function HelpModal({ open, onClose, onOpenSearchHelp }: HelpModalProps) {
  const { position, onHandleMouseDown } = useDraggable();
  const bodyRef = useRef<HTMLDivElement>(null);

  const scrollTo = useCallback((id: string) => {
    const el = bodyRef.current?.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
    if (!el || !bodyRef.current) return;
    const top = el.offsetTop - 4;
    bodyRef.current.scrollTo({ top, behavior: "smooth" });
  }, []);

  const style: React.CSSProperties = position
    ? { left: position.x, top: position.y, transform: "none" }
    : {};

  return (
    <Dialog.Root open={open} onOpenChange={(v) => { if (!v) onClose(); }} modal={false}>
      <Dialog.Portal>
        <Dialog.Content
          className="help-dialog draggable-dialog"
          style={style}
          aria-label="Hilfe"
          onInteractOutside={(e) => e.preventDefault()}
          onPointerDownOutside={(e) => e.preventDefault()}
        >
          <div className="help-header" onMouseDown={onHandleMouseDown}>
            <Dialog.Title className="help-title">Hilfe &amp; Bedienung</Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                className="help-close"
                aria-label="Schliessen"
                title="Schliessen (Esc)"
              >
                ×
              </button>
            </Dialog.Close>
          </div>
          <nav className="modal-index" aria-label="Schnellnavigation">
            {INDEX.map((it) => (
              <button
                key={it.label}
                type="button"
                className="modal-index-chip"
                onClick={() => {
                  if (it.jumpTo) {
                    onOpenSearchHelp(it.jumpTo);
                    onClose();
                    return;
                  }
                  scrollTo(it.id);
                }}
              >
                {it.label}
              </button>
            ))}
          </nav>
          <div className="help-body" ref={bodyRef}>
        <section className="help-section" id="help-sec-suche">
          <h3>Suche</h3>
          <ul>
            <li>
              <kbd>Ctrl</kbd>+<kbd>F</kbd> springt ins Suchfeld.
            </li>
            <li>
              <kbd>Enter</kbd> öffnet den aktuellen Treffer in OneNote-Desktop.
            </li>
            <li>
              <kbd>Esc</kbd> gibt den Fokus aus dem Suchfeld frei
              (leert <em>nicht</em>). Zum Leeren der Eingabe das kleine
              <strong> ×</strong> rechts im Feld klicken.
            </li>
            <li>
              <kbd>Tab</kbd> aus dem Suchfeld / einer Checkbox springt zum
              ersten Treffer (falls vorhanden) - danach mit Pfeiltasten
              weiter.
            </li>
            <li>
              Klick auf einen markierten Treffer im Text kopiert den
              Begriff in die Zwischenablage.
            </li>
          </ul>
          <p>
            Details zu Modi (AND/OR-Logik, Regex) und Eingrenzung der
            Such-Bereiche stehen unter den Tabs <strong>AND/OR</strong> und
            <strong> Regex</strong> oben - oder direkt über den{" "}
            <code>?</code>-Button neben den Such-Checkboxen.
          </p>
        </section>

        <section className="help-section" id="help-sec-eingrenzen">
          <h3>Suche eingrenzen</h3>
          <ul>
            <li>
              <strong>Suchen in...</strong> links neben dem Suchfeld -
              Checkboxen für <em>Abschnitt</em>, <em>Titel</em> und
              <em> Inhalt</em>. Standard ist &quot;alles&quot;.
            </li>
            <li>
              <strong>AND/OR</strong>- und <strong>Regex</strong>
              -Checkboxen rechts neben den Treffer-Pfeilen schalten den
              Such-Modus um. Beide schliessen sich gegenseitig aus
              (Details siehe unten).
            </li>
          </ul>
        </section>

        <section className="help-section" id="help-sec-recent">
          <h3>Letzte Suchen</h3>
          <ul>
            <li>
              Pfeil-Button rechts im Suchfeld öffnet die Liste der
              zuletzt genutzten Suchen.
            </li>
            <li>
              Ein Klick stellt nicht nur die Eingabe wieder her, sondern
              auch <em>Scopes</em> und <em>Modus</em> (Regex/AND-OR).
            </li>
            <li>
              Badges in der Liste: <code>.*</code> = Regex,{" "}
              <code>&amp;|</code> = Boolean (AND/OR),{" "}
              <code>A·T·I</code> = welche Scopes aktiv waren
              (A = Abschnitt, T = Titel, I = Inhalt).
            </li>
            <li>
              <strong>×</strong> entfernt einen Eintrag, &quot;Alle letzten
              Suchen löschen&quot; unten leert die Liste.
            </li>
            <li>
              Im Settings-Menü lässt sich das Speichern komplett
              deaktivieren.
            </li>
          </ul>
        </section>

        <section className="help-section" id="help-sec-nav">
          <h3>Navigation</h3>
          <p>
            <strong>Tastatur</strong> (Fokus ausserhalb von Suchfeld /
            Checkboxen):
          </p>
          <ul>
            <li>
              <kbd>↓</kbd> / <kbd>↑</kbd> - nächster / voriger Treffer.
            </li>
            <li>
              <kbd>Bild↓</kbd> / <kbd>Bild↑</kbd> (PageDown/PageUp) -
              grössere Sprünge. Schrittweite einstellbar in den
              Einstellungen (Default 5).
            </li>
            <li>
              <kbd>Ctrl</kbd>+<kbd>Pos1</kbd> / <kbd>Ctrl</kbd>+<kbd>End</kbd> -
              erster / letzter Treffer.
            </li>
          </ul>
          <p>
            <strong>Maus</strong>:
          </p>
          <ul>
            <li>
              Klick auf den <strong>Titel-Link</strong> einer Page öffnet
              sie in OneNote-Desktop (<code>onenote:</code>-Deep-Link).
            </li>
            <li>
              Klick auf den <strong>Rest der Zeile</strong> (Snippet, freier
              Bereich) markiert die Zeile als aktuellen Treffer - wie
              wenn man mit den Pfeiltasten dort hingegangen wäre.
            </li>
            <li>
              Die kleinen <strong>↑/↓-Pfeile</strong> unter dem Suchfeld
              springen ebenfalls zwischen Treffern (nur sichtbar wenn es
              welche gibt).
            </li>
            <li>
              <strong>Hover-Vorschau</strong>: Maus kurz auf einem
              Page-Titel parken - nach einem Moment erscheint ein
              Vorschau-Fenster mit den ersten Zeilen der Seite. Maus auf
              die Vorschau bewegen hält sie offen. Nur sichtbar bei
              Exporten mit <code>-IncludeContent</code>.
            </li>
          </ul>
          <p>
            <strong>Sidebar</strong> links zeigt alle Sections - Klick
            scrollt zur Section. Sie ist <strong>verschiebbar</strong>{" "}
            (rechten Rand ziehen) und <strong>einklappbar</strong>
            (Pfeil oben). Klick auf eine Section ohne Treffer öffnet sie
            trotzdem, auch wenn der Section-Filter aktiv ist.
          </p>
        </section>

        <section className="help-section" id="help-sec-layout">
          <h3>Layout anpassen</h3>
          <ul>
            <li>
              <strong>Sidebar links</strong>: rechten Rand ziehen zum
              Verbreitern, Pfeil oben zum Einklappen.
            </li>
            <li>
              <strong>Vertikale Linie rechts vom Content</strong>: ziehen
              ändert die Inhalts-Breite. Section-Header und Inhalt
              wachsen mit. Bei breitem Layout zeigt der Inline-Snippet
              automatisch mehr Zeichen Kontext rund um den Treffer.
            </li>
            <li>
              <strong>Hilfe-Panel (AND/OR / Regex)</strong>: öffnet sich
              rechts neben dem Content. Dieselbe vertikale Linie wirkt
              jetzt als Trenner zwischen Content und Panel - Drag nach
              links macht das Panel breiter und den Content schmaler,
              umgekehrt schiebt es das Panel zu. Beim Schliessen wird
              die Content-Breite wieder auf den Stand vor dem Öffnen
              zurückgesetzt.
            </li>
            <li>
              <strong>Hover-Vorschau</strong>: rechter Rand hat einen
              Resize-Griff. Beim Aufziehen wächst auch die Zeichen-Zahl
              im Vorschau-Text mit.
            </li>
            <li>
              <strong>Layout-Reset-Button</strong> (Raster-Icon unten
              rechts): setzt Sidebar, Panel- und Vorschau-Breite auf
              Default zurück. Sucheinstellungen / Theme bleiben.
            </li>
          </ul>
        </section>

        <section className="help-section" id="help-sec-settings">
          <h3>Einstellungen</h3>
          <ul>
            <li>
              Zahnrad unten rechts öffnet das Settings-Menü.
            </li>
            <li>
              <strong>Dunkles Design</strong> - Dark Mode toggeln.
            </li>
            <li>
              <strong>Letzte Suchen speichern</strong> - aus = leert
              sofort die Liste und speichert keine neuen mehr.
            </li>
            <li>
              <strong>Inhalts-Breite (px)</strong> - kann hier exakt
              eingestellt werden. Wird auch automatisch hochgezählt
              wenn man am Resizer rechts vom Inhalt zieht.
            </li>
            <li>
              <strong>Bild↑/Bild↓ springt um N</strong> - Schrittweite
              für PageUp/PageDown (2 - 50, Default 5).
            </li>
            <li>
              <strong>Treffer-Vorschau (Zeichen)</strong> - Gesamtlänge
              des Inline-Snippets rund um den Treffer (40 - 800,
              Default 120). Bei breitem Layout wird der Wert automatisch
              hochgerechnet - der effektive Wert erscheint als Hinweis
              unter dem Eingabefeld.
            </li>
            <li>
              <strong>Alle Einstellungen zurücksetzen</strong> - löscht
              alles, was der Viewer lokal gespeichert hat
              (localStorage). Dark Mode, Sidebar-Breite, letzte Suchen,
              Scopes, Panel-Breiten, letzte Such-Eingabe, Sprungweite,
              Treffer-Vorschau.
            </li>
          </ul>
        </section>

        <section className="help-section" id="help-sec-info">
          <h3>Gut zu wissen</h3>
          <ul>
            <li>
              Die Daten werden aus einer benachbarten{" "}
              <code>.data.js</code> geladen - die HTML allein zeigt
              nichts. Beide Dateien immer zusammen lassen.
            </li>
            <li>
              Alle Einstellungen werden im Browser pro Datei-Pfad bzw.
              pro Origin gespeichert.
            </li>
            <li>
              Dialoge (diese Hilfe, Regex-Hilfe, Bestätigungen) sind
              <strong> verschiebbar</strong>: Titelleiste mit der Maus
              packen und ziehen.
            </li>
          </ul>
        </section>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
