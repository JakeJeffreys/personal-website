import type { Metadata } from "next";
import Link from "next/link";
import { Card, Label, SectionHeading } from "@/components/ui";
import { AutonomyChart, OutcomesChart, TimeToProdChart } from "./Charts";
import { formatMinutes, getPipelineStats, pct } from "./stats";

export const metadata: Metadata = {
  title: "Pipeline stats — Lab — Jake Jeffreys",
  description: "The scoreboard for the agent pipeline, computed live from this repo's GitHub history.",
};

export const revalidate = 3600;

const muted = { color: "var(--color-text-muted)" };
const heading = { color: "var(--color-text)" };
const link = { color: "var(--color-accent-ink)" };

export default async function PipelineStatsPage() {
  const stats = await getPipelineStats();

  const tiles = stats && [
    { label: "agent PRs opened", value: String(stats.opened) },
    { label: "merged", value: String(stats.merged) },
    { label: "approved, no auto-revision", value: pct(stats.cleanShare) },
    { label: "auto-revisions per PR", value: stats.avgRevisions === null ? "—" : stats.avgRevisions.toFixed(2) },
    { label: "hit needs-jake", value: pct(stats.needsJakeShare) },
    { label: "/revise comments", value: String(stats.reviseTotal) },
    { label: "median build label → PR", value: formatMinutes(stats.medianBuildToPrMin) },
    { label: "median PR → live", value: formatMinutes(stats.medianToProdMin) },
  ];

  return (
    <main className="min-h-screen px-6 py-24">
      <div className="mx-auto max-w-3xl">
        <Link
          href="/lab"
          className="mb-10 inline-block font-mono text-xs uppercase tracking-[0.14em] underline-offset-4 hover:underline"
          style={link}
        >
          ← the lab
        </Link>
        <SectionHeading title="Pipeline stats" eyebrow="experiment" as="h1" />

        <p className="mb-12 text-base leading-7" style={muted}>
          <Link href="/lab/pipeline" className="underline underline-offset-4" style={link}>
            The pipeline page
          </Link>{" "}
          is the design. This is the scoreboard: every number is computed from this repo&apos;s pull requests, label events
          and bot comments, refreshed hourly.
        </p>

        {!stats || !tiles ? (
          <Card>
            <div className="p-5" role="status">
              <h2 className="text-lg font-semibold tracking-tight" style={heading}>
                Couldn&apos;t load stats
              </h2>
              <p className="mt-1 text-sm leading-6" style={muted}>
                GitHub didn&apos;t answer, probably a rate limit. Try again in a bit.
              </p>
            </div>
          </Card>
        ) : (
          <>
            <section aria-labelledby="headline">
              <h2 id="headline" className="mb-4 text-2xl font-semibold tracking-tight" style={heading}>
                Headline numbers
              </h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {tiles.map((t) => (
                  <Card key={t.label}>
                    <dl className="flex h-full flex-col-reverse justify-end gap-1 p-4">
                      <dt className="font-mono text-xs leading-4" style={muted}>
                        {t.label}
                      </dt>
                      <dd className="font-mono text-2xl font-semibold tabular-nums" style={heading}>
                        {t.value}
                      </dd>
                    </dl>
                  </Card>
                ))}
              </div>
              <p className="mt-3 text-xs leading-5" style={{ color: "var(--color-text-dim)" }}>
                Approved share is of merged PRs. Other shares and the average are of all agent PRs. Auto-revisions are
                &ldquo;🔨 Revising&rdquo; bot comments; /revise counts my own comments.
              </p>
            </section>

            <section aria-labelledby="charts" className="mt-16">
              <h2 id="charts" className="mb-4 text-2xl font-semibold tracking-tight" style={heading}>
                Charts
              </h2>
              <div className="grid gap-6">
                <Card>
                  <figure className="p-5">
                    <figcaption className="mb-3 font-mono text-xs uppercase tracking-[0.14em]" style={link}>
                      Who merged it
                    </figcaption>
                    <AutonomyChart rows={stats.rows} />
                    <p className="mt-2 text-xs" style={muted}>
                      Lab-only PRs that pass every rule merge themselves. Everything else waits for me.
                    </p>
                  </figure>
                </Card>
                <Card>
                  <figure className="p-5">
                    <figcaption className="mb-3 font-mono text-xs uppercase tracking-[0.14em]" style={link}>
                      PR opened → live, per PR
                    </figcaption>
                    <TimeToProdChart rows={stats.rows} />
                    <p className="mt-2 text-xs" style={muted}>Last 20 PRs that reached production. Values are in the timeline below.</p>
                  </figure>
                </Card>
                <Card>
                  <figure className="p-5">
                    <figcaption className="mb-3 font-mono text-xs uppercase tracking-[0.14em]" style={link}>
                      Outcomes by week opened
                    </figcaption>
                    <OutcomesChart rows={stats.rows} />
                  </figure>
                </Card>
              </div>
            </section>

            <section aria-labelledby="timeline" className="mt-16">
              <h2 id="timeline" className="mb-4 text-2xl font-semibold tracking-tight" style={heading}>
                Recent agent PRs
              </h2>
              <ol className="grid gap-3">
                {stats.rows.slice(0, 30).map((r) => (
                  <li key={r.pr}>
                    <Card>
                      <div className="p-4">
                        <p className="text-sm font-medium leading-6" style={heading}>
                          {r.title}
                        </p>
                        <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs">
                          {r.issueUrl && (
                            <a href={r.issueUrl} className="underline underline-offset-4" style={link}>
                              issue #{r.issue}
                            </a>
                          )}
                          <a href={r.prUrl} className="underline underline-offset-4" style={link}>
                            PR #{r.pr}
                          </a>
                        </p>
                        <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 font-mono text-xs" style={muted}>
                          {[
                            ["outcome", r.needsJake ? `${r.outcome}, needs-jake` : r.outcome],
                            ["auto-revisions", String(r.autoRevisions)],
                            ["/revise", String(r.reviseComments)],
                            ["to production", formatMinutes(r.toProdMin)],
                          ].map(([k, v]) => (
                            <div key={k} className="flex gap-1.5">
                              <dt>{k}</dt>
                              <dd style={heading}>{v}</dd>
                            </div>
                          ))}
                        </dl>
                      </div>
                    </Card>
                  </li>
                ))}
              </ol>
              <p className="mt-4">
                <Label tone="dim">
                  as of <time dateTime={stats.fetchedAt}>{stats.fetchedAt.slice(0, 16).replace("T", " ")} UTC</time>
                </Label>
              </p>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
