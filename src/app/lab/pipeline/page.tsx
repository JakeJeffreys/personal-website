import type { Metadata } from "next";
import Link from "next/link";
import { SectionHeading } from "@/components/ui";
import PipelineDiagram from "./PipelineDiagram";
import ZoneLadder from "./ZoneLadder";
import { why } from "./stages";

export const metadata: Metadata = {
  title: "Agent pipeline — Lab — Jake Jeffreys",
  description: "How an issue filed from a phone becomes a live page on this site, mostly without me.",
};

const muted = { color: "var(--color-text-muted)" };
const heading = { color: "var(--color-text)" };

export default function PipelinePage() {
  return (
    <main className="min-h-screen px-6 py-24">
      <div className="mx-auto max-w-6xl">
        <Link
          href="/lab"
          className="mb-10 inline-block font-mono text-xs uppercase tracking-[0.14em] underline-offset-4 hover:underline"
          style={{ color: "var(--color-accent-ink)" }}
        >
          ← the lab
        </Link>
        <SectionHeading title="The agent pipeline" eyebrow="experiment" as="h1" />

        <p className="mb-10 max-w-3xl text-base leading-7" style={muted}>
          I file an issue from my phone. A build agent writes the change, CI gates check it, a second agent reviews it, a
          merge policy decides whether it needs me, and a production check confirms it is live. This page was built by that
          same pipeline. Tap a stage or a loop to read about it, or walk through a real run at your own pace. Want the numbers?{" "}
          <Link href="/lab/pipeline-stats" className="underline underline-offset-4" style={{ color: "var(--color-accent-ink)" }}>
            See the pipeline stats
          </Link>
          .
        </p>

        <PipelineDiagram />

        <p className="mt-6 max-w-3xl text-sm leading-6" style={muted}>
          Want the agent&apos;s side of it? Read its{" "}
          <Link href="/lab/build-notes" className="underline underline-offset-4" style={{ color: "var(--color-accent-ink)" }}>
            ship&apos;s log
          </Link>
          .
        </p>

        <section aria-labelledby="zones" className="mt-16 max-w-3xl">
          <h2 id="zones" className="mb-2 text-2xl font-semibold tracking-tight" style={heading}>
            What the merge gate checks
          </h2>
          <p className="mb-6 text-sm leading-6" style={muted}>
            A PR gets the strictest rules of every zone it touches. The longer the bar, the stricter the zone.
          </p>
          <ZoneLadder />
        </section>

        <section aria-labelledby="why" className="mt-16 max-w-3xl">
          <h2 id="why" className="mb-4 text-2xl font-semibold tracking-tight" style={heading}>
            Why bother
          </h2>
          {why.map((p) => (
            <p key={p} className="mb-3 text-base leading-7" style={muted}>
              {p}
            </p>
          ))}
        </section>
      </div>
    </main>
  );
}
