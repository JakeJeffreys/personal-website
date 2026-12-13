import Link from "next/link";
import { Label, SectionHeading } from "@/components/ui";
import { getFactoryState, type StageId } from "@/lib/factory";
import "./factory.css";

type Kind = "agent" | "check" | "ship";
type Stage = { id: StageId; kind: Kind; name: string; does: string; detail: string };

// In pipeline order. Facts come from .github/workflows/*, merge-policy.yml and CLAUDE.md.
const STAGES: Stage[] = [
  { id: "spec", kind: "agent", name: "Spec agent", does: "I file an idea from my phone. The spec agent turns it into checkable criteria.", detail: "claude-opus-5-5 · read-only · owner-only" },
  { id: "build", kind: "agent", name: "Build agent", does: "Writes the change on its own branch and opens a PR.", detail: "claude-sonnet-5-5 · 75 turns · one exact git push" },
  { id: "inspect", kind: "check", name: "Inspection", does: "Lint, types, build, smoke tests at 390 and 1280px, Lighthouse, links, and holdout tests the builder never saw.", detail: "perf 80+ · a11y 95+ · SEO 95+" },
  { id: "review", kind: "agent", name: "Review agent", does: "A different model checks the PR against the issue and the screenshots.", detail: "claude-opus-5-5 · no edit tools · max 3 rounds" },
  { id: "gate", kind: "check", name: "Merge gate", does: "merge-policy.yml, read from main, decides. Lab PRs merge themselves; the rest wait for me.", detail: "zones · line budgets · Lighthouse tolerance" },
  { id: "deploy", kind: "ship", name: "Deploy", does: "Vercel ships main to production.", detail: "preview per PR · instant rollback" },
  { id: "prod", kind: "ship", name: "Production check", does: "Smoke tests run against the live site, then the issue closes with links.", detail: "fails → needs-jake + rollback PR" },
];

const date = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const time = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" });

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
              designed. This is that pipeline with nothing hidden: every stage, what runs it, and what&apos;s moving
              through it right now, live from GitHub.
            </p>

            {state && (
              <div>
                <p className="text-5xl font-semibold tracking-tight" style={{ color: "var(--color-accent-ink)" }}>
                  {state.shipped}
                </p>
                <Label className="mt-1 block">PRs shipped by agents so far</Label>
              </div>
            )}

            <div aria-live="polite">
              <Label tone="accent" className="mb-2 block uppercase tracking-[0.14em]">
                right now
              </Label>
              <p className="text-sm leading-6" style={{ color: "var(--color-text-muted)" }}>
                {!state
                  ? "Live status is unavailable right now."
                  : items.length
                    ? `${items.length} in progress, each marked on its stage.`
                    : "Nothing in progress. The last PR shipped is marked on the production check."}
              </p>
              {state && (
                <Label tone="dim" className="mt-2 block">
                  checked {time(state.fetchedAt)} UTC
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

          <div className="factory">
            <ol className="factory-stages" aria-label="Pipeline stages, in order">
              {STAGES.map((s) => {
                const here = items.filter((it) => it.stage === s.id);
                const shipped = !items.length && s.id === "prod" ? last : null;
                return (
                  <li key={s.id} className={`factory-stage factory-kind-${s.kind}${here.length ? " factory-stage-live" : ""}`}>
                    <span className="factory-node" aria-hidden="true" />
                    <h3 className="flex flex-wrap items-center gap-2 text-base font-semibold tracking-tight" style={{ color: "var(--color-text)" }}>
                      {s.name}
                      <span className="factory-tag">{s.kind}</span>
                    </h3>
                    <p className="mt-1 text-sm leading-6" style={{ color: "var(--color-text-muted)" }}>
                      {s.does}
                    </p>
                    <p className="mt-2 font-mono text-xs leading-5" style={{ color: "var(--color-text-dim)" }}>
                      {s.detail}
                    </p>
                    {here.map((it) => (
                      <p key={it.label} className="factory-chip">
                        <span className="factory-dot" aria-hidden="true">
                          ●
                        </span>{" "}
                        now:{" "}
                        <a href={it.href} className="factory-link">
                          {it.label}
                        </a>{" "}
                        {it.title} · {it.status}
                      </p>
                    ))}
                    {shipped && (
                      <p className="factory-chip factory-chip-done">
                        ✓ last shipped:{" "}
                        <a href={shipped.href} className="factory-link">
                          {shipped.label}
                        </a>{" "}
                        {shipped.title} · {date(shipped.merged)}
                      </p>
                    )}
                  </li>
                );
              })}
            </ol>

            <div className="factory-loop factory-kind-agent">
              <h3 className="flex flex-wrap items-center gap-2 text-base font-semibold tracking-tight" style={{ color: "var(--color-text)" }}>
                <span className="factory-loop-icon" aria-hidden="true">
                  ↺
                </span>
                Learning loop
                <span className="factory-tag">agent</span>
              </h3>
              <p className="mt-1 text-sm leading-6" style={{ color: "var(--color-text-muted)" }}>
                Every Monday a retro agent reads the week&apos;s PRs and proposes CLAUDE.md rules for repeated misses.
                Every agent above reads CLAUDE.md first.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
