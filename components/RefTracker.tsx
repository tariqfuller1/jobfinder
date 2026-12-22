"use client";

import { useEffect } from "react";

/** Reports the ?ref= code or the external site a logged-out visitor came from. */
export function RefTracker() {
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("ref") ?? undefined;
    let referrer: string | undefined;
    try {
      const host = new URL(document.referrer).hostname;
      if (host !== window.location.hostname) referrer = host;
    } catch {
      // No referrer.
    }
    if (!code && !referrer) return;
    fetch("/api/ref", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, referrer }),
      keepalive: true,
    }).catch(() => {});
  }, []);
  return null;
}
