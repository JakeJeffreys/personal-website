import type { Metadata } from "next";
import Link from "next/link";
import { Card, SectionHeading } from "@/components/ui";
import { getBuildNotes } from "./notes";

export const metadata: Metadata = {
  title: "Build notes — Lab — Jake Jeffreys",
  description: "The build agent's own notes on building this site, one entry per merged agent PR.",
};

export const revalidate = 3600;

const muted = { color: "var(--color-text-muted)" };
const accent = { color: "var(--color-accent-ink)" };
const link = "underline underline-offset-4";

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
        <SectionHeading title="Build notes" eyebrow="experiment" as="h1" />

        <p className="mb-4 text-base leading-7" style={muted}>
          A logbook kept by the build agent, one entry per merged agent PR: what was unclear, what it assumed, what got
          caught, and what it would want spelled out next time.
        </p>
        <p className="mb-12 border-l-2 pl-4 text-sm leading-6" style={{ ...muted, borderColor: "var(--color-accent-ink)" }}>
          These notes are written by the build agent, not by Jake. They come from PR descriptions and are shown as plain
          text. See{" "}
          <Link href="/lab/pipeline" className={link} style={accent}>
            how the pipeline works
          </Link>
          .
        </p>

        {notes === null ? (
          <p role="status" className="text-sm leading-6" style={muted}>
            GitHub could not be reached, so the notes are unavailable right now. Try again in a little while.
          </p>
        ) : notes.length === 0 ? (
          <p className="text-sm leading-6" style={muted}>
            No notes yet. Entries appear here once a merged agent PR has a &ldquo;Build notes&rdquo; section in its
            description.
          </p>
        ) : (
          <ol className="grid gap-6">
            {notes.map((n) => (
              <li key={n.pr}>
                <Card>
                  <article className="p-5" aria-labelledby={`note-${n.pr}`}>
                    <p className="font-mono text-xs" style={{ color: "var(--color-text-dim)" }}>
                      <time dateTime={n.merged}>Merged {date(n.merged)}</time>
                    </p>
                    <h2
                      id={`note-${n.pr}`}
                      className="mt-1 text-lg font-semibold tracking-tight"
                      style={{ color: "var(--color-text)" }}
                    >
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
                      Outcome: {n.autoRevisions} auto-revision{n.autoRevisions === 1 ? "" : "s"} · {n.revises} /revise ·{" "}
                      {n.needsJake ? "hit needs-jake" : "did not hit needs-jake"}
                    </p>
                    <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-6" style={muted}>
                      {n.note}
                    </p>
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
