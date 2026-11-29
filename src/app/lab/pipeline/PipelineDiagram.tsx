"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { loops, run, stages, type RunNote } from "./stages";
import "./lanes.css";

const ROW = 88;
const TOP = 14;
const NH = 60;
const HEIGHT = stages.length * ROW;
const STEP_MS = 6500; // Play keeps each step at least 6 s
const LAST = stages.length - 1;

const LANES = ["Me · human", "Agents", "GitHub Actions", "Vercel"];
const STAGE_LANE: Record<string, number> = {
  issue: 0, spec: 1, label: 2, build: 1, pr: 1, ci: 2, review: 1, gate: 2, deploy: 3, prod: 2, closed: 2,
};
// Each loop returns to the build agent. x is its vertical track [mobile, desktop]; the label sits left of the track, above its line.
const LOOP_GEOM: Record<string, { from: string; x: [number, number]; short: string; long: string }> = {
  revise: { from: "pr", x: [64, 100], short: "/revise", long: "↻ /revise" },
  "ci-loop": { from: "ci", x: [98, 160], short: "CI ×2", long: "↻ CI fix-up · max 2" },
  "review-loop": { from: "review", x: [128, 220], short: "Review ×3", long: "↻ Review · max 3" },
};
const GUTTERS = [140, 250] as const;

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

const ink = { color: "var(--color-accent-ink)" };
const muted = { color: "var(--color-text-muted)" };
const ctl =
  "rounded-[var(--radius-card)] px-3 py-1.5 font-mono text-xs uppercase tracking-[0.14em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";
const ctlStyle = {
  border: "1px solid var(--color-border)",
  backgroundColor: "var(--color-surface)",
  color: "var(--color-text)",
  outlineColor: "var(--color-accent-ink)",
};

export default function PipelineDiagram() {
  const [sel, setSel] = useState<Sel>({ kind: "stage", id: "build" });
  const [step, setStep] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [hover, setHover] = useState(false);
  const [focusIn, setFocusIn] = useState(false);
  const [wide, setWide] = useState(false);
  const reduce = useReducedMotion();
  const prev = useRef(0);
  const startBtn = useRef<HTMLButtonElement>(null);
  const nextBtn = useRef<HTMLButtonElement>(null);
  const pendingFocus = useRef<"start" | "next" | null>(null);
  const walking = step !== null;
  const panelRef = useRef<HTMLDivElement>(null);
  const paused = hover || focusIn;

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

  // Keep keyboard focus on a live control when the walkthrough starts or exits.
  useEffect(() => {
    const t = pendingFocus.current;
    pendingFocus.current = null;
    if (t === "next") nextBtn.current?.focus();
    if (t === "start") startBtn.current?.focus();
  }, [walking]);

  // On mobile the panel is pinned to the bottom, so keep the current card in the visible part above it.
  // Reset panel scroll per step without remounting, so focus and the live region survive.
  useEffect(() => {
    if (panelRef.current) panelRef.current.scrollTop = 0;
  }, [step]);

  useEffect(() => {
    if (step === null || wide) return;
    document.getElementById(`pl-stage-${stages[step].id}`)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }, [step, wide, reduce]);

  // Play only: each step stays STEP_MS, and the clock waits while the pointer or focus is on the panel.
  useEffect(() => {
    if (!playing || step === null || paused) return;
    const t = setTimeout(() => {
      if (step < LAST) setStep(step + 1);
      else setPlaying(false);
    }, STEP_MS);
    return () => clearTimeout(t);
  }, [playing, step, paused]);

  const start = () => {
    pendingFocus.current = "next";
    setStep(0);
  };
  const exit = () => {
    pendingFocus.current = "start";
    setPlaying(false);
    setHover(false);
    setFocusIn(false);
    setStep(null);
  };
  const go = (to: number) => {
    if (to < 0 || to > LAST) return;
    setStep(to);
  };
  const pick = (s: Sel) => {
    if (s.kind === "stage" && walking) return go(idx(s.id));
    setPlaying(false);
    setStep(null);
    setSel(s);
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (step === null || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "ArrowRight") go(step + 1);
    else if (e.key === "ArrowLeft") go(step - 1);
    else if (e.key === "Escape") exit();
    else return;
    e.preventDefault();
  };

  const shown: Sel = step !== null ? { kind: "stage", id: stages[step].id } : sel;
  const stage = shown.kind === "stage" ? stages.find((s) => s.id === shown.id) : undefined;
  const loop = shown.kind === "loop" ? loops.find((l) => l.id === shown.id) : undefined;
  const note: RunNote | null = stage && walking ? run.notes[stage.id as keyof typeof run.notes] : null;
  const gutter = GUTTERS[wide ? 1 : 0];

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]" onKeyDown={onKeyDown}>
      <p className="sr-only">
        The pipeline has {stages.length} stages in order: {stages.map((s) => s.title).join(", then ")}. Each stage is a
        button that shows its trigger, what runs it, and its guardrails. Three loops return to the build agent: /revise
        from the pull request when I comment, review rounds (max 3), and CI fix-up (max 2). The merge gate can branch
        off to needs-jake. A walkthrough follows a real run, issue #60 to PR #62, one stage at a time with Back and Next
        buttons.
      </p>

      <div>
        <div className="mb-4 flex min-h-9 flex-wrap items-center gap-x-4 gap-y-2">
          {!walking && (
            <button ref={startBtn} type="button" onClick={start} className={ctl} style={ctlStyle}>
              Walk through a real run
            </button>
          )}
          <p className="font-mono text-xs" style={muted}>
            {walking ? (
              "Walking through issue #60 → PR #62. Use the arrow keys or the buttons."
            ) : (
              <>
                Real run: {run.links.map((l, i) => (
                  <span key={l.href}>
                    {i > 0 && " → "}
                    <a href={l.href} className="underline underline-offset-4" style={ink}>
                      {l.label}
                    </a>
                  </span>
                ))}
              </>
            )}
          </p>
        </div>

        <div className="hidden lg:grid lg:grid-cols-4" style={{ paddingRight: gutter }} aria-hidden="true">
          {LANES.map((l, i) => (
            <div key={l} className="border-b-2 pb-2 text-center font-mono text-xs uppercase tracking-[0.14em]" style={{ color: "var(--color-text-muted)", borderColor: `var(--pl-${i})` }}>
              {l}
            </div>
          ))}
        </div>

        <div className="relative" style={{ height: HEIGHT }}>
          <div className="absolute inset-y-0 left-0 hidden lg:grid lg:grid-cols-4" style={{ right: gutter }} aria-hidden="true">
            {LANES.map((l, i) => (
              <div
                key={l}
                style={{
                  backgroundColor: `color-mix(in srgb, var(--pl-${i}) 10%, transparent)`,
                  borderLeft: i === 0 ? "1px solid var(--color-border)" : undefined,
                  borderRight: "1px solid var(--color-border)",
                }}
              />
            ))}
          </div>

          <div className="absolute inset-y-0 left-0" style={{ right: gutter }}>
            <Connectors />
            <ol>
              {stages.map((s, i) => {
                const on = shown.kind === "stage" && shown.id === s.id;
                const lane = STAGE_LANE[s.id];
                return (
                  <li key={s.id} id={`pl-stage-${s.id}`} className={slot} style={{ top: i * ROW + TOP, height: NH, scrollMarginTop: 80, ["--lane" as string]: lane }}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => pick({ kind: "stage", id: s.id })}
                      className="flex h-full w-full flex-col justify-center rounded-[var(--radius-card)] px-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                      style={{
                        backgroundColor: "var(--color-background)",
                        border: `1px solid ${on ? `var(--pl-${lane})` : "var(--color-border)"}`,
                        borderLeft: `4px solid var(--pl-${lane})`,
                        outline: on ? `1px solid var(--pl-${lane})` : undefined,
                        outlineColor: "var(--color-accent-ink)",
                      }}
                    >
                      <span className="text-sm font-semibold leading-5 tracking-tight" style={{ color: "var(--color-text)" }}>
                        <span className="mr-2 font-mono text-xs font-normal" style={ink}>
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        {s.title}
                      </span>
                      <span className="font-mono text-xs lg:hidden" style={{ color: "var(--color-text-muted)" }}>
                        {LANES[lane]}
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

          <svg className="absolute right-0 top-0" width={gutter} height={HEIGHT} fill="none" aria-hidden="true">
            <GutterLoops wide={wide} />
          </svg>
          <div className="absolute right-0 top-0" style={{ width: gutter }}>
            {loops.map((l) => {
              const g = LOOP_GEOM[l.id];
              const x = g.x[wide ? 1 : 0];
              const a = cy(idx(g.from));
              const mid = (a + cy(BUILD)) / 2;
              const on = shown.kind === "loop" && shown.id === l.id;
              return (
                <div key={l.id}>
                  {/* Mouse and touch hit area over the loop's vertical line; the labelled button is the keyboard target. */}
                  <div aria-hidden="true" onClick={() => pick({ kind: "loop", id: l.id })} className="absolute cursor-pointer" style={{ left: x - 10, top: mid - 40, width: 20, height: 80 }} />
                  <button
                    type="button"
                    aria-pressed={on}
                    aria-label={`Loop: ${l.title}, ${l.tag}`}
                    onClick={() => pick({ kind: "loop", id: l.id })}
                    className="absolute whitespace-nowrap rounded-sm px-1 text-left font-mono text-xs leading-5 underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1"
                    style={{
                      left: 0,
                      top: a - 24,
                      height: 20,
                      maxWidth: x - 8,
                      color: "var(--color-accent-ink)",
                      textDecoration: on ? "underline" : undefined,
                      fontWeight: on ? 600 : undefined,
                      outlineColor: "var(--color-accent-ink)",
                    }}
                  >
                    {wide ? g.long : g.short}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <section
        aria-label={walking ? "Walkthrough" : "Stage details"}
        onPointerEnter={(e) => e.pointerType === "mouse" && setHover(true)}
        onPointerLeave={() => setHover(false)}
        onFocus={(e) => setFocusIn(!(e.target as HTMLElement).hasAttribute("data-play"))}
        onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setFocusIn(false)}
        className={`flex flex-col self-start overflow-hidden lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] ${
          walking ? "sticky bottom-0 z-20 max-h-[46svh]" : "max-h-none"
        }`}
        style={{ border: "1px solid var(--color-border)", borderRadius: "var(--radius-card)", backgroundColor: "var(--color-surface)" }}
      >
        <div
          ref={panelRef}
          tabIndex={walking ? 0 : undefined}
          aria-live={walking ? "polite" : undefined}
          className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 text-sm leading-6 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2"
          style={{ outlineColor: "var(--color-accent-ink)" }}
        >
          {walking && step !== null && (
            <p className="font-mono text-xs uppercase tracking-[0.14em]" style={ink}>
              Step {step + 1} of {stages.length}
            </p>
          )}
          {stage && (
            <>
              <h2 className="text-lg font-semibold tracking-tight" style={{ color: "var(--color-text)" }}>
                {stage.title}
              </h2>
              {note && (
                <div className="rounded-[var(--radius-card)] p-3" style={{ backgroundColor: "var(--color-background)", border: "1px solid var(--color-border)" }}>
                  <h3 className="font-mono text-xs uppercase tracking-[0.14em]" style={ink}>
                    In this run{note.time ? ` · ${note.time} UTC` : ""}
                  </h3>
                  <p style={{ color: "var(--color-text)" }}>{note.text}</p>
                  {note.links && (
                    <p className="mt-1 font-mono text-xs">
                      {note.links.map((l) => (
                        <a key={l.href} href={l.href} className="mr-3 underline underline-offset-4" style={ink}>
                          {l.label}
                        </a>
                      ))}
                    </p>
                  )}
                </div>
              )}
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
        {walking && step !== null && (
          <div className="shrink-0 space-y-2 p-3" style={{ borderTop: "1px solid var(--color-border)" }}>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" aria-disabled={step === 0} onClick={() => go(step - 1)} className={`${ctl} aria-disabled:opacity-50`} style={ctlStyle}>
                ← Back
              </button>
              <button ref={nextBtn} type="button" aria-disabled={step === LAST} onClick={() => go(step + 1)} className={`${ctl} aria-disabled:opacity-50`} style={ctlStyle}>
                Next →
              </button>
              <button type="button" data-play aria-pressed={playing} onClick={() => setPlaying(!playing)} className={ctl} style={ctlStyle}>
                {playing ? "Pause" : "Play"}
              </button>
              <button type="button" onClick={exit} className={`${ctl} ml-auto`} style={ctlStyle}>
                Exit
              </button>
            </div>
            {playing && (
              <p className="font-mono text-xs" style={muted}>
                {paused ? "Paused while the pointer or focus is on this panel." : "Playing: next step in a few seconds."}
              </p>
            )}
          </div>
        )}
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

// Return arrows for the three loops and the needs-jake branch, drawn in the right-hand gutter. Labels are HTML buttons above.
function GutterLoops({ wide }: { wide: boolean }) {
  const acc = "var(--color-accent-ink)";
  const by = cy(BUILD);
  const gy = cy(GATE);
  const outer = Math.max(...Object.values(LOOP_GEOM).map((g) => g.x[wide ? 1 : 0]));
  return (
    <>
      <defs>
        <Head id="pg-acc" color={acc} />
        <Head id="pg-dim" color="var(--color-text-dim)" />
      </defs>
      <line x1={outer} x2="0" y1={by} y2={by} stroke={acc} strokeWidth="1.5" />
      <line x1="8" x2="0" y1={by} y2={by} stroke={acc} strokeWidth="1.5" markerEnd="url(#pg-acc)" className="lg:hidden" />
      {loops.map((l) => {
        const { from } = LOOP_GEOM[l.id];
        const x = LOOP_GEOM[l.id].x[wide ? 1 : 0];
        const a = cy(idx(from));
        return (
          <g key={l.id} stroke={acc} strokeWidth="1.5" strokeLinecap="round">
            <path d={`M0 ${a}H${x - R}Q${x} ${a} ${x} ${a - R}V${by + R}Q${x} ${by} ${x - R} ${by}`} />
          </g>
        );
      })}
      <line x1="0" x2="12" y1={gy} y2={gy} stroke="var(--color-text-dim)" strokeWidth="1.5" strokeDasharray="4 3" markerEnd="url(#pg-dim)" />
      <rect x="14" y={gy - 12} width="92" height="24" rx="12" fill="var(--color-background)" stroke="var(--color-text-dim)" strokeWidth="1.5" />
      <text x="60" y={gy + 4} textAnchor="middle" fill="var(--color-text)" className="font-mono" fontSize="12">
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
