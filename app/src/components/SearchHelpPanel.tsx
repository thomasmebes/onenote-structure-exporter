import { useCallback, useEffect, useMemo, useRef, useState } from "react";
// Panel-Breite kommt jetzt aus dem Flex-Layout (fuellt den Platz neben main).
// Storage-Helfer fuer panelWidth werden nicht mehr gebraucht.

export type SearchHelpTab = "andor" | "regex";

interface SearchHelpPanelProps {
  open: boolean;
  initialTab: SearchHelpTab;
  onClose: () => void;
  onInsertPattern: (pattern: string, tab: SearchHelpTab) => void;
}

interface RefEntry {
  pattern: string;
  desc: string;
  example?: string;
  info?: boolean;
}

interface RefSection {
  title: string;
  entries: RefEntry[];
}

const ANDOR_REFERENCE: RefSection[] = [
  {
    title: "Operatoren",
    entries: [
      { pattern: "AND", desc: "Beide Seiten muessen zutreffen. Nur GROSS!", example: "Debian AND Ubuntu" },
      { pattern: "OR", desc: "Mindestens eine Seite trifft zu. Nur GROSS!", example: "Debian OR Ubuntu" },
      { pattern: "NOT", desc: "Negation - Bedingung darf NICHT zutreffen. Nur GROSS!", example: "Debian AND NOT veraltet" },
      { pattern: "term1 term2", desc: "Whitespace zwischen Begriffen = implizites AND", example: "Debian Ubuntu = Debian AND Ubuntu" },
    ],
  },
  {
    title: "Gruppierung & Phrasen",
    entries: [
      { pattern: "(...)", desc: "Klammern fuer Praezedenz / Gruppierung", example: "Debian AND (13 OR 26)" },
      { pattern: "\"abc def\"", desc: "Exakte Phrase mit Leerzeichen (Substring-Match, case-insensitive)", example: "\"Network Management\"" },
      { pattern: "abc", desc: "Einzelner Begriff (unquoted) - Substring-Match", example: "matched in: 'Diskurs', 'Kurs'" },
    ],
  },
  {
    title: "Praktische Beispiele",
    entries: [
      { pattern: "Debian AND Ubuntu", desc: "Beide Distros muessen vorkommen" },
      { pattern: "Debian OR Ubuntu", desc: "Mindestens eine Distro" },
      { pattern: "Debian AND NOT veraltet", desc: "Debian, aber keine veralteten Eintraege" },
      { pattern: "Debian AND (\"13\" OR \"26\")", desc: "Debian mit Version 13 oder 26" },
      { pattern: "(Mo OR Di OR Mi) AND Block", desc: "Wochentag + Block" },
      { pattern: "Kurs AND 689 AND NOT alt", desc: "Kurs 689, aber nicht in 'alt'-Notizen" },
      { pattern: "\"Hello World\"", desc: "Exakter Substring inkl. Leerzeichen" },
      { pattern: "(Pruefung OR Klausur) AND 2025", desc: "Pruefung oder Klausur, im Jahr 2025" },
    ],
  },
  {
    title: "Hinweise zu dieser Suche",
    entries: [
      { pattern: "AND/OR/NOT nur GROSS", desc: "Lower-case 'and' / 'or' / 'not' werden zu normalen Such-Begriffen.", info: true },
      { pattern: "Substring-Match", desc: "Begriffe matchen auch innerhalb anderer Woerter (z.B. 'kurs' findet 'Diskurs').", info: true },
      { pattern: "Case-insensitiv", desc: "Gross-/Kleinschreibung der Suchbegriffe wird ignoriert.", info: true },
      { pattern: "Scopes wirken zusammen", desc: "Die Boolean-Query wird gegen die aktiven Scopes (Abschnitt/Titel/Inhalt) ausgewertet.", info: true },
      { pattern: "Alt+Klick", desc: "Beispiel ins Suchfeld uebernehmen und AND/OR-Modus aktivieren.", info: true },
    ],
  },
];

const REGEX_REFERENCE: RefSection[] = [
  {
    title: "Zeichen-Klassen",
    entries: [
      { pattern: "[abc]", desc: "Eines der Zeichen a, b oder c", example: "a, b oder c" },
      { pattern: "[^abc]", desc: "Jedes Zeichen ausser a, b oder c", example: "x, y, 1" },
      { pattern: "[a-z]", desc: "Zeichen im Bereich a-z", example: "k" },
      { pattern: "[A-Za-z0-9]", desc: "Buchstabe oder Ziffer", example: "K, 7" },
      { pattern: ".", desc: "Beliebiges Zeichen (ausser Zeilenumbruch)", example: "x, !, 5" },
      { pattern: "\\d", desc: "Eine Ziffer (gleichbedeutend mit [0-9])", example: "0-9" },
      { pattern: "\\D", desc: "Keine Ziffer", example: "a, !" },
      { pattern: "\\w", desc: "Wortzeichen (Buchstabe, Ziffer, _)", example: "T, 3, _" },
      { pattern: "\\W", desc: "Kein Wortzeichen", example: "!, ?, Leerz." },
      { pattern: "\\s", desc: "Whitespace (Leerzeichen, Tab, Newline)", example: "' ', \\t" },
      { pattern: "\\S", desc: "Kein Whitespace", example: "x, 7" },
    ],
  },
  {
    title: "Mengen-Angaben (Quantoren)",
    entries: [
      { pattern: "a?", desc: "Null- oder einmal a", example: "'', 'a'" },
      { pattern: "a*", desc: "Null- oder mehrmals a (greedy)", example: "'', 'aaaa'" },
      { pattern: "a+", desc: "Ein- oder mehrmals a (greedy)", example: "'a', 'aaaa'" },
      { pattern: "a*?", desc: "Null- oder mehrmals a (lazy / so wenig wie moeglich)", example: "''" },
      { pattern: "a+?", desc: "Ein- oder mehrmals a (lazy)", example: "'a'" },
      { pattern: "a{3}", desc: "Genau dreimal a", example: "'aaa'" },
      { pattern: "a{3,}", desc: "Drei- oder mehrmals a", example: "'aaa', 'aaaaa'" },
      { pattern: "a{3,6}", desc: "Drei- bis sechsmal a", example: "'aaa' bis 'aaaaaa'" },
    ],
  },
  {
    title: "Anker (Positionen)",
    entries: [
      { pattern: "^Hallo", desc: "Hallo nur am Anfang des Textes", example: "Hallo Welt" },
      { pattern: "Welt$", desc: "Welt nur am Ende des Textes", example: "Hallo Welt" },
      { pattern: "\\bKurs\\b", desc: "Kurs als ganzes Wort (mit Wortgrenzen)", example: "Kurs 689 (ja), Diskurs (nein)" },
      { pattern: "\\Bing", desc: "'ing' nicht am Wortanfang", example: "Ring, Fenster-ing" },
    ],
  },
  {
    title: "Gruppen & Alternativen",
    entries: [
      { pattern: "(abc)", desc: "Gruppe (capturing), nutzbar als $1", example: "fasst 'abc' als Treffer" },
      { pattern: "(?:abc)", desc: "Gruppe (non-capturing) - nur fuers Gruppieren", example: "wie (abc), ohne $1" },
      { pattern: "(?<name>abc)", desc: "Benannte Gruppe", example: "wie (abc), via name nutzbar" },
      { pattern: "Mo|Di|Mi", desc: "Alternativen: Mo, Di oder Mi", example: "Mo, Di oder Mi" },
      { pattern: "Kurs(?= \\d+)", desc: "Lookahead: 'Kurs' nur wenn Zahl folgt", example: "Kurs in 'Kurs 689'" },
      { pattern: "Kurs(?! 999)", desc: "Negativer Lookahead: 'Kurs' wenn NICHT '999' folgt", example: "Kurs 689 (ja), Kurs 999 (nein)" },
    ],
  },
  {
    title: "Praktische Beispiele",
    entries: [
      { pattern: "\\d{2}\\.\\d{2}\\.\\d{4}", desc: "Datum DD.MM.YYYY", example: "26.02.2025" },
      { pattern: "\\d{1,2}\\.\\d{1,2}\\.20[2-3][0-9]", desc: "Datum mit Jahr 2020-2039", example: "5.3.2026" },
      { pattern: "\\d{2}:\\d{2}", desc: "Uhrzeit HH:MM", example: "18:15" },
      { pattern: "^Kurs \\d+", desc: "Beginnt mit 'Kurs ' + Zahl", example: "Kurs 689" },
      { pattern: "Block \\d+", desc: "Enthaelt 'Block ' + Zahl", example: "Block 3" },
      { pattern: "(Mo|Di|Mi|Do|Fr|Sa|So)", desc: "Wochentag (Abkuerzung)" },
      { pattern: "(Januar|Februar|Maerz|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)", desc: "Monatsname (deutsch)" },
      { pattern: "[\\w.-]+@[\\w.-]+\\.[A-Za-z]{2,}", desc: "E-Mail-Adresse" },
      { pattern: "https?://\\S+", desc: "URL (http oder https)" },
      { pattern: "\\b\\d{1,3}(?:\\.\\d{1,3}){3}\\b", desc: "IPv4-Adresse", example: "192.168.0.1" },
      { pattern: "\\b\\d+\\s*(€|EUR|CHF|Fr\\.)", desc: "Geldbetrag mit Waehrung", example: "120 CHF" },
    ],
  },
  {
    title: "Hinweise zu dieser Suche",
    entries: [
      { pattern: "i-Flag immer aktiv", desc: "Gross-/Kleinschreibung wird ignoriert. Kein eigenes /i noetig.", info: true },
      { pattern: "Sonderzeichen escapen", desc: "Punkt, Klammern, Plus etc. mit \\ schuetzen: \\. \\( \\) \\?", info: true },
      { pattern: "Backslash im Suchfeld", desc: "Einfach \\d schreiben - der Browser uebergibt das so an die Regex-Engine.", info: true },
    ],
  },
];

function slug(prefix: string, title: string): string {
  return prefix + "-" + title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function SearchHelpPanel({ open, initialTab, onClose, onInsertPattern }: SearchHelpPanelProps) {
  const [activeTab, setActiveTab] = useState<SearchHelpTab>(initialTab);
  const bodyRef = useRef<HTMLDivElement>(null);

  // Wenn das Panel neu geoeffnet wird (open: false -> true), den initial-Tab
  // uebernehmen. Beim Tab-Wechsel innerhalb des offenen Panels wird nichts
  // ueberschrieben (intern verwaltet).
  const prevOpen = useRef(open);
  useEffect(() => {
    if (open && !prevOpen.current) setActiveTab(initialTab);
    prevOpen.current = open;
  }, [open, initialTab]);

  function onPatternClick(e: React.MouseEvent<HTMLElement>, pattern: string) {
    if (e.altKey) {
      e.preventDefault();
      onInsertPattern(pattern, activeTab);
    }
  }

  const reference = activeTab === "andor" ? ANDOR_REFERENCE : REGEX_REFERENCE;
  const slugPrefix = activeTab === "andor" ? "andor-sec" : "regex-sec";

  const sectionSlugs = useMemo(
    () => reference.map((s) => ({ id: slug(slugPrefix, s.title), label: s.title })),
    [reference, slugPrefix],
  );

  const scrollToSection = useCallback((id: string) => {
    const el = bodyRef.current?.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
    if (!el || !bodyRef.current) return;
    bodyRef.current.scrollTo({ top: el.offsetTop - 4, behavior: "smooth" });
  }, []);

  // Tab-Wechsel scrollt zurueck nach oben.
  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
  }, [activeTab]);

  // Alt-Tracking nur waehrend Panel offen.
  useEffect(() => {
    if (!open) return;
    function setAlt(active: boolean) {
      document.body.classList.toggle("alt-pressed", active);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Alt") e.preventDefault();
      setAlt(e.altKey);
    }
    function onKeyUp(e: KeyboardEvent) {
      if (e.key === "Alt") e.preventDefault();
      setAlt(e.altKey);
    }
    function onMouseMove(e: MouseEvent) {
      setAlt(e.altKey);
    }
    function onClear() {
      setAlt(false);
    }
    function onVisibility() {
      if (document.hidden) setAlt(false);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("keyup", onKeyUp);
    document.addEventListener("mousemove", onMouseMove);
    window.addEventListener("blur", onClear);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("keyup", onKeyUp);
      document.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("blur", onClear);
      document.removeEventListener("visibilitychange", onVisibility);
      setAlt(false);
    };
  }, [open]);

  if (!open) return null;

  const headerTitle = activeTab === "andor" ? "AND/OR-Hilfe (Boolean-Suche)" : "Regex-Hilfe (Kurzreferenz)";

  return (
    <aside
      className="regex-panel"
      aria-label={headerTitle}
    >
      <div className="modal-header">
        <div className="modal-header-tabs">
          <button
            type="button"
            className={`modal-tab${activeTab === "andor" ? " is-active" : ""}`}
            aria-pressed={activeTab === "andor"}
            onClick={() => setActiveTab("andor")}
            title={activeTab === "andor" ? "AND/OR-Hilfe (aktiv)" : "Zur AND/OR-Hilfe wechseln"}
          >
            AND/OR
          </button>
          <button
            type="button"
            className={`modal-tab${activeTab === "regex" ? " is-active" : ""}`}
            aria-pressed={activeTab === "regex"}
            onClick={() => setActiveTab("regex")}
            title={activeTab === "regex" ? "Regex-Hilfe (aktiv)" : "Zur Regex-Hilfe wechseln"}
          >
            Regex
          </button>
        </div>
        <div className="modal-header-actions">
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label="Schliessen"
            title="Schliessen (Esc)"
          >
            ×
          </button>
        </div>
      </div>
      <nav className="modal-index" aria-label="Schnellnavigation">
        {sectionSlugs.map((s) => (
          <button
            key={s.id}
            type="button"
            className="modal-index-chip"
            onClick={() => scrollToSection(s.id)}
          >
            {s.label}
          </button>
        ))}
      </nav>
      <div className="modal-body" ref={bodyRef}>
        <p className="modal-intro">
          {activeTab === "andor" ? (
            <>
              Boolean-Suche im{" "}
              <a
                href="https://lucene.apache.org/core/2_9_4/queryparsersyntax.html"
                target="_blank"
                rel="noreferrer noopener"
              >
                Lucene-Syntax
              </a>
              . Mit <strong>Alt+Klick</strong> auf ein Beispiel wird es ins
              Suchfeld uebernommen und der AND/OR-Modus aktiviert. Operatoren{" "}
              <code>AND</code>, <code>OR</code>, <code>NOT</code> nur in{" "}
              <strong>GROSS</strong> wirken als Operator - klein geschrieben
              werden sie zu normalen Suchbegriffen.
            </>
          ) : (
            <>
              Patterns kannst du frei markieren und kopieren. Mit{" "}
              <strong>Alt+Klick</strong> auf einen Pattern wird er direkt ins
              Suchfeld uebernommen (Regex-Checkbox wird automatisch aktiviert).
              Die Suche ignoriert Gross-/Kleinschreibung (i-Flag immer aktiv).
              Weitere Referenz:{" "}
              <a href="https://regex101.com/" target="_blank" rel="noreferrer noopener">
                regex101.com
              </a>
              .
            </>
          )}
        </p>
        {reference.map((section, idx) => (
          <section key={section.title} className="modal-section" id={sectionSlugs[idx].id}>
            <h3>{section.title}</h3>
            <table className="regex-table">
              <thead>
                <tr>
                  <th className="col-pat">Pattern</th>
                  <th className="col-desc">Beschreibung</th>
                  <th className="col-ex">Beispiel-Match</th>
                </tr>
              </thead>
              <tbody>
                {section.entries.map((e) => (
                  <tr
                    key={e.pattern}
                    className={`regex-row${e.info ? " regex-row-info" : ""}`}
                    onClick={e.info ? undefined : (ev) => onPatternClick(ev, e.pattern)}
                    title={
                      e.info
                        ? "Info-Eintrag - nicht uebernehmbar"
                        : "Markieren zum Kopieren. Alt+Klick irgendwo in der Zeile uebernimmt ins Suchfeld."
                    }
                  >
                    <td>
                      <code className={e.info ? "regex-pattern regex-pattern-info" : "regex-pattern"}>
                        {e.pattern}
                      </code>
                    </td>
                    <td>{e.desc}</td>
                    <td>{e.example ? <code>{e.example}</code> : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))}
      </div>
    </aside>
  );
}
