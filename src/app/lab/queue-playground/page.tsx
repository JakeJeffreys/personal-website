import type { Metadata } from "next";
import Link from "next/link";
import { SectionHeading } from "@/components/ui";
import QueuePlayground from "./QueuePlayground";

export const metadata: Metadata = {
  title: "Queue playground — Lab — Jake Jeffreys",
  description: "An interactive queue simulation: spikes, slow consumers, poison messages, retries and dead-letter queues.",
};

export default function QueuePlaygroundPage() {
  return (
    <main className="min-h-screen px-6 py-24">
      <div className="mx-auto max-w-5xl">
        <Link
          href="/lab"
          className="mb-10 inline-block font-mono text-xs uppercase tracking-[0.14em] underline-offset-4 hover:underline"
          style={{ color: "var(--color-accent-ink)" }}
        >
          ← the lab
        </Link>
        <SectionHeading title="Queue playground" eyebrow="experiment" as="h1" />
        <QueuePlayground />
        <p className="mt-10 text-sm text-[var(--color-text-muted)]">
          Want the architecture view?{" "}
          <Link href="/lab/aws-cheat-sheet" className="underline underline-offset-4" style={{ color: "var(--color-accent-ink)" }}>
            AWS cheat sheet
          </Link>
        </p>
      </div>
    </main>
  );
}
