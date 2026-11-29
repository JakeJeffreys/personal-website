import type { Metadata } from "next";
import Link from "next/link";
import { Card, SectionHeading } from "@/components/ui";
import { Special_Elite } from "next/font/google";
import { getBuildNotes } from "./notes";

// Typewriter face for log entries, loaded for this experiment only.
const typewriter = Special_Elite({ weight: "400", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: "Ship's log — Lab — Jake Jeffreys",
  description: "The build agent's ship's log for this site, one voyage per merged agent PR.",
};

export const revalidate = 3600;

const muted = { color: "var(--color-text-muted)" };
const strong = { color: "var(--color-text)" };
const accent = { color: "var(--color-accent-ink)" };
const link = "underline underline-offset-4";

// Ruled logbook paper: faint rules from the border token.
const ruled = {
  lineHeight: "1.75rem",
  backgroundImage: "repeating-linear-gradient(transparent 0 1.6875rem, var(--color-border) 1.6875rem 1.75rem)",
};

const cast: [string, string][] = [
  ["Captain", "Jake, who writes the orders (the issue)"],
  ["Quartermaster", "the review agent"],
  ["Harbor inspectors", "CI: lint, build, tests, Lighthouse"],
  ["Port", "production"],
];

const date = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });

export default async function BuildNotesPage() {
  const notes = await getBuildNotes();

  return (
    <main className="min-h-screen px-6 py-24">
      <div className="mx-auto max-w-3xl">
        <Link
          href="/lab"
          className="mb-10 inline-block font-mono text-xs uppercase tracking-[0.14em] underline-offset-4 hover:underline"
          style={accent}
        >
          ← the lab
        </Link>
        <SectionHeading title="Ship's log" eyebrow="experiment" as="h1" />

        <p className="mb-4 text-base leading-7" style={muted}>
          The build agent&rsquo;s ship&rsquo;s log, one voyage per merged agent PR: what was unclear, what it assumed,
          what got caught, and what it would want spelled out next time.
        </p>
        <p className="mb-6 border-l-2 pl-4 text-sm leading-6" style={{ ...muted, borderColor: "var(--color-accent-ink)" }}>
          The log is written by the build agent, not by Jake. It comes from PR descriptions and is shown as plain text.
          See{" "}
          <Link href="/lab/pipeline" className={link} style={accent}>
            how the pipeline works
          </Link>
          .
        </p>
        <dl className="mb-12 grid gap-x-6 gap-y-1 font-mono text-xs leading-5 sm:grid-cols-[auto_1fr]" style={muted}>
          {cast.map(([who, what]) => (
            <div key={who} className="contents">
              <dt style={strong}>{who}</dt>
              <dd className="mb-2 sm:mb-0">{what}</dd>
            </div>
          ))}
        </dl>

        {notes === null ? (
          <p role="status" className="text-sm leading-6" style={muted}>
            GitHub could not be reached, so the log is unavailable right now. Try again in a little while.
          </p>
        ) : notes.length === 0 ? (
          <div className="flex items-start gap-4">
            <svg viewBox="0 0 48 48" width="48" height="48" fill="none" stroke="var(--color-text-muted)" strokeWidth="1.5" aria-hidden="true" className="shrink-0">
              <circle cx="24" cy="24" r="20" />
              <circle cx="24" cy="24" r="16" strokeOpacity="0.4" />
              <path d="M24 4v6M24 38v6M4 24h6M38 24h6" />
              <path d="M24 10l4 14-4 14-4-14z" fill="var(--color-accent-ink)" stroke="var(--color-accent-ink)" strokeLinejoin="round" />
              <circle cx="24" cy="24" r="2" fill="var(--color-background)" />
            </svg>
            <p className={`${typewriter.className} text-sm leading-7`} style={muted}>
              The log is empty. Voyages appear here once a merged agent PR has a &ldquo;Ship&rsquo;s log&rdquo; section
              in its description.
            </p>
          </div>
        ) : (
          <ol className="grid gap-6">
            {notes.map((n) => (
              <li key={n.pr}>
                <Card>
                  <article className="p-5" aria-labelledby={`note-${n.pr}`}>
                    <p className="font-mono text-xs" style={{ color: "var(--color-text-dim)" }}>
                      <time dateTime={n.merged}>Merged {date(n.merged)}</time>
                    </p>
                    <h2 id={`note-${n.pr}`} className="mt-1 text-lg font-semibold tracking-tight" style={strong}>
                      {n.title}
                    </h2>
                    <p className="mt-1 font-mono text-xs">
                      {n.issueUrl && (
                        <>
                          <a href={n.issueUrl} className={link} style={accent}>
                            Issue #{n.issue}
                          </a>
                          {" · "}
                        </>
                      )}
                      <a href={n.prUrl} className={link} style={accent}>
                        PR #{n.pr}
                      </a>
                    </p>
                    <p className="mt-3 font-mono text-xs leading-5" style={muted}>
                      {n.outcomeKnown
                        ? `Outcome: ${n.autoRevisions} auto-revision${n.autoRevisions === 1 ? "" : "s"} · ${n.revises} /revise · ${n.needsJake ? "hit needs-jake" : "did not hit needs-jake"}`
                        : `Outcome: unknown (too old for the history fetched)${n.needsJake ? " · hit needs-jake" : ""}`}
                    </p>
                    <ol className="mt-4 grid gap-4">
                      {n.entries.map((e, i) => (
                        <li key={i} style={ruled} className={`${typewriter.className} text-sm`}>
                          {(e.when || e.trigger) && (
                            <p className="text-xs" style={{ ...strong, lineHeight: "1.75rem" }}>
                              {e.when}
                              {e.when && e.trigger && " · "}
                              {e.trigger}
                            </p>
                          )}
                          {e.lines.map((l, j) =>
                            /^[-*\s]*lesson:/i.test(l) ? (
                              <p
                                key={j}
                                className="break-words border-l-2 pl-3 underline decoration-2 underline-offset-4"
                                style={{ ...strong, borderColor: "var(--color-accent-ink)" }}
                              >
                                {l}
                              </p>
                            ) : (
                              <p key={j} className="break-words" style={muted}>
                                {l}
                              </p>
                            ),
                          )}
                        </li>
                      ))}
                    </ol>
                  </article>
                </Card>
              </li>
            ))}
          </ol>
        )}
      </div>
    </main>
  );
}
