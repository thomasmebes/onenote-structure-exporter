export function getContrastTextColor(hexColor: string | null | undefined): string {
  if (!hexColor) return "#1a1a1a";
  const h = hexColor.startsWith("#") ? hexColor.slice(1) : hexColor;
  if (h.length !== 6) return "#1a1a1a";
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  if ([r, g, b].some((n) => Number.isNaN(n))) return "#1a1a1a";
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? "#1a1a1a" : "#ffffff";
}
