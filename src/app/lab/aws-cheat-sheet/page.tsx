import type { Metadata } from "next";
import { Caveat } from "next/font/google";
import Link from "next/link";
import Board from "./Board";
import "./whiteboard.css";

const caveat = Caveat({ subsets: ["latin"], variable: "--font-wb", display: "swap" });

export const metadata: Metadata = {
  title: "AWS cheat sheet — Lab — Jake Jeffreys",
  description: "Common AWS architecture patterns sketched as small diagrams, each with when to use it and one gotcha.",
};

export default function AwsCheatSheetPage() {
  return (
    <main className={`${caveat.variable} min-h-screen px-4 py-24 sm:px-6`}>
      <div className="mx-auto max-w-6xl">
        <Link
          href="/lab"
          className="mb-8 inline-block font-mono text-xs uppercase tracking-[0.14em] underline-offset-4 hover:underline"
          style={{ color: "var(--color-accent-ink)" }}
        >
          ← the lab
        </Link>
        <div className="wb rounded-xl p-4 sm:p-6" style={{ border: "2px solid var(--wb-ink)" }}>
          <h1 className="wb-hand mb-1 text-5xl font-bold">AWS cheat sheet</h1>
          <p className="mb-5 text-sm" style={{ color: "var(--wb-muted)" }}>
            Common patterns, sketched. Tap one for a bigger view. This is standard AWS guidance, so check the docs for limits and pricing.
          </p>
          <Board />
        </div>
      </div>
    </main>
  );
}
