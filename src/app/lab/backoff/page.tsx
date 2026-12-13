import type { Metadata } from "next";
import Link from "next/link";
import { SectionHeading } from "@/components/ui";
import Backoff from "./Backoff";

export const metadata: Metadata = {
  title: "Retry backoff — Lab — Jake Jeffreys",
  description: "See how a retry policy spreads attempts over time.",
};

export default function BackoffPage() {
  return (
    <main className="min-h-screen px-6 py-24">
      <div className="mx-auto max-w-3xl">
        <Link
          href="/lab"
          className="mb-10 inline-block font-mono text-xs uppercase tracking-[0.14em] underline-offset-4 hover:underline"
          style={{ color: "var(--color-accent-ink)" }}
        >
          ← the lab
        </Link>
        <SectionHeading title="Retry backoff" eyebrow="experiment" as="h1" />
        <Backoff />
      </div>
    </main>
  );
}
