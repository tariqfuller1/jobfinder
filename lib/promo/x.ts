import { createHmac, randomBytes } from "node:crypto";

const ENDPOINT = "https://api.x.com/2/tweets";

function credentials() {
  const { X_API_KEY, X_API_SECRET, X_ACCESS_TOKEN, X_ACCESS_SECRET } = process.env;
  if (!X_API_KEY || !X_API_SECRET || !X_ACCESS_TOKEN || !X_ACCESS_SECRET) return null;
  return { key: X_API_KEY, secret: X_API_SECRET, token: X_ACCESS_TOKEN, tokenSecret: X_ACCESS_SECRET };
}

export function isXConfigured() {
  return credentials() !== null;
}

const enc = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

/** OAuth 1.0a header. JSON bodies are not part of the signature. */
export function oauthHeader(
  method: string,
  url: string,
  c: { key: string; secret: string; token: string; tokenSecret: string },
  nonce = randomBytes(16).toString("hex"),
  timestamp = Math.floor(Date.now() / 1000).toString(),
) {
  const params: Record<string, string> = {
    oauth_consumer_key: c.key,
    oauth_nonce: nonce,
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: timestamp,
    oauth_token: c.token,
    oauth_version: "1.0",
  };
  const paramString = Object.keys(params).sort().map((k) => `${enc(k)}=${enc(params[k])}`).join("&");
  const base = [method, enc(url), enc(paramString)].join("&");
  params.oauth_signature = createHmac("sha1", `${enc(c.secret)}&${enc(c.tokenSecret)}`).update(base).digest("base64");
  return "OAuth " + Object.keys(params).sort().map((k) => `${enc(k)}="${enc(params[k])}"`).join(", ");
}

/** Publishes a post and returns its URL. idempotencyKey stops a retry posting twice. */
export async function postToX(text: string, idempotencyKey: string): Promise<string> {
  const c = credentials();
  if (!c) throw new Error("X API keys are not set.");
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: oauthHeader("POST", ENDPOINT, c),
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify({ text }),
    signal: AbortSignal.timeout(20_000),
  });
  const body = await res.json().catch(() => null);
  const id = body?.data?.id;
  if (!res.ok || !id) {
    throw new Error(`X returned ${res.status}: ${body?.detail ?? body?.title ?? body?.message ?? "unknown error"}`.slice(0, 300));
  }
  return `https://x.com/i/status/${id}`;
}
