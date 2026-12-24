"use client";

import { useEffect, useRef, useState } from "react";
import { Mail, Phone } from "lucide-react";

type Turnstile = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

type State =
  | { s: "idle" }
  | { s: "loading" }
  | { s: "unavailable" }
  | { s: "error" }
  | { s: "done"; email: string | null; phone: string | null };

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

let scriptPromise: Promise<void> | null = null;
function loadScript() {
  scriptPromise ??= new Promise<void>((resolve, reject) => {
    const el = document.createElement("script");
    el.src = SRC;
    el.async = true;
    el.onload = () => resolve();
    el.onerror = () => {
      scriptPromise = null;
      reject(new Error("turnstile script failed"));
    };
    document.head.appendChild(el);
  });
  return scriptPromise;
}

const linkClass =
  "inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-card)] underline underline-offset-4 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2";

/** Click-to-reveal contact info; the values only come from /api/contact after a Turnstile check. */
export default function ContactReveal({ className }: { className?: string }) {
  const [state, setState] = useState<State>({ s: "idle" });
  const widgetRef = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const firstLink = useRef<HTMLAnchorElement>(null);

  // Button unmounts on success, so hand focus to the first revealed link.
  useEffect(() => {
    if (state.s === "done") firstLink.current?.focus();
  }, [state]);

  useEffect(
    () => () => {
      if (widgetId.current) window.turnstile?.remove(widgetId.current);
    },
    []
  );

  async function reveal(token: string) {
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (res.status === 503) return setState({ s: "unavailable" });
      if (!res.ok) return setState({ s: "error" });
      const d = (await res.json()) as { email: string | null; phone: string | null };
      setState({ s: "done", email: d.email, phone: d.phone });
    } catch {
      setState({ s: "error" });
    }
  }

  async function onClick() {
    if (state.s === "loading") return;
    if (!SITE_KEY) return setState({ s: "unavailable" });
    setState({ s: "loading" });
    try {
      await loadScript();
      if (!window.turnstile || !widgetRef.current) throw new Error("no turnstile");
      if (widgetId.current) window.turnstile.remove(widgetId.current);
      widgetId.current = window.turnstile.render(widgetRef.current, {
        sitekey: SITE_KEY,
        appearance: "interaction-only",
        callback: (token: string) => void reveal(token),
        "error-callback": () => setState({ s: "error" }),
        "timeout-callback": () => setState({ s: "error" }),
      });
    } catch {
      setState({ s: "error" });
    }
  }

  const message =
    state.s === "loading"
      ? "Checking…"
      : state.s === "unavailable"
        ? "Contact info unavailable."
        : state.s === "error"
          ? "Couldn't verify. Try again."
          : null;

  return (
    <div className={className}>
      {state.s !== "done" && (
        <button
          type="button"
          onClick={onClick}
          aria-disabled={state.s === "loading"}
          className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-card)] font-mono text-sm underline underline-offset-4 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2"
          style={{ color: "var(--color-accent-ink)", outlineColor: "var(--color-accent-ink)" }}
        >
          <Mail className="h-4 w-4" aria-hidden="true" />
          Show contact info
        </button>
      )}
      <div ref={widgetRef} />
      <div aria-live="polite" role="status">
        {message && (
          <p className="font-mono text-xs" style={{ color: "var(--color-text-muted)" }}>
            {message}
          </p>
        )}
        {state.s === "done" && (
          <ul className="flex flex-wrap justify-center gap-x-6 text-sm">
            {state.email && (
              <li>
                <a
                  ref={firstLink}
                  href={`mailto:${state.email}`}
                  className={linkClass}
                  style={{ color: "var(--color-accent-ink)", outlineColor: "var(--color-accent-ink)" }}
                >
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  {state.email}
                </a>
              </li>
            )}
            {state.phone && (
              <li>
                <a
                  ref={state.email ? undefined : firstLink}
                  href={`tel:${state.phone.replace(/[^\d+]/g, "")}`}
                  className={linkClass}
                  style={{ color: "var(--color-accent-ink)", outlineColor: "var(--color-accent-ink)" }}
                >
                  <Phone className="h-4 w-4" aria-hidden="true" />
                  {state.phone}
                </a>
              </li>
            )}
          </ul>
        )}
      </div>
    </div>
  );
}
