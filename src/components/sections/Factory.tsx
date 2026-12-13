import Link from "next/link";
import { Label, SectionHeading } from "@/components/ui";
import { getFactoryState, type Deploys, type Run, type Runs, type StageId } from "@/lib/factory";
import "./factory.css";

type Kind = "agent" | "check" | "ship";

// In pipeline order. /lab/pipeline has the full story for each stage.
const STAGES: { id: StageId; kind: Kind; name: string; full: string }[] = [
  { id: "spec", kind: "agent", name: "Spec", full: "Spec agent" },
  { id: "build", kind: "agent", name: "Build", full: "Build agent" },
  { id: "inspect", kind: "check", name: "Tests", full: "CI and holdout tests" },
  { id: "review", kind: "agent", name: "Review", full: "Review agent" },
  { id: "gate", kind: "check", name: "Gate", full: "Merge gate" },
  { id: "deploy", kind: "ship", name: "Deploy", full: "Deploy" },
  { id: "prod", kind: "ship", name: "Live", full: "Production check" },
];

const month = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
const time = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" });
const duration = (m: number) =>
  m < 1 ? "under a minute" : m < 60 ? `${Math.round(m)} min` : `${Math.floor(m / 60)} h ${Math.round(m % 60)} min`;

/** Running total of deploys since the first one, week by week. The caption carries the numbers. */
function DeploySparkline({ deploys }: { deploys: Deploys }) {
  const { cumulative: c, total } = deploys;
  const w = 100;
  const h = 28;
  const x = (i: number) => (c.length > 1 ? (i / (c.length - 1)) * w : w);
  const y = (n: number) => h - 1 - (n / total) * (h - 2);
  // Steps, so a quiet week is a flat stretch rather than a slope.
  const line = c.map((n, i) => (i ? `H${x(i)} V${y(n)}` : `M0 ${y(n)}`)).join(" ");
  return (
    <div className="mt-5">
      <svg className="factory-spark" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
        <path d={`${line} H${w} V${h} H0 Z`} className="factory-spark-area" />
        <path d={`${line} H${w}`} className="factory-spark-line" />
      </svg>
      <Label className="mt-2 block">
        {total} production deploys since {month(deploys.since)}
      </Label>
    </div>
  );
}

/** Where the time went on the last shipped PR, in the same colors as the stages. */
function KeyDot({ className }: { className: string }) {
  return <span className={`factory-key-dot ${className}`} aria-hidden="true" />;
}

function LastRun({ run }: { run: Run }) {
  return (
    <div>
      <div className="factory-run" aria-hidden="true">
        {run.segments.map((s) => (
          <span
            key={s.kind}
            className={`factory-run-seg factory-kind-${s.kind}`}
            style={{ flexGrow: Math.max(s.minutes, 0.01) }}
            title={`${s.label}: ${duration(s.minutes)}`}
          />
        ))}
      </div>
      <p className="mt-2 text-sm leading-6" style={{ color: "var(--color-text-muted)" }}>
        Last run:{" "}
        <a href={run.href} className="factory-link font-mono">
          {run.label}
        </a>{" "}
        went from build label to live in {duration(run.minutes)}.
      </p>
      {/* The breakdown doubles as the bar's key: each color sits next to its own number. */}
      <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1 font-mono text-xs" style={{ color: "var(--color-text-muted)" }}>
        {run.segments.map((s) => (
          <li key={s.kind} className="flex items-center gap-1.5">
            <KeyDot className={`factory-kind-${s.kind}`} />
            {duration(s.minutes)} {s.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

function PanelHeader({ title, href, more }: { title: string; href: string; more: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4">
      <h3 className="font-mono text-xs uppercase tracking-[0.14em]" style={{ color: "var(--color-text)" }}>
        {title}
      </h3>
      <Link href={href} className="factory-link inline-flex min-h-11 items-center font-mono text-xs">
        {more} →
      </Link>
    </div>
  );
}

/** Running, needs-me and pass counts plus the last 24 runs as dots. /lab/control-room has the full panel. */
function ControlRoom({ runs, waiting }: { runs: Runs; waiting: number }) {
  const needs = waiting + runs.failing.length;
  const stats = [
    { value: runs.running, label: "running" },
    { value: needs, label: needs === 1 ? "needs me" : "need me", alert: needs > 0 },
    { value: runs.finished ? `${runs.passed}/${runs.finished}` : "—", label: "runs passed" },
  ];
  return (
    <div className="factory">
      <div className="px-4 pt-1 pb-4">
        <PanelHeader title="Control room" href="/lab/control-room" more="open the control room" />
        <div className="grid grid-cols-3 gap-3">
          {stats.map((s) => (
            <dl key={s.label} className="flex flex-col-reverse">
              <dt className="font-mono text-xs" style={{ color: "var(--color-text-muted)" }}>
                {s.label}
              </dt>
              <dd className={`text-2xl font-semibold tabular-nums tracking-tight${s.alert ? " factory-alert" : ""}`} style={{ color: "var(--color-text)" }}>
                {s.value}
              </dd>
            </dl>
          ))}
        </div>
        <div className="factory-dots mt-4" aria-hidden="true">
          {runs.recent.map((r, i) => (
            <span key={i} className={`factory-run-dot factory-run-${r.outcome}`} title={r.title} />
          ))}
        </div>
        <Label tone="dim" className="mt-2 block">
          last {runs.recent.length} workflow runs, oldest first ·{" "}
          {(["pass", "fail", "running"] as const).map((o) => (
            <span key={o} className="ml-2 inline-flex items-center gap-1.5">
              <KeyDot className={`factory-run-${o}`} />
              {o === "pass" ? "passed" : o === "fail" ? "failed" : "running"}
            </span>
          ))}
        </Label>
        {runs.failing.length > 0 && (
          <ul className="mt-3 flex flex-col gap-1 text-sm leading-6">
            {runs.failing.slice(0, 2).map((f) => (
              <li key={f.name} style={{ color: "var(--color-text-muted)" }}>
                <span className="factory-fail-dot" aria-hidden="true">
                  ●
                </span>{" "}
                {f.name} failed{f.subject ? ` on ${f.subject}` : ""} ·{" "}
                <a href={f.href} className="factory-link font-mono text-xs">
                  view run
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default async function Factory() {
  const state = await getFactoryState();
  const items = state?.items ?? [];
  const last = state?.lastDelivery ?? null;
  const live = new Set(items.map((it) => it.stage));

  return (
    <section id="factory" className="px-6 py-16">
      <div className="mx-auto max-w-5xl">
        <SectionHeading title="The factory, exposed" eyebrow="how this site gets built" />

        <div className="grid gap-10 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
          <div className="flex flex-col gap-6">
            <p className="text-base leading-7" style={{ color: "var(--color-text-muted)" }}>
              Most changes here start as an issue I file from my phone and are built by AI agents in a pipeline I
              designed. This is that pipeline with nothing hidden: what it&apos;s shipped, what&apos;s moving through it
              right now, and how healthy it is, live from GitHub.
            </p>

            {state && (
              <div>
                <p className="text-5xl font-semibold tracking-tight" style={{ color: "var(--color-accent-ink)" }}>
                  {state.shipped}
                </p>
                <Label className="mt-1 block">PRs shipped by agents so far</Label>
                {state.deploys && state.deploys.total > 0 && <DeploySparkline deploys={state.deploys} />}
              </div>
            )}

            {state?.lastRun && <LastRun run={state.lastRun} />}

            <p className="flex flex-wrap gap-x-5 font-mono text-sm">
              <Link href="/lab/pipeline-stats" className="factory-link inline-flex min-h-11 items-center">
                pipeline stats →
              </Link>
              <Link href="/lab/build-notes" className="factory-link inline-flex min-h-11 items-center">
                ship&apos;s log →
              </Link>
            </p>
          </div>

          <div className="flex flex-col gap-4">
            <div className="factory" aria-live="polite">
              <div className="px-4 pt-1 pb-4">
                <PanelHeader title="Pipeline" href="/lab/pipeline" more="how each stage works" />
                <ol className="factory-strip" aria-label="Pipeline stages, in order">
                  {STAGES.map((s) => (
                    <li key={s.id} className={`factory-step factory-kind-${s.kind}${live.has(s.id) ? " factory-step-live" : ""}`}>
                      <span className="factory-node" aria-hidden="true" />
                      <span className="factory-step-name" aria-hidden="true">
                        {s.name}
                      </span>
                      <span className="sr-only">
                        {s.full}
                        {live.has(s.id) ? ", work in progress" : ""}
                      </span>
                    </li>
                  ))}
                </ol>
                <p className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 font-mono text-xs" style={{ color: "var(--color-text-muted)" }}>
                  {(["agent", "check", "ship"] as const).map((k) => (
                    <span key={k} className="inline-flex items-center gap-1.5">
                      <KeyDot className={`factory-kind-${k}`} />
                      {k === "agent" ? "agents" : k === "check" ? "checks" : "shipping"}
                    </span>
                  ))}
                </p>
                {!state ? (
                  <p className="mt-4 text-sm" style={{ color: "var(--color-text-muted)" }}>
                    Live status is unavailable right now.
                  </p>
                ) : items.length ? (
                  items.map((it) => (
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
                  ))
                ) : (
                  last && (
                    <p className="factory-chip factory-chip-done">
                      ✓ all clear, ready for the next issue · last shipped{" "}
                      <a href={last.href} className="factory-link">
                        {last.label}
                      </a>{" "}
                      {last.title}
                    </p>
                  )
                )}
                <p className="mt-3 text-xs leading-5" style={{ color: "var(--color-text-muted)" }}>
                  <span className="factory-loop-icon factory-kind-agent" aria-hidden="true">
                    ↺
                  </span>{" "}
                  Every Monday a retro agent turns repeated misses into new CLAUDE.md rules for every agent above.
                </p>
              </div>
            </div>

            {state?.runs && <ControlRoom runs={state.runs} waiting={items.filter((it) => it.status === "waiting for me").length} />}

            {state && (
              <Label tone="dim" className="block">
                checked {time(state.fetchedAt)} UTC
              </Label>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
