import type { MouseEvent } from "react";
import Highlighter from "react-highlight-words";

interface HighlightProps {
  text: string;
  /** Hervorzuhebende Terme. Bei plain/regex meist 1 Eintrag, bei boolean mehrere. */
  terms: string[];
  isRegex: boolean;
  onMarkClick?: (term: string) => void;
}

interface FindChunksArgs {
  textToHighlight: string;
}

interface Chunk {
  start: number;
  end: number;
}

function makeRegexFindChunks(query: string) {
  return ({ textToHighlight }: FindChunksArgs): Chunk[] => {
    if (!query) return [];
    let re: RegExp;
    try {
      re = new RegExp(query, "gi");
    } catch {
      return [];
    }
    const chunks: Chunk[] = [];
    let m: RegExpExecArray | null;
    while ((m = re.exec(textToHighlight)) !== null) {
      if (m[0].length === 0) {
        re.lastIndex++;
        continue;
      }
      chunks.push({ start: m.index, end: m.index + m[0].length });
    }
    return chunks;
  };
}

export function Highlight({ text, terms, isRegex, onMarkClick }: HighlightProps) {
  const clean = terms.map((t) => t.trim()).filter(Boolean);

  if (clean.length === 0) {
    if (!onMarkClick) return <>{text}</>;
    return <span>{text}</span>;
  }

  const handleClick = onMarkClick
    ? (e: MouseEvent<HTMLElement>) => {
        const target = e.target as HTMLElement;
        if (target.tagName !== "MARK") return;
        e.preventDefault();
        e.stopPropagation();
        onMarkClick(target.textContent ?? "");
      }
    : undefined;

  // Regex unterstuetzt nur einen Term (das eingegebene Pattern).
  const firstTerm = clean[0] ?? "";

  return (
    <span onClick={handleClick}>
      <Highlighter
        searchWords={isRegex ? [] : clean}
        autoEscape={!isRegex}
        textToHighlight={text}
        findChunks={isRegex ? makeRegexFindChunks(firstTerm) : undefined}
      />
    </span>
  );
}
