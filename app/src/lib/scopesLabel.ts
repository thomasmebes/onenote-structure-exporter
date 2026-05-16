import type { SearchScopes } from "../hooks/useSearch";
import { scopesAreAll, scopesEmpty } from "../hooks/useSearch";

const SCOPE_LABELS: Record<keyof SearchScopes, string> = {
  title: "Titel",
  content: "Inhalt",
  section: "Abschnitt",
};

const ORDER: ReadonlyArray<keyof SearchScopes> = ["section", "title", "content"];

export function scopesLabel(scopes: SearchScopes): string {
  if (scopesAreAll(scopes)) return "Alles";
  if (scopesEmpty(scopes)) return "(keine → Alles)";
  return ORDER.filter((k) => scopes[k])
    .map((k) => SCOPE_LABELS[k])
    .join(", ");
}

export function scopesPlaceholder(scopes: SearchScopes): string {
  if (scopesAreAll(scopes) || scopesEmpty(scopes)) {
    return "Suche überall (Abschnitt, Titel, Inhalt)...";
  }
  const names = ORDER.filter((k) => scopes[k]).map((k) => SCOPE_LABELS[k]);
  if (names.length === 1) return `Suche nur in ${names[0]}...`;
  return `Suche in ${names.join(" + ")}...`;
}

export { SCOPE_LABELS, ORDER as SCOPE_ORDER };
