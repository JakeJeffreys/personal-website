import type { Metadata } from "next";
import Link from "next/link";
import { Fraunces } from "next/font/google";
import { SectionHeading } from "@/components/ui";
import DiceRoller from "./DiceRoller";

// Display face for this experiment only.
const display = Fraunces({ subsets: ["latin"], variable: "--font-dice-display", display: "swap" });

export const metadata: Metadata = {
  title: "Dice — Lab — Jake Jeffreys",
  description: "Roll up to six mixed dice, with odds and a narrator.",
};

export default function DicePage() {
  return (
    <main className="min-h-screen px-6 py-24">
      <div className={`${display.variable} mx-auto max-w-3xl`}>
        <Link
          href="/lab"
          className="mb-10 inline-block font-mono text-xs uppercase tracking-[0.14em] underline-offset-4 hover:underline"
          style={{ color: "var(--color-accent-ink)" }}
        >
          ← the lab
        </Link>
        <SectionHeading title="Dice" eyebrow="experiment" as="h1" className="[&_h1]:font-[family-name:var(--font-dice-display)]" />
        <DiceRoller />
      </div>
    </main>
  );
}
