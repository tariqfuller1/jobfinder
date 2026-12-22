"use client";

import { useState, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { TurnstileWidget } from "@/components/TurnstileWidget";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNext = searchParams.get("next") ?? "";
  // After registration, land on /profile so new users set up their resume first.
  // After login, honour the ?next= param or fall back to /dashboard.
  const defaultNext = mode === "register" ? "/profile" : "/dashboard";
  // Validate that next is a same-origin relative path. Decode first to catch %2f//evil.com tricks,
  // then require a leading slash with no second slash or backslash.
  const decodedNext = (() => { try { return decodeURIComponent(rawNext); } catch { return ""; } })();
  const nextPath = /^\/[^/\\]/.test(decodedNext) || decodedNext === "/" ? decodedNext : defaultNext;
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [honeypot, setHoneypot] = useState("");

  const handleVerify = useCallback((token: string) => setTurnstileToken(token), []);
  const handleExpire = useCallback(() => setTurnstileToken(null), []);

  const siteKeySet = !!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (mode === "register" && password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (siteKeySet && !turnstileToken) {
      setError("Please complete the CAPTCHA.");
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName, email, password, turnstileToken: turnstileToken ?? undefined, _hp: honeypot }),
      });
      const data = await response.json();
      if (!response.ok) {
        setTurnstileToken(null);
        setError(data.error || "Could not complete that action.");
        setIsLoading(false);
        return;
      }
      // Keep isLoading=true — button stays in loading state while page navigates
      router.push(nextPath);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete that action.");
      setIsLoading(false);
    }
  };

  return (
    <form className="stack compact-stack" onSubmit={handleSubmit}>
      {/* Honeypot: hidden from real users, filled by bots */}
      <input
        type="text"
        name="website"
        value={honeypot}
        onChange={(e) => setHoneypot(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        style={{ position: "absolute", left: "-9999px", width: 1, height: 1, opacity: 0 }}
      />
      {mode === "register" ? (
        <label>
          Name
          <input
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            placeholder="Your name"
            required
          />
        </label>
      ) : null}

      <label>
        Email
        <input
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@example.com"
          required
        />
      </label>

      <label>
        Password
        <input
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="At least 8 characters"
          required
          minLength={8}
        />
      </label>

      {mode === "register" ? (
        <label>
          Confirm password
          <input
            type="password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            placeholder="Re-enter your password"
            required
            minLength={8}
          />
        </label>
      ) : null}

      <TurnstileWidget onVerify={handleVerify} onExpire={handleExpire} />

      {error ? <p className="muted" style={{ margin: 0 }}>{error}</p> : null}

      <div className="actions">
        <button className="button" type="submit" disabled={isLoading}>
          {isLoading && <span className="btn-spinner" aria-hidden="true" />}
          {isLoading ? (mode === "login" ? "Signing in…" : "Creating account…") : mode === "login" ? "Sign in" : "Create account"}
        </button>
      </div>
    </form>
  );
}
