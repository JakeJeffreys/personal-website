import Link from "next/link";
import type { CSSProperties } from "react";
import { Label, SectionHeading } from "@/components/ui";
import { getFactoryState, type Item, type StageId } from "@/lib/factory";
import "./factory.css";

type Stage = { id: StageId; step: number; name: string; does: string; detail: string };

// Last stage first, so work flows up. Facts come from .github/workflows/*, merge-policy.yml and CLAUDE.md.
const STAGES: Stage[] = [
  { id: "prod", step: 7, name: "Production check", does: "Smoke tests run against the live site, then the issue closes with links.", detail: "fails → needs-jake + rollback PR" },
  { id: "deploy", step: 6, name: "Deploy", does: "Vercel ships main to production.", detail: "preview per PR · instant rollback" },
  { id: "gate", step: 5, name: "Merge gate", does: "merge-policy.yml, read from main, decides. Lab PRs merge themselves; the rest wait for me.", detail: "zones · line budgets · Lighthouse tolerance" },
  { id: "review", step: 4, name: "Review agent", does: "A different model checks the PR against the issue and the screenshots.", detail: "claude-opus-5-5 · no edit tools · max 3 rounds" },
  { id: "inspect", step: 3, name: "Inspection", does: "Lint, types, build, smoke tests at 390 and 1280px, Lighthouse, links, and holdout tests the builder never saw.", detail: "perf 80+ · a11y 95+ · SEO 95+" },
  { id: "build", step: 2, name: "Build agent", does: "Writes the change on its own branch and opens a PR.", detail: "claude-sonnet-5-5 · 75 turns · one exact git push" },
  { id: "spec", step: 1, name: "Spec agent", does: "I file an idea from my phone. The spec agent turns it into checkable criteria.", detail: "claude-opus-5-5 · read-only · owner-only" },
  { id: "loop", step: 0, name: "Learning loop", does: "Every Monday the retro agent reads the week's PRs and proposes rules for repeated misses.", detail: "CLAUDE.md · merge-policy.yml" },
];

// Flow lines, left to right. `taps` are the steps where a flow connects to a stage.
const FLOWS = [
  { id: "lessons", name: "lessons", note: "back into the rules", from: 0, to: 7, taps: [0, 2, 7] },
  { id: "spec", name: "specs", note: "issues and criteria", from: 1, to: 4, taps: [1, 2, 3, 4] },
  { id: "code", name: "code", note: "branches and commits", from: 2, to: 6, taps: [2, 3, 4, 5, 6] },
  { id: "signal", name: "signals", note: "checks and verdicts", from: 3, to: 7, taps: [3, 4, 5, 7] },
] as const;

const date = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const time = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" });

function Flows({ step }: { step: number }) {
  return (
    <div className="factory-flows" aria-hidden="true">
      {FLOWS.map((f, i) => {
        if (step < f.from || step > f.to) return null;
        const style = { "--i": i } as CSSProperties;
        return (
          <span key={f.id} className={`factory-flow factory-flow-${f.id}`} style={style}>
            {step < f.to && <span className="factory-run factory-run-up" />}
            {step > f.from && <span className="factory-run factory-run-down" />}
            {(f.taps as readonly number[]).includes(step) && <span className="factory-tap" />}
          </span>
        );
      })}
    </div>
  );
}

function Marker({ items, done }: { items: Item[]; done: string | null }) {
  const label = items[0]?.label ?? done;
  return (
    <div className="factory-markers" aria-hidden="true">
      {label && (
        <span className={items.length ? "factory-marker" : "factory-marker factory-marker-done"}>
          {items.length ? <span className="factory-dot">● </span> : "✓ "}
          {label}
          {items.length > 1 && <span className="factory-marker-more">+{items.length - 1}</span>}
        </span>
      )}
    </div>
  );
}

export default async function Factory() {
  const state = await getFactoryState();
  const items = state?.items ?? [];
  const last = state?.lastDelivery ?? null;

  return (
    <section id="factory" className="px-6 py-16">
      <div className="mx-auto max-w-5xl">
        <SectionHeading title="The factory, exposed" eyebrow="how this site gets built" />

        <div className="grid gap-10 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
          <div className="flex flex-col gap-6">
            <p className="text-base leading-7" style={{ color: "var(--color-text-muted)" }}>
              Most changes here start as an issue I file from my phone and are built by AI agents in a pipeline I
              designed. This is that pipeline with nothing hidden: every stage, what runs it, what flows between stages,
              and what&apos;s moving through it right now.
            </p>

            <ul className="flex flex-col gap-2" aria-label="Legend">
              {FLOWS.map((f) => (
                <li key={f.id} className="flex items-center gap-3">
                  <span className={`factory-swatch factory-flow-${f.id}`} aria-hidden="true" />
                  <Label>
                    <span style={{ color: "var(--color-text)" }}>{f.name}</span> · {f.note}
                  </Label>
                </li>
              ))}
              <li className="flex items-center gap-3">
                <span className="factory-swatch factory-swatch-live" aria-hidden="true" />
                <Label>
                  <span style={{ color: "var(--color-text)" }}>live</span> · work in progress, from GitHub
                </Label>
              </li>
            </ul>

            <div aria-live="polite">
              <Label tone="accent" className="mb-2 block uppercase tracking-[0.14em]">
                in progress
              </Label>
              {!state ? (
                <p className="text-sm leading-6" style={{ color: "var(--color-text-muted)" }}>
                  Live status is unavailable right now.
                </p>
              ) : items.length ? (
                <ul className="flex flex-col gap-2 text-sm leading-6">
                  {items.map((it) => (
                    <li key={it.label}>
                      <a href={it.href} className="factory-link font-mono">
                        {it.label}
                      </a>{" "}
                      <span style={{ color: "var(--color-text)" }}>{it.title}</span>
                      <span style={{ color: "var(--color-text-muted)" }}>
                        {" "}
                        · {it.status}, {STAGES.find((s) => s.id === it.stage)?.name}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm leading-6" style={{ color: "var(--color-text-muted)" }}>
                  Nothing right now.
                  {last && (
                    <>
                      {" "}
                      Last shipped:{" "}
                      <a href={last.href} className="factory-link font-mono">
                        {last.label}
                      </a>{" "}
                      <span style={{ color: "var(--color-text)" }}>{last.title}</span>, {date(last.merged)}.
                    </>
                  )}
                </p>
              )}
              {state && (
                <Label tone="dim" className="mt-2 block">
                  {state.shipped} PRs shipped by agents · checked {time(state.fetchedAt)} UTC
                </Label>
              )}
            </div>

            <ul className="flex flex-col gap-1 font-mono text-sm">
              {[
                { href: "/lab/pipeline", label: "walk through a real run →" },
                { href: "/lab/pipeline-stats", label: "pipeline stats →" },
                { href: "/lab/build-notes", label: "the build agent's ship's log →" },
              ].map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="factory-link inline-flex min-h-11 items-center">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <ol className="factory-stages" aria-label="Pipeline stages, last stage first">
            {STAGES.map((s) => {
              const here = items.filter((it) => it.stage === s.id);
              const done = !items.length && s.id === "prod" && last ? last.label : null;
              return (
                <li key={s.id} className={`factory-stage factory-stage-${s.id}`}>
                  <Flows step={s.step} />
                  <div className="factory-body">
                    {here.length > 0 && (
                      <p className="factory-here font-mono text-xs">
                        {here.map((it) => `${it.label} ${it.status}`).join(", ")}
                      </p>
                    )}
                    <h3 className="text-base font-semibold tracking-tight" style={{ color: "var(--color-text)" }}>
                      {s.name}
                    </h3>
                    <p className="mt-1 text-sm leading-6" style={{ color: "var(--color-text-muted)" }}>
                      {s.does}
                    </p>
                    <p className="mt-2 font-mono text-xs leading-5" style={{ color: "var(--color-text-dim)" }}>
                      {s.detail}
                    </p>
                  </div>
                  <Marker items={here} done={done} />
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
