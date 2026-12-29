/**
 * True when `term` appears in `text` as its own word, so "engine" doesn't match
 * "engineer" and "ui" doesn't match "build". Plurals and version numbers still
 * count ("APIs", "Python3"), as do symbols ("C#", "C++", "Node.js").
 */
export function mentions(text: string, term: string) {
  const escaped = term.trim().toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (!escaped) return false;
  const ending = term.trim().length > 1 ? "(?:s|\\d+)?" : "";
  return new RegExp(`(?<![a-z0-9])${escaped}${ending}(?![a-z0-9#+])`).test(text.toLowerCase());
}
