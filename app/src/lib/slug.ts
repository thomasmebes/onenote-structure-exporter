export function makeSlug(name: string, index: number): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const safe = cleaned || "s";
  return `sec-${index}-${safe}`;
}
