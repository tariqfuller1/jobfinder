export const X_BODY_LIMIT = 240; // 280 minus X's fixed 23 characters per link and the line break

/** Emoji and other wide characters count double on X, so count them that way. */
export function xLength(text: string) {
  return Array.from(text).reduce((n, ch) => n + (ch.codePointAt(0)! > 0x10ff ? 2 : 1), 0);
}

const numbersIn = (s: string) => (s.replace(/(\d),(?=\d{3})/g, "$1").match(/\d+/g) ?? []);

/** Returns why a draft can't be used, or null if it's fine. */
export function draftProblem(channel: "X" | "REDDIT", title: string | null, body: string, facts: string): string | null {
  const text = `${title ?? ""}\n${body}`;
  if (!body.trim()) return "empty body";
  if (/https?:|www\.|\.com\b/i.test(text)) return "contains a link";
  if (/[#@]\w/.test(text.replace(/C#/g, ""))) return "contains a hashtag or mention";
  if (channel === "X" && xLength(body) > X_BODY_LIMIT) return "too long for X";
  if (channel === "REDDIT" && (!title?.trim() || title.length > 200)) return "bad Reddit title";
  // Every number must come from our data, so the model can't invent a statistic.
  const allowed = new Set(numbersIn(facts));
  const invented = numbersIn(text).find((n) => !allowed.has(n));
  return invented ? `number ${invented} is not in the data` : null;
}
