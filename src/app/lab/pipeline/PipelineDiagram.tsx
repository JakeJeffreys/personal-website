"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { example, loops, stages } from "./stages";
import "./lanes.css";

const ROW = 88;
const TOP = 14;
const NH = 60;
const GUTTER = 100;
const HEIGHT = stages.length * ROW;

const LANES = ["Me", "Agents", "GitHub Actions", "Vercel"];
const STAGE_LANE: Record<string, number> = {
  issue: 0, spec: 1, label: 2, build: 1, pr: 1, ci: 2, review: 1, gate: 2, deploy: 3, prod: 2, closed: 2,
};
// Which real-run step (example[]) each stage belongs to in the dice roller replay.
const STAGE_EXAMPLE: Record<string, number> = {
  issue: 0, spec: 0, label: 0, build: 1, pr: 1, ci: 1, review: 1, gate: 1, deploy: 2, prod: 2, closed: 2,
};
// Each loop returns to the build agent. x is its track in the gutter.
const LOOP_GEOM: Record<string, { from: string; x: number }> = {
  revise: { from: "pr", x: 14 },
  "ci-loop": { from: "ci", x: 42 },
  "review-loop": { from: "review", x: 70 },
};

// Keyframes that follow the connector: down, across the lanes, down.
function markerPath(from: number, to: number, wide: boolean) {
  const x = (i: number) => (wide ? `${STAGE_LANE[stages[i].id] * 100}%` : "0%");
  const y = (i: number) => i * ROW + TOP;
  const my = (y(from) + y(to)) / 2;
  return { x: [x(from), x(from), x(to), x(to)], y: [y(from), my, my, y(to)] };
}

const R = 12; // loop corner radius
const idx = (id: string) => stages.findIndex((s) => s.id === id);
const cy = (i: number) => i * ROW + TOP + NH / 2;
const laneMid = (l: number) => `${l * 25 + 12.5}%`;
const laneEnd = (l: number) => `${(l + 1) * 25}%`;
const BUILD = idx("build");
const GATE = idx("gate");

type Sel = { kind: "stage" | "loop"; id: string };

export default function PipelineDiagram() {
  const [sel, setSel] = useState<Sel>({ kind: "stage", id: "build" });
  const [step, setStep] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const reduce = useReducedMotion();
  const panel = useRef<HTMLElement>(null);
  const prev = useRef(0);
  const [wide, setWide] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  useEffect(() => {
    if (step !== null) prev.current = step;
  }, [step]);

  useEffect(() => {
    if (!playing || step === null) return;
    const t = setTimeout(() => {
      if (step < stages.length - 1) setStep(step + 1);
      else setPlaying(false);
    }, 1400);
    return () => clearTimeout(t);
  }, [playing, step]);

  const pick = (s: Sel) => {
    setPlaying(false);
    setStep(null);
    setSel(s);
    // On mobile the panel sits below the diagram, so bring it into view.
    if (!wide) panel.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };
  const toggleReplay = () => {
    if (playing) return setPlaying(false);
    setStep(0);
    setPlaying(true);
  };

  const shown: Sel = step !== null ? { kind: "stage", id: stages[step].id } : sel;
  const stage = shown.kind === "stage" ? stages.find((s) => s.id === shown.id) : undefined;
  const loop = shown.kind === "loop" ? loops.find((l) => l.id === shown.id) : undefined;
  const ex = step !== null ? example[STAGE_EXAMPLE[stages[step].id]] : null;
  const ink = { color: "var(--color-accent-ink)" };
  const muted = { color: "var(--color-text-muted)" };

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
      <p className="sr-only">
        The pipeline has {stages.length} stages in order: {stages.map((s) => s.title).join(", then ")}. Each stage is a
        button that shows its trigger, what runs it, and its guardrails. Three loops return to the build agent: /revise
        from the pull request when I comment, review rounds (max 3), and CI fix-up (max 2). The merge gate can branch
        off to needs-jake.
      </p>

      <div>
        <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <button
            type="button"
            onClick={toggleReplay}
            className="rounded-[var(--radius-card)] px-3 py-1.5 font-mono text-xs uppercase tracking-[0.14em]"
            style={{ border: "1px solid var(--color-border)", backgroundColor: "var(--color-surface)", color: "var(--color-text)" }}
          >
            {playing ? "■ Stop replay" : "▶ Replay a real run"}
          </button>
          <p aria-live="polite" className="font-mono text-xs" style={muted}>
            {ex ? (
              <>
                <span style={ink}>{ex.label}</span> · {ex.text}{" "}
                {"href" in ex && ex.href && (
                  <Link href={ex.href} className="underline underline-offset-4" style={ink}>
                    Open it
                  </Link>
                )}
              </>
            ) : (
              "Dice roller: issue #9 → PR #13 → /lab/dice"
            )}
          </p>
        </div>

        <div className="hidden lg:grid lg:grid-cols-4" style={{ paddingRight: GUTTER }} aria-hidden="true">
          {LANES.map((l, i) => (
            <div key={l} className="pb-2 text-center font-mono text-xs uppercase tracking-[0.14em]" style={{ color: "var(--color-text-dim)" }}>
              <span className="mr-2 inline-block size-2 rounded-full align-middle" style={{ backgroundColor: `var(--pl-${i})` }} />
              {l}
            </div>
          ))}
        </div>

        <div className="relative" style={{ height: HEIGHT }}>
          <div className="absolute inset-y-0 left-0 hidden lg:grid lg:grid-cols-4" style={{ right: GUTTER }} aria-hidden="true">
            {LANES.map((l, i) => (
              <div
                key={l}
                style={{
                  backgroundColor: `color-mix(in srgb, var(--pl-${i}) 9%, transparent)`,
                  borderLeft: i === 0 ? "1px solid var(--color-border)" : undefined,
                  borderRight: "1px solid var(--color-border)",
                }}
              />
            ))}
          </div>

          <div className="absolute inset-y-0 left-0" style={{ right: GUTTER }}>
            <Connectors />
            <ol>
              {stages.map((s, i) => {
                const on = shown.kind === "stage" && shown.id === s.id;
                return (
                  <li key={s.id} className={slot} style={{ top: i * ROW + TOP, height: NH, ["--lane" as string]: STAGE_LANE[s.id] }}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => pick({ kind: "stage", id: s.id })}
                      className="flex h-full w-full flex-col justify-center rounded-[var(--radius-card)] px-3 text-left"
                      style={{
                        backgroundColor: "var(--color-background)",
                        border: `1px solid ${on ? "var(--color-accent-ink)" : "var(--color-border)"}`,
                        borderLeft: `4px solid var(--pl-${STAGE_LANE[s.id]})`,
                        outline: on ? "1px solid var(--color-accent-ink)" : undefined,
                      }}
                    >
                      <span className="text-sm font-semibold leading-5 tracking-tight" style={{ color: "var(--color-text)" }}>
                        <span className="mr-2 font-mono text-xs font-normal" style={ink}>
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        {s.title}
                      </span>
                      <span className="font-mono text-xs lg:hidden" style={{ color: "var(--color-text-dim)" }}>
                        {LANES[STAGE_LANE[s.id]]}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
            {step !== null && (
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute left-0 right-0 top-0 lg:right-auto lg:w-1/4 lg:px-2"
                style={{ height: NH }}
                initial={false}
                animate={markerPath(prev.current, step, wide)}
                transition={{ duration: reduce ? 0 : 0.7, ease: "easeInOut", times: [0, 0.3, 0.7, 1] }}
              >
                <div
                  className="h-full w-full rounded-[var(--radius-card)]"
                  style={{ border: "2px dashed var(--color-text)", margin: -4, padding: 4, boxSizing: "content-box" }}
                />
              </motion.div>
            )}
          </div>

          <svg className="absolute right-0 top-0" width={GUTTER} height={HEIGHT} fill="none" aria-hidden="true">
            <GutterLoops />
          </svg>
          <div className="absolute right-0 top-0" style={{ width: GUTTER }}>
            {loops.map((l) => {
              const g = LOOP_GEOM[l.id];
              const a = cy(idx(g.from));
              const mid = (a + cy(BUILD)) / 2;
              const on = shown.kind === "loop" && shown.id === l.id;
              return (
                <button
                  key={l.id}
                  type="button"
                  aria-pressed={on}
                  aria-label={`Loop: ${l.title}, ${l.tag}`}
                  onClick={() => pick({ kind: "loop", id: l.id })}
                  className="absolute rounded-sm"
                  style={{ left: g.x - 9, top: mid - 70, width: 24, height: 140 }}
                />
              );
            })}
          </div>
        </div>
      </div>

      <section ref={panel} aria-label="Stage details" className="scroll-mt-4 self-start lg:sticky lg:top-6" style={{ border: "1px solid var(--color-border)", borderRadius: "var(--radius-card)", backgroundColor: "var(--color-surface)" }}>
        <div className="space-y-3 p-4 text-sm leading-6">
          {stage && (
            <>
              <h2 className="text-lg font-semibold tracking-tight" style={{ color: "var(--color-text)" }}>
                {stage.title}
              </h2>
              <p style={muted}>{stage.short}</p>
              <Row term="Triggered by" body={stage.trigger} />
              <Row term="Run by" body={stage.runner} />
              <List term="Guardrails" items={stage.guardrails} />
              {stage.extra && <List term={stage.extra.heading} items={stage.extra.items} />}
            </>
          )}
          {loop && (
            <>
              <h2 className="text-lg font-semibold tracking-tight" style={{ color: "var(--color-text)" }}>
                Loop: {loop.title}
              </h2>
              <p className="font-mono text-xs" style={ink}>↻ {loop.path}</p>
              <Row term="Limit" body={loop.limit} />
              <p style={muted}>{loop.end}</p>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

const slot = "absolute left-0 right-0 lg:left-[calc(var(--lane)*25%)] lg:right-auto lg:w-1/4 lg:px-2";

function Head({ id, color }: { id: string; color: string }) {
  return (
    <marker id={id} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M1 1L7 4L1 7" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </marker>
  );
}

// Main path (desktop elbows between lanes, mobile straight down) plus the loop stubs across the lanes.
function Connectors() {
  const dim = "var(--color-text-dim)";
  const acc = "var(--color-accent-ink)";
  const links = stages.slice(0, -1).map((s, i) => {
    const y1 = i * ROW + TOP + NH;
    const y2 = (i + 1) * ROW + TOP;
    return { i, y1, y2, ym: (y1 + y2) / 2, a: STAGE_LANE[s.id], b: STAGE_LANE[stages[i + 1].id] };
  });
  return (
    <>
      <svg className="absolute inset-0 hidden h-full w-full lg:block" fill="none" aria-hidden="true">
        <defs>
          <Head id="pd-dim" color={dim} />
          <Head id="pd-acc" color={acc} />
        </defs>
        {links.map(({ i, y1, y2, ym, a, b }) =>
          a === b ? (
            <line key={i} x1={laneMid(a)} x2={laneMid(a)} y1={y1} y2={y2} stroke={dim} strokeWidth="1.5" markerEnd="url(#pd-dim)" />
          ) : (
            <g key={i} stroke={dim} strokeWidth="1.5">
              <line x1={laneMid(a)} x2={laneMid(a)} y1={y1} y2={ym} />
              <line x1={laneMid(a)} x2={laneMid(b)} y1={ym} y2={ym} />
              <line x1={laneMid(b)} x2={laneMid(b)} y1={ym} y2={y2} markerEnd="url(#pd-dim)" />
            </g>
          )
        )}
        {loops.map((l) => (
          <line key={l.id} x1="100%" x2={laneEnd(STAGE_LANE[LOOP_GEOM[l.id].from])} y1={cy(idx(LOOP_GEOM[l.id].from))} y2={cy(idx(LOOP_GEOM[l.id].from))} stroke={acc} strokeWidth="1.5" />
        ))}
        <line x1="100%" x2={laneEnd(STAGE_LANE.build)} y1={cy(BUILD)} y2={cy(BUILD)} stroke={acc} strokeWidth="1.5" markerEnd="url(#pd-acc)" />
        <line x1="100%" x2={laneEnd(STAGE_LANE.gate)} y1={cy(GATE)} y2={cy(GATE)} stroke={dim} strokeWidth="1.5" strokeDasharray="4 3" />
      </svg>
      <svg className="absolute inset-0 h-full w-full lg:hidden" fill="none" aria-hidden="true">
        <defs>
          <Head id="pm-dim" color={dim} />
        </defs>
        {links.map(({ i, y1, y2 }) => (
          <line key={i} x1="50%" x2="50%" y1={y1} y2={y2} stroke={dim} strokeWidth="1.5" markerEnd="url(#pm-dim)" />
        ))}
      </svg>
    </>
  );
}

// Return arrows for the three loops and the needs-jake branch, drawn in the right-hand gutter.
function GutterLoops() {
  const acc = "var(--color-accent-ink)";
  const by = cy(BUILD);
  const gy = cy(GATE);
  return (
    <>
      <defs>
        <Head id="pg-acc" color={acc} />
        <Head id="pg-dim" color="var(--color-text-dim)" />
      </defs>
      <line x1="70" x2="0" y1={by} y2={by} stroke={acc} strokeWidth="1.5" />
      <line x1="8" x2="0" y1={by} y2={by} stroke={acc} strokeWidth="1.5" markerEnd="url(#pg-acc)" className="lg:hidden" />
      {loops.map((l) => {
        const { from, x } = LOOP_GEOM[l.id];
        const a = cy(idx(from));
        const mid = (a + by) / 2;
        return (
          <g key={l.id} stroke={acc} strokeWidth="1.5" strokeLinecap="round">
            <path d={`M0 ${a}H${x - R}Q${x} ${a} ${x} ${a - R}V${by + R}Q${x} ${by} ${x - R} ${by}`} />
            <text
              x={x + 11}
              y={mid}
              transform={`rotate(-90 ${x + 11} ${mid})`}
              textAnchor="middle"
              stroke="none"
              fill={acc}
              className="font-mono"
              fontSize="10"
            >
              ↻ {l.title} · {l.tag}
            </text>
          </g>
        );
      })}
      <line x1="0" x2="12" y1={gy} y2={gy} stroke="var(--color-text-dim)" strokeWidth="1.5" strokeDasharray="4 3" markerEnd="url(#pg-dim)" />
      <rect x="14" y={gy - 12} width="84" height="24" rx="12" fill="var(--color-background)" stroke="var(--color-text-dim)" strokeWidth="1.5" />
      <text x="56" y={gy + 3.5} textAnchor="middle" fill="var(--color-text)" className="font-mono" fontSize="10">
        needs-jake
      </text>
    </>
  );
}

function Row({ term, body }: { term: string; body: string }) {
  return (
    <div>
      <h3 className="font-mono text-xs uppercase tracking-[0.14em]" style={{ color: "var(--color-accent-ink)" }}>
        {term}
      </h3>
      <p style={{ color: "var(--color-text-muted)" }}>{body}</p>
    </div>
  );
}

function List({ term, items }: { term: string; items: string[] }) {
  return (
    <div>
      <h3 className="font-mono text-xs uppercase tracking-[0.14em]" style={{ color: "var(--color-accent-ink)" }}>
        {term}
      </h3>
      <ul className="mt-1 list-disc space-y-1 pl-5" style={{ color: "var(--color-text-muted)" }}>
        {items.map((g) => (
          <li key={g}>{g}</li>
        ))}
      </ul>
    </div>
  );
}
