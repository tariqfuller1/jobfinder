"use client";

import { useState, useTransition } from "react";
import { draftPromoPost, publishPromoToX, resolvePromoPost, savePromoPost } from "@/app/actions/promo";
import { X_BODY_LIMIT, xLength } from "@/lib/promo/validate";

export type PromoItem = {
  id: string;
  channel: string;
  topic: string;
  title: string | null;
  body: string;
  link: string;
  status: string;
  error: string | null;
  externalUrl: string | null;
  clicks: number;
  signups: number;
};

function Draft({ post, xConfigured }: { post: PromoItem; xConfigured: boolean }) {
  const [title, setTitle] = useState(post.title ?? "");
  const [body, setBody] = useState(post.body);
  const [message, setMessage] = useState<string | null>(post.error);
  const [pending, start] = useTransition();
  const isX = post.channel === "X";
  const tooLong = isX && xLength(body) > X_BODY_LIMIT;

  const composeUrl = isX
    ? `https://x.com/intent/post?${new URLSearchParams({ text: `${body}\n${post.link}` })}`
    : `https://www.reddit.com/submit?${new URLSearchParams({ type: "TEXT", title, text: `${body}\n\n${post.link}` })}`;

  const run = (action: () => Promise<{ error?: string }>) =>
    start(async () => {
      try {
        const saved = await savePromoPost(post.id, isX ? null : title, body);
        const result = saved.error ? saved : await action();
        setMessage(result.error ?? null);
      } catch {
        setMessage("Something went wrong. Refresh and try again.");
      }
    });

  return (
    <article className="card stack compact-stack">
      <div className="eyebrow">{isX ? "X" : "Reddit"} · {post.topic.replace(/-/g, " ")}</div>
      {!isX && <label>Title<input value={title} onChange={(e) => setTitle(e.target.value)} /></label>}
      <label>
        Post{isX && ` (${xLength(body)}/${X_BODY_LIMIT})`}
        <textarea rows={isX ? 3 : 9} value={body} onChange={(e) => setBody(e.target.value)} />
      </label>
      <p className="muted" style={{ margin: 0, fontSize: 12, overflowWrap: "anywhere" }}>Link added at the end: {post.link}</p>
      {!isX && (
        <p className="muted" style={{ margin: 0, fontSize: 12 }}>
          Check the subreddit&apos;s self-promotion rules first, and rewrite this in your own words.
        </p>
      )}
      {message && <p role="alert" style={{ margin: 0, color: "#f87171", fontSize: 13 }}>{message}</p>}
      <div className="actions">
        {isX && xConfigured && (
          <button type="button" className="button" disabled={pending || tooLong} onClick={() => run(() => publishPromoToX(post.id))}>
            Approve and post to X
          </button>
        )}
        <a className="button secondary" href={composeUrl} target="_blank" rel="noopener noreferrer">Open in {isX ? "X" : "Reddit"}</a>
        <button type="button" className="button secondary" disabled={pending} onClick={() => run(() => resolvePromoPost(post.id, "POSTED"))}>I posted it</button>
        <button type="button" className="button secondary" disabled={pending} onClick={() => run(async () => ({}))}>Save edits</button>
        <button type="button" className="button secondary" disabled={pending} onClick={() => run(() => resolvePromoPost(post.id, "REJECTED"))}>Reject</button>
      </div>
    </article>
  );
}

export function PromoQueue({ drafts, posted, xConfigured, sources }: {
  drafts: PromoItem[];
  posted: PromoItem[];
  xConfigured: boolean;
  sources: { source: string; signups: number }[];
}) {
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const draft = (channel: "X" | "REDDIT") =>
    start(async () => {
      try {
        setMessage((await draftPromoPost(channel)).error ?? null);
      } catch {
        setMessage("Could not write a draft. Try again.");
      }
    });

  return (
    <section className="stack">
      <div className="space-between">
        <h2 style={{ fontSize: 16, fontWeight: 600, color: "#d4d4d8", margin: 0 }}>Promotion ({drafts.length} waiting)</h2>
        <div className="actions">
          <button type="button" className="button secondary" disabled={pending} onClick={() => draft("X")}>Draft X post</button>
          <button type="button" className="button secondary" disabled={pending} onClick={() => draft("REDDIT")}>Draft Reddit post</button>
        </div>
      </div>
      {message && <p role="alert" style={{ margin: 0, color: "#f87171", fontSize: 13 }}>{message}</p>}
      {drafts.length === 0 && <p className="muted">No drafts waiting. The agent writes an X post daily and a Reddit post weekly.</p>}
      {drafts.map((p) => <Draft key={p.id} post={p} xConfigured={xConfigured} />)}

      {posted.length > 0 && (
        <div className="card stack compact-stack">
          <strong>Recent posts</strong>
          {posted.map((p) => (
            <div key={p.id} className="space-between" style={{ fontSize: 13 }}>
              <span>
                {p.channel === "X" ? "X" : "Reddit"} · {p.externalUrl
                  ? <a href={p.externalUrl} target="_blank" rel="noopener noreferrer">{p.title ?? p.body.slice(0, 80)}</a>
                  : p.title ?? p.body.slice(0, 80)}
              </span>
              <span className="muted" style={{ whiteSpace: "nowrap" }}>{p.clicks} clicks · {p.signups} signups</span>
            </div>
          ))}
        </div>
      )}
      {sources.length > 0 && (
        <div className="card stack compact-stack">
          <strong>Where signups came from</strong>
          {sources.map((s) => (
            <div key={s.source} className="space-between" style={{ fontSize: 13 }}><span>{s.source}</span><span className="muted">{s.signups}</span></div>
          ))}
        </div>
      )}
    </section>
  );
}
