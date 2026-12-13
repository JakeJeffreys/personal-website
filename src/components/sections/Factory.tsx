import Link from "next/link";
import type { CSSProperties } from "react";
import { Label, SectionHeading } from "@/components/ui";
import { getFactoryState, type Car, type FloorId } from "@/lib/factory";
import "./factory.css";

type Floor = { id: FloorId; level: number; tag: string; name: string; does: string; exposed: string };

// Top to bottom, as drawn. Facts come from .github/workflows/*, merge-policy.yml and CLAUDE.md.
const FLOORS: Floor[] = [
  { id: "prod", level: 7, tag: "Roof", name: "Production check", does: "Smoke tests run against the live site, then the issue closes with links.", exposed: "fails → needs-jake + rollback PR" },
  { id: "deploy", level: 6, tag: "L6", name: "Deploy", does: "Vercel ships main to production.", exposed: "preview per PR · instant rollback" },
  { id: "gate", level: 5, tag: "L5", name: "Merge gate", does: "merge-policy.yml, read from main, decides. Lab PRs merge themselves; the rest wait for me.", exposed: "zones · line budgets · Lighthouse tolerance" },
  { id: "review", level: 4, tag: "L4", name: "Review agent", does: "A different model checks the PR against the issue and the screenshots.", exposed: "claude-opus-5-5 · no edit tools · max 3 rounds" },
  { id: "inspect", level: 3, tag: "L3", name: "Inspection", does: "Lint, types, build, smoke tests at 390 and 1280px, Lighthouse, links, and holdout tests the builder never saw.", exposed: "perf 80+ · a11y 95+ · SEO 95+" },
  { id: "build", level: 2, tag: "L2", name: "Build agent", does: "Writes the change on its own branch and opens a PR.", exposed: "claude-sonnet-5-5 · 75 turns · one exact git push" },
  { id: "intake", level: 1, tag: "L1", name: "Intake", does: "I file an idea from my phone. The spec agent turns it into checkable criteria.", exposed: "claude-opus-5-5 · read-only · owner-only" },
  { id: "plant", level: 0, tag: "B1", name: "Plant room", does: "Every Monday the retro agent reads the week's PRs and proposes rules for repeated misses.", exposed: "CLAUDE.md + merge-policy.yml: the building code" },
];

// Risers, left to right. `taps` are the levels where a pipe connects to a floor.
const PIPES = [
  { id: "lessons", name: "lessons", note: "back into the rules", from: 0, to: 7, taps: [0, 2, 7] },
  { id: "spec", name: "specs", note: "issues and criteria", from: 1, to: 4, taps: [1, 2, 3, 4] },
  { id: "code", name: "code", note: "branches and commits", from: 2, to: 6, taps: [2, 3, 4, 5, 6] },
  { id: "signal", name: "signals", note: "checks and verdicts", from: 3, to: 7, taps: [3, 4, 5, 7] },
] as const;

const date = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const time = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" });

function Risers({ level }: { level: number }) {
  return (
    <div className="factory-risers" aria-hidden="true">
      {PIPES.map((p, i) => {
        if (level < p.from || level > p.to) return null;
        const style = { "--i": i } as CSSProperties;
        return (
          <span key={p.id} className={`factory-pipe factory-pipe-${p.id}`} style={style}>
            {level < p.to && <span className="factory-run factory-run-up" />}
            {level > p.from && <span className="factory-run factory-run-down" />}
            {(p.taps as readonly number[]).includes(level) && <span className="factory-tap" />}
          </span>
        );
      })}
    </div>
  );
}

function Shaft({ floor, cars, parked }: { floor: Floor; cars: Car[]; parked: string | null }) {
  if (floor.id === "plant") return <div className="factory-shaft-end" aria-hidden="true" />;
  const label = cars[0]?.label ?? parked;
  return (
    <div className="factory-shaft" aria-hidden="true">
      {label && (
        <span className={cars.length ? "factory-cab" : "factory-cab factory-cab-parked"}>
          {label}
          {cars.length > 1 && <span className="factory-cab-more">+{cars.length - 1}</span>}
        </span>
      )}
    </div>
  );
}

export default async function Factory() {
  const state = await getFactoryState();
  const cars = state?.cars ?? [];
  const last = state?.lastDelivery ?? null;

  return (
    <section id="factory" className="px-6 py-16">
      <div className="mx-auto max-w-5xl">
        <SectionHeading title="The factory, walls off" eyebrow="how this site gets built" />

        <div className="grid gap-10 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
          <div className="flex flex-col gap-6">
            <p className="text-base leading-7" style={{ color: "var(--color-text-muted)" }}>
              Most changes here start as an issue I file from my phone and are built by AI agents in a pipeline I
              designed. Like a building that wears its ducts on the outside, this is that pipeline with the walls off:
              each floor is a stage, the pipes carry what flows between them, and the glass lift shows what&apos;s in
              the building right now.
            </p>

            <ul className="flex flex-col gap-2" aria-label="Legend">
              {PIPES.map((p) => (
                <li key={p.id} className="flex items-center gap-3">
                  <span className={`factory-swatch factory-pipe-${p.id}`} aria-hidden="true" />
                  <Label>
                    <span style={{ color: "var(--color-text)" }}>{p.name}</span> · {p.note}
                  </Label>
                </li>
              ))}
              <li className="flex items-center gap-3">
                <span className="factory-swatch factory-swatch-lift" aria-hidden="true" />
                <Label>
                  <span style={{ color: "var(--color-text)" }}>lift</span> · live work, from GitHub
                </Label>
              </li>
            </ul>

            <div aria-live="polite">
              <Label tone="accent" className="mb-2 block uppercase tracking-[0.14em]">
                in the building
              </Label>
              {!state ? (
                <p className="text-sm leading-6" style={{ color: "var(--color-text-muted)" }}>
                  Live status is unavailable right now. The building is still standing.
                </p>
              ) : cars.length ? (
                <ul className="flex flex-col gap-2 text-sm leading-6">
                  {cars.map((c) => (
                    <li key={c.label}>
                      <a href={c.href} className="factory-link font-mono">
                        {c.label}
                      </a>{" "}
                      <span style={{ color: "var(--color-text)" }}>{c.title}</span>
                      <span style={{ color: "var(--color-text-muted)" }}>
                        {" "}
                        · {c.status}, {FLOORS.find((f) => f.id === c.floor)?.name}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm leading-6" style={{ color: "var(--color-text-muted)" }}>
                  Quiet right now.
                  {last && (
                    <>
                      {" "}
                      Last delivery:{" "}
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

          <ol className="factory-building" aria-label="The pipeline, drawn as a building, roof first">
            {FLOORS.map((f) => {
              const here = cars.filter((c) => c.floor === f.id);
              const parked = !cars.length && f.id === "prod" && last ? last.label : null;
              return (
                <li key={f.id} className={`factory-floor factory-floor-${f.id}`}>
                  <Risers level={f.level} />
                  <div className="factory-room">
                    <p className="font-mono text-xs" style={{ color: "var(--color-text-dim)" }}>
                      {f.tag}
                      {here.length > 0 && (
                        <span className="factory-here">
                          {" "}
                          · {here.map((c) => `${c.label} ${c.status}`).join(", ")}
                        </span>
                      )}
                    </p>
                    <h3 className="mt-1 text-base font-semibold tracking-tight" style={{ color: "var(--color-text)" }}>
                      {f.name}
                    </h3>
                    <p className="mt-1 text-sm leading-6" style={{ color: "var(--color-text-muted)" }}>
                      {f.does}
                    </p>
                    <p className="mt-2 font-mono text-xs leading-5" style={{ color: "var(--color-text-dim)" }}>
                      {f.exposed}
                    </p>
                  </div>
                  <Shaft floor={f} cars={here} parked={parked} />
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
