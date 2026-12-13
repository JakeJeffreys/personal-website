import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Link from "next/link";
import { Card, Label, SectionHeading } from "@/components/ui";
import { getControlRoom, type BoardCard, type Kind, type Outcome, type Signal, type StageId } from "./data";
import { Ago, AutoRefresh } from "./Live";
import "./control-room.css";

export const metadata: Metadata = {
  title: "Control room — Lab — Jake Jeffreys",
  description: "A live control panel for the agent pipeline that builds this site: stages, runs, failures, and what needs me.",
};

export const revalidate = 300;

const muted = { color: "var(--color-text-muted)" };
const heading = { color: "var(--color-text)" };
const link = { color: "var(--color-accent-ink)" };

const STAGES: { id: StageId; name: string; kind: Kind | null }[] = [
  { id: "queue", name: "Queue", kind: null },
  { id: "spec", name: "Spec", kind: "agent" },
  { id: "build", name: "Build", kind: "agent" },
  { id: "checks", name: "Checks", kind: "check" },
  { id: "review", name: "Review", kind: "agent" },
  { id: "gate", name: "Merge gate", kind: "check" },
  { id: "shipping", name: "Shipping", kind: "ship" },
];

const WORD: Record<Signal, string> = { pass: "passed", fail: "failed", running: "running", cancelled: "cancelled", pending: "pending" };

function Dot({ s }: { s: Signal }) {
  return <span className={`cr-dot cr-${s}`} aria-hidden="true" />;
}

function SignalChip({ name, s }: { name: string; s: Signal }) {
  return (
    <span className="cr-chip">
      <Dot s={s} />
      {name}
      <span className="sr-only"> {WORD[s]}</span>
    </span>
  );
}

function StageCard({ c }: { c: BoardCard }) {
  return (
    <li className={c.needsYou ? "cr-card cr-card-alert" : "cr-card"}>
      <p className="font-mono text-xs" style={muted}>
        <a href={c.href} className="underline underline-offset-4" style={link}>
          {c.label}
        </a>{" "}
        · <Ago iso={c.since} />
      </p>
      <p className="mt-1 text-sm font-medium leading-5" style={heading}>
        {c.title}
      </p>
      <p className="mt-1 text-xs leading-5" style={muted}>
        {c.status}
      </p>
      {c.ci && (
        <p className="mt-2 flex flex-wrap gap-1.5">
          <SignalChip name="CI" s={c.ci} />
          {c.holdout && <SignalChip name="holdout" s={c.holdout} />}
          {c.review && <SignalChip name="review" s={c.review} />}
        </p>
      )}
    </li>
  );
}

const outcomeWord = (o: Outcome | null) => (o === null ? "no recent runs" : WORD[o]);

export default async function ControlRoomPage() {
  const data = await getControlRoom();

  return (
    <main className="min-h-screen px-6 py-24">
      <AutoRefresh />
      <div className="mx-auto max-w-6xl">
        <Link
          href="/lab"
          className="mb-10 inline-block font-mono text-xs uppercase tracking-[0.14em] underline-offset-4 hover:underline"
          style={link}
        >
          ← the lab
        </Link>
        <SectionHeading title="Control room" eyebrow="experiment" as="h1" />
        <p className="max-w-2xl text-base leading-7" style={muted}>
          A live view of the{" "}
          <Link href="/lab/pipeline" className="underline underline-offset-4" style={link}>
            agent pipeline
          </Link>{" "}
          that builds this site: what&apos;s in each stage, what&apos;s running, what&apos;s failing, and what&apos;s
          waiting on me. Everything comes from this repo&apos;s GitHub data and refreshes every few minutes.
        </p>
        {data && (
          <Label tone="dim" className="mt-3 block">
            updated <Ago iso={data.fetchedAt} />
          </Label>
        )}

        {!data ? (
          <Card className="mt-10">
            <div className="p-5" role="status">
              <h2 className="text-lg font-semibold tracking-tight" style={heading}>
                Couldn&apos;t reach GitHub
              </h2>
              <p className="mt-1 text-sm leading-6" style={muted}>
                Probably a rate limit. The page tries again in a few minutes.
              </p>
            </div>
          </Card>
        ) : (
          <>
            <dl className="mt-10 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                { label: "running now", value: String(data.running) },
                { label: "needs me", value: String(data.attention.length), alert: data.attention.length > 0 },
                { label: "runs passed, last 50", value: data.finished ? `${data.passed} of ${data.finished}` : "—" },
                {
                  label: `last deploy · prod check ${outcomeWord(data.prodCheck)}`,
                  value: data.lastDeploy ? <Ago iso={data.lastDeploy.at} /> : "—",
                },
              ].map((t) => (
                <Card key={t.label}>
                  <div className="flex h-full flex-col-reverse justify-end gap-1 p-4">
                    <dt className="font-mono text-xs leading-4" style={muted}>
                      {t.label}
                    </dt>
                    <dd className={`text-2xl font-semibold tabular-nums tracking-tight${t.alert ? " cr-alert-text" : ""}`} style={t.alert ? undefined : heading}>
                      {t.value}
                    </dd>
                  </div>
                </Card>
              ))}
            </dl>

            {data.attention.length > 0 && (
              <section aria-labelledby="needs-me" className="cr-attention mt-6">
                <h2 id="needs-me" className="font-mono text-xs uppercase tracking-[0.14em]" style={heading}>
                  Needs me
                </h2>
                <ul className="mt-2 flex flex-col gap-1">
                  {data.attention.map((a) => (
                    <li key={a.href + a.text} className="flex flex-wrap items-baseline gap-x-3 text-sm leading-6">
                      <span style={heading}>{a.text}</span>
                      <a href={a.href} className="font-mono text-xs underline underline-offset-4" style={link}>
                        {a.action} →
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section aria-labelledby="board" className="mt-12">
              <h2 id="board" className="mb-4 text-2xl font-semibold tracking-tight" style={heading}>
                Stages
              </h2>
              {data.cards.length === 0 && (
                <p className="mb-4 text-sm lg:hidden" style={muted}>
                  Nothing in the pipeline right now.
                </p>
              )}
              <ol className="cr-board">
                {STAGES.map((s) => {
                  const here = data.cards.filter((c) => c.stage === s.id);
                  const style = { "--kind": s.kind ? `var(--color-kind-${s.kind})` : "var(--color-border)" } as CSSProperties;
                  return (
                    <li key={s.id} className={here.length ? "cr-stage" : "cr-stage cr-stage-empty"} style={style}>
                      <h3 className="flex items-baseline justify-between font-mono text-xs uppercase tracking-[0.1em]" style={heading}>
                        {s.name}
                        <span style={muted}>{here.length}</span>
                      </h3>
                      {here.length ? (
                        <ul className="mt-3 flex flex-col gap-2">
                          {here.map((c) => (
                            <StageCard key={c.label} c={c} />
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-3 font-mono text-xs" style={{ color: "var(--color-text-dim)" }}>
                          empty
                        </p>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>

            <div className="mt-12 grid gap-10 lg:grid-cols-[3fr_2fr]">
              <section aria-labelledby="workflows">
                <h2 id="workflows" className="mb-4 text-2xl font-semibold tracking-tight" style={heading}>
                  Workflows
                </h2>
                <Card>
                  <ul className="divide-y" style={{ borderColor: "var(--color-border)" }}>
                    {data.workflows.map((w) => {
                      const last = w.runs.at(-1);
                      return (
                        <li key={w.name} className="cr-workflow" style={{ "--kind": `var(--color-kind-${w.kind})` } as CSSProperties}>
                          <span className="flex items-center gap-2 text-sm font-medium" style={heading}>
                            <span className="cr-kind" aria-hidden="true" />
                            {w.name}
                          </span>
                          <span className="cr-dots" title={`${w.passed} of ${w.finished} recent runs passed`}>
                            {w.runs.map((r, i) => (
                              <span key={i} className={`cr-dot cr-${r.outcome}`} title={r.title} aria-hidden="true" />
                            ))}
                          </span>
                          <span className="font-mono text-xs" style={muted}>
                            {last ? (
                              <a href={last.href} className="underline underline-offset-4" style={link}>
                                {WORD[last.outcome]} <Ago iso={last.at} />
                              </a>
                            ) : (
                              "no recent runs"
                            )}
                            <span className="sr-only">
                              , {w.passed} of {w.finished} recent runs passed
                            </span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </Card>
              </section>

              <section aria-labelledby="activity">
                <h2 id="activity" className="mb-4 text-2xl font-semibold tracking-tight" style={heading}>
                  Activity
                </h2>
                <ol className="flex flex-col gap-3">
                  {data.feed.map((f) => (
                    <li key={f.href + f.at + f.text} className="flex gap-3 text-sm leading-5">
                      <span className="mt-1.5">
                        <Dot s={f.outcome} />
                      </span>
                      <span className="min-w-0">
                        <a href={f.href} className="underline-offset-4 hover:underline" style={heading}>
                          {f.text}
                        </a>
                        <span className="mt-0.5 block font-mono text-xs" style={muted}>
                          <Ago iso={f.at} />
                        </span>
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
