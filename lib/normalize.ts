import { type NormalizedEmploymentType, type NormalizedExperienceLevel, type NormalizedWorkplaceType } from "@/types/jobs";

const NAMED_ENTITIES: Record<string, string> = {
  nbsp: " ", amp: "&", quot: '"', apos: "'", mdash: "—", ndash: "–", hellip: "…", bull: "•", middot: "·",
  lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", trade: "™", reg: "®", copy: "©", euro: "€", pound: "£",
  auml: "ä", ouml: "ö", uuml: "ü", Auml: "Ä", Ouml: "Ö", Uuml: "Ü", szlig: "ß", eacute: "é",
};

// Turns "&mdash;" and "&#8217;" into the characters they stand for. Codes it
// doesn't know are left as they are.
function decodeTextEntities(text: string) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] !== "#") return Object.hasOwn(NAMED_ENTITIES, code) ? NAMED_ENTITIES[code] : match;
    const point = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : match;
  });
}

export function stripHtml(html: string | null | undefined): string | null {
  if (!html) return null;
  // Some feeds (Greenhouse) send HTML that is itself escaped, so "&amp;" is
  // decoded first to reveal the codes and tags underneath it.
  const unescaped = html
    .replace(/<[^>]+>/g, " ")   // strip literal tags
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/<[^>]+>/g, " ");  // strip tags revealed by entity-decoding
  const text = decodeTextEntities(unescaped).replace(/\s+/g, " ").trim();
  return text || null;
}

// Match whole words only, so "Internal" isn't read as "intern", "Template" as
// "temp" or "Midwest" as "mid". Underscores count as separators ("intern_paid").
function hasWord(value: string, words: string): boolean {
  return new RegExp(`(?<![a-z])(?:${words})(?![a-z])`).test(value);
}

export function inferWorkplaceType(input: string | null | undefined): NormalizedWorkplaceType {
  const value = `${input ?? ""}`.toLowerCase();
  if (value.includes("remote")) return "REMOTE";
  if (value.includes("hybrid")) return "HYBRID";
  if (value.includes("on-site") || value.includes("onsite") || value.includes("on site") || value.includes("in office")) return "ONSITE";
  return "UNKNOWN";
}

export function inferEmploymentType(input: string | null | undefined): NormalizedEmploymentType {
  const value = `${input ?? ""}`.toLowerCase();
  if (hasWord(value, "interns?|internships?")) return "INTERNSHIP";
  if (value.includes("contract") || value.includes("freelance")) return "CONTRACT";
  if (value.includes("part-time") || value.includes("part time")) return "PART_TIME";
  if (hasWord(value, "temp|temporary")) return "TEMPORARY";
  if (value.includes("full-time") || value.includes("full time")) return "FULL_TIME";
  return "UNKNOWN";
}

export function inferExperienceLevel(input: string | null | undefined): NormalizedExperienceLevel {
  const value = `${input ?? ""}`.toLowerCase();
  if (hasWord(value, "interns?|internships?")) return "INTERN";
  if (value.includes("junior") || value.includes("entry") || value.includes("new grad")) return "ENTRY";
  if (value.includes("senior") || value.includes("principal")) return "SENIOR";
  if (hasWord(value, "staff|lead|leader|manager")) return "LEAD";
  if (hasWord(value, "mid")) return "MID";
  return "UNKNOWN";
}

export function parseTags(...values: Array<string | null | undefined>): string[] {
  return values
    .flatMap((value) => `${value ?? ""}`.split(/[,|/]/g))
    .map((item) => item.trim())
    .filter(Boolean)
    .filter((item, index, arr) => arr.indexOf(item) === index)
    .slice(0, 12);
}
