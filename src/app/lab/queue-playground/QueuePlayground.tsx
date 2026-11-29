"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { useReducedMotion } from "framer-motion";
import { Card, Label } from "@/components/ui";
import { cn } from "@/lib/utils";
import Chart from "./Chart";
import { SCENARIOS, type Scenario } from "./scenarios";
import {
  DT,
  FLY,
  MAX_CONSUMERS,
  PRODUCERS,
  Sim,
  type Backoff,
  type Mark,
  type Params,
  type Snapshot,
  type Waiting,
} from "./sim";
import "./queue.css";

const SPEEDS = [0.5, 1, 2, 4];
const STEP_TICKS = 10; // "step" advances one second of sim time
const MAX_TICKS_PER_FRAME = 40;

function Slider({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-2 font-mono text-xs text-[var(--color-text-muted)]">
        {label}
        <output className="text-[var(--color-text)]">
          {value}
          {unit}
        </output>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 h-6 w-full accent-[var(--color-accent)]"
      />
    </label>
  );
}

const btn =
  "rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 font-mono text-xs text-[var(--color-text)] transition-colors hover:border-[var(--color-accent-ink)] aria-pressed:border-[var(--color-accent-ink)] aria-pressed:bg-[var(--color-surface-2)]";

type Kind = "new" | "retry" | "poison";

// The sim only reveals a poison message once it has failed, so a first try always reads as new.
const kindOf = (receivesBefore: number, poison: boolean): Kind =>
  receivesBefore === 0 ? "new" : poison ? "poison" : "retry";

const FILL: Record<Kind, { bg: string; ink: string }> = {
  new: { bg: "var(--qp-new)", ink: "var(--qp-new-ink)" },
  retry: { bg: "var(--qp-retry)", ink: "var(--qp-retry-ink)" },
  poison: { bg: "var(--qp-poison)", ink: "var(--qp-poison-ink)" },
};

/** One message: square = new, circle = retry (number is the try it is on next), diamond = poison. */
function MarkTile({ mark, tone, leaving, animate }: { mark: Mark; tone?: Kind; leaving?: boolean; animate: boolean }) {
  const kind = tone ?? kindOf(mark.receives, mark.poison);
  const f = FILL[kind];
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn("h-6 w-6 shrink-0", animate && "qp-tile", leaving && "qp-leaving")}
      aria-hidden="true"
    >
      {kind === "new" && <rect x="1" y="1" width="22" height="22" rx="4" fill={f.bg} />}
      {kind === "retry" && <circle cx="12" cy="12" r="11" fill={f.bg} />}
      {kind === "poison" && <polygon points="12,0.5 23.5,12 12,23.5 0.5,12" fill={f.bg} />}
      {kind !== "new" && (
        <text x="12" y="16.5" textAnchor="middle" fontSize="13" fontWeight="700" fill={f.ink} className="font-mono">
          {kind === "poison" ? "!" : mark.receives + 1}
        </text>
      )}
    </svg>
  );
}

function WaitTile({ w }: { w: Waiting }) {
  return (
    <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-[4px] border border-dashed border-[var(--qp-wait)] px-1 font-mono text-xs text-[var(--qp-wait)]">
      {Math.ceil(w.left)}s
    </span>
  );
}

function LegendMark({ kind }: { kind: Kind | "wait" }) {
  if (kind === "wait")
    return <span className="inline-block h-4 w-4 rounded-[3px] border border-dashed border-[var(--qp-wait)]" />;
  const f = FILL[kind];
  return (
    <span
      className={cn(
        "inline-block h-4 w-4",
        kind === "new" && "rounded-[3px]",
        kind === "retry" && "rounded-full",
        kind === "poison" && "rotate-45 scale-75 rounded-[2px]"
      )}
      style={{ background: f.bg }}
    />
  );
}

function Stat({
  label,
  value,
  unit,
  data,
  color,
}: {
  label: string;
  value: string;
  unit: string;
  data: number[];
  color: string;
}) {
  return (
    <Card className="p-3">
      <div className="flex items-baseline justify-between gap-2">
        <Label>{label}</Label>
        <span className="font-mono text-sm text-[var(--color-text)]">
          {value}
          <span className="text-[var(--color-text-muted)]">{unit}</span>
        </span>
      </div>
      <div className="mt-2">
        <Chart data={data} color={color} />
      </div>
    </Card>
  );
}

// The delay is fixed at mount: changing animation-delay mid-flight makes the dot jump ahead.
function FlyDot({ age, speed, playing }: { age: number; speed: number; playing: boolean }) {
  const [delay] = useState(() => -age / speed);
  return (
    <span
      className="qp-fly"
      style={
        {
          "--dur": `${FLY / speed}s`,
          "--delay": `${delay}s`,
          animationPlayState: playing ? "running" : "paused",
        } as CSSProperties
      }
    />
  );
}

export default function QueuePlayground() {
  const reduced = !!useReducedMotion();
  const [params, setParams] = useState<Params>(SCENARIOS[0].params);
  const [scenario, setScenario] = useState<Scenario | null>(SCENARIOS[0]);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const sim = useRef<Sim | null>(null);
  if (!sim.current) sim.current = new Sim(SCENARIOS[0].params);
  const [snap, setSnap] = useState<Snapshot>(() => sim.current!.snapshot());
  const [summary, setSummary] = useState("");
  const snapRef = useRef(snap);

  const publish = useCallback(() => {
    const s = sim.current!.snapshot();
    snapRef.current = s;
    setSnap(s);
  }, []);

  // Params flow into the running sim without resetting it.
  useEffect(() => {
    if (sim.current) sim.current.p = params;
  }, [params]);

  // Fixed-timestep loop: real time * speed is banked and spent in DT ticks.
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    let bank = 0;
    const frame = (now: number) => {
      bank += ((now - last) / 1000) * speed;
      last = now;
      let n = 0;
      while (bank >= DT && n < MAX_TICKS_PER_FRAME) {
        sim.current!.step();
        bank -= DT;
        n++;
      }
      if (n === MAX_TICKS_PER_FRAME) bank = 0;
      if (n) publish();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, publish]);

  // Throttled screen-reader summary, every 5s.
  useEffect(() => {
    const write = () => {
      const s = snapRef.current;
      setSummary(
        `At ${Math.round(s.t)} seconds: ${s.queue} messages ready, ${s.delayed} waiting to retry, oldest ${s.age.toFixed(1)} seconds old, ` +
          `${s.slots.filter((x) => x.busy).length} of ${s.slots.length} consumers busy, ` +
          `${s.throughput.toFixed(1)} processed per second, ${s.failures.toFixed(1)} failures per second, ` +
          `${s.dlq} in the dead-letter queue.`
      );
    };
    write();
    const id = setInterval(write, 5000);
    return () => clearInterval(id);
  }, []);

  const loadScenario = (sc: Scenario) => {
    sim.current = new Sim(sc.params);
    setParams(sc.params);
    setScenario(sc);
    setPlaying(true);
    publish();
  };

  const reset = () => {
    sim.current = new Sim(params);
    publish();
  };

  const stepOnce = () => {
    setPlaying(false);
    for (let i = 0; i < STEP_TICKS; i++) sim.current!.step();
    publish();
  };

  const set = <K extends keyof Params>(k: K, v: Params[K]) => {
    setParams((p) => ({ ...p, [k]: v }));
    setScenario(null);
  };

  const s = snap;
  const busy = s.slots.filter((x) => x.busy).length;
  const waitingMore = s.delayed - s.waiting.length;
  const tileMore = s.queue - s.tiles.filter((t) => !t.leaving).length; // only shown once the tile cap is hit

  return (
    <div className="qp space-y-6">
      <p className="max-w-2xl text-sm leading-relaxed text-[var(--color-text-muted)]">
        Producers push messages onto a queue, consumers pull and process them. Pick a scenario, then
        turn the knobs and watch what happens.
      </p>

      {/* Scenarios */}
      <section aria-labelledby="qp-scn" className="space-y-3">
        <Label>
          <span id="qp-scn">Scenarios</span>
        </Label>
        <div className="flex flex-wrap gap-2">
          {SCENARIOS.map((sc) => (
            <button
              key={sc.id}
              type="button"
              aria-pressed={scenario?.id === sc.id}
              onClick={() => loadScenario(sc)}
              className={btn}
            >
              {sc.name}
            </button>
          ))}
        </div>
        <p className="min-h-10 text-sm text-[var(--color-text)]" aria-live="polite">
          {scenario ? scenario.takeaway : "Custom settings. Pick a scenario to reset to a known setup."}
        </p>
      </section>

      {/* Board */}
      <Card className="p-4">
        <div className="qp-board" aria-hidden="true">
          <div className="qp-box qp-producers">
            <Label>
              <span className="whitespace-nowrap">producers · {params.rate}/s</span>
            </Label>
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-2 md:flex-col">
              {Array.from({ length: PRODUCERS }, (_, i) => {
                const lit = s.emits.some((e) => e.producer === i && e.age < 0.25);
                return (
                  <li key={i} className="flex items-center gap-2 whitespace-nowrap font-mono text-xs text-[var(--color-text-muted)]">
                    <span
                      className={cn(
                        "h-4 w-4 shrink-0 rounded-full border border-[var(--color-border)]",
                        lit ? "bg-[var(--qp-new)]" : "bg-[var(--color-surface-2)]"
                      )}
                    />
                    <span>
                      P{i + 1} · <span className="text-[var(--color-text)]">{s.sent[i]}</span> sent
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="qp-a1 relative flex h-8 items-center justify-center md:h-auto">
            <div className="qp-ln qp-ln-v qp-head-d md:hidden" />
            <div className="qp-ln qp-ln-h qp-head-r hidden md:block" />
            {!reduced &&
              s.emits.map((e) => (
                <FlyDot key={e.id} age={e.age} speed={speed} playing={playing} />
              ))}
          </div>

          <div className="qp-box qp-queue min-w-0">
            <Label>
              queue · {s.queue} ready
            </Label>
            <div className="mt-2 flex min-h-[2rem] flex-wrap content-start gap-1">
              {s.tiles.map((m) => (
                <MarkTile key={m.id} mark={m} leaving={m.leaving} animate={!reduced} />
              ))}
              {s.tiles.length >= 48 && tileMore > 0 && (
                <span className="self-center font-mono text-xs text-[var(--color-text-muted)]">+{tileMore}</span>
              )}
              {s.tiles.length === 0 && (
                <span className="self-center font-mono text-xs text-[var(--color-text-muted)]">empty</span>
              )}
            </div>
          </div>

          <div className="qp-a2 flex h-8 items-center justify-center md:h-auto">
            <div className="qp-ln qp-ln-v qp-head-d md:hidden" />
            <div className="qp-ln qp-ln-h qp-head-r hidden md:block" />
          </div>

          <div className="qp-box qp-consumers min-w-0">
            <Label>
              consumers · {busy}/{s.slots.length} busy
            </Label>
            <div className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-1.5">
              {s.slots.map((c, i) => {
                const kind = kindOf(c.receives - 1, c.poison);
                const f = FILL[kind];
                return (
                  <div
                    key={i}
                    className="relative flex h-9 items-center gap-1.5 overflow-hidden rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface-2)] px-1.5 font-mono text-xs text-[var(--color-text-muted)]"
                    style={c.busy ? { background: f.bg, color: f.ink, borderColor: f.bg } : undefined}
                  >
                    {c.busy ? (
                      <>
                        <span
                          className={cn(
                            "inline-block h-3 w-3 shrink-0",
                            kind === "new" && "rounded-[2px]",
                            kind === "retry" && "rounded-full",
                            kind === "poison" && "rotate-45 scale-90 rounded-[1px]"
                          )}
                          style={{ background: f.ink }}
                        />
                        <span>try {c.receives}</span>
                        <span
                          className="absolute bottom-0 left-0 h-[3px]"
                          style={{ width: `${c.progress * 100}%`, background: f.ink }}
                        />
                      </>
                    ) : (
                      "idle"
                    )}
                  </div>
                );
              })}
            </div>
            <p className="mt-2 font-mono text-xs text-[var(--color-text-muted)]">
              max {MAX_CONSUMERS} with autoscaling
            </p>
          </div>

          {/* Phones: two separate failure branches out of the consumers, side by side. */}
          <div className="grid h-12 grid-cols-2 gap-2 md:hidden">
            <div className="flex items-center justify-center gap-2 font-mono text-xs text-[var(--qp-fail-line)]">
              <div className="qp-ln qp-ln-v qp-ln-fail qp-ln-dash qp-head-d h-full" />
              <span>fails</span>
            </div>
            <div className="flex items-center justify-center gap-2 font-mono text-xs text-[var(--qp-fail-line)]">
              <div className="qp-ln qp-ln-v qp-ln-fail qp-ln-dash qp-head-d h-full" />
              <span>max tries</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 md:contents">
          <div className="qp-waiting flex flex-col">
            <div className="hidden h-6 justify-center md:flex">
              <div className="qp-ln qp-ln-v qp-ln-dash qp-head-u" />
            </div>
            <div className="qp-box flex-1 border-dashed md:mb-6">
              <Label>waiting to retry · {s.delayed}</Label>
              <div className="mt-2 flex min-h-[2rem] flex-wrap content-start gap-1">
                {s.waiting.map((w) => (
                  <WaitTile key={w.id} w={w} />
                ))}
                {waitingMore > 0 && (
                  <span className="self-center font-mono text-xs text-[var(--color-text-muted)]">+{waitingMore}</span>
                )}
                {s.delayed === 0 && (
                  <span className="self-center font-mono text-xs text-[var(--color-text-muted)]">none</span>
                )}
              </div>
              <p className="mt-2 font-mono text-xs text-[var(--color-text-muted)]">
                number = seconds until it returns to the queue
              </p>
              <p className="mt-1 font-mono text-xs text-[var(--color-text-muted)] md:hidden">↑ then back to the queue</p>
            </div>
          </div>

          {/* Failure branch: desktop elbow from the consumers down to waiting (left) and the DLQ (down). */}
          <div className="qp-branch relative hidden md:block">
            <div
              className="qp-ln qp-ln-h qp-ln-fail qp-ln-dash qp-head-l absolute left-0 top-1/2"
              style={{ width: "calc(3.5rem + (100% - 3.5rem) / 2)" }}
            />
            <div
              className="qp-ln qp-ln-v qp-ln-fail qp-ln-dash qp-head-d absolute top-0"
              style={{ left: "calc(3.5rem + (100% - 3.5rem) / 2 - 1px)", height: "100%" }}
            />
            <span className="absolute left-2 top-[calc(50%-1.5rem)] font-mono text-xs text-[var(--qp-fail-line)]">
              fails
            </span>
            <span className="absolute top-[calc(50%+0.5rem)] font-mono text-xs text-[var(--qp-fail-line)]" style={{ left: "calc(3.5rem + (100% - 3.5rem) / 2 + 0.5rem)" }}>
              max receives hit
            </span>
          </div>
          <div className="qp-box qp-dlq min-w-0 border-dashed border-[var(--qp-fail-line)]">
            <Label tone="muted">
              <span className="md:whitespace-nowrap">dead-letter queue · {s.dlq}</span>
            </Label>
            <div className="mt-2 flex min-h-[2rem] flex-wrap content-start gap-1">
              {s.dlqRecent.map((m) => (
                <MarkTile
                  key={m.id}
                  mark={{ ...m, receives: m.receives - 1 }}
                  tone={m.poison ? "poison" : "retry"}
                  animate={!reduced}
                />
              ))}
              {s.dlq === 0 && (
                <span className="self-center font-mono text-xs text-[var(--color-text-muted)]">none</span>
              )}
            </div>
          </div>
          </div>
        </div>

        <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t border-[var(--color-border)] pt-3 font-mono text-xs text-[var(--color-text-muted)]">
          <li className="flex items-center gap-2">
            <LegendMark kind="new" /> new
          </li>
          <li className="flex items-center gap-2">
            <LegendMark kind="retry" /> retry (number = which try)
          </li>
          <li className="flex items-center gap-2">
            <LegendMark kind="poison" /> poison (failed again)
          </li>
          <li className="flex items-center gap-2">
            <LegendMark kind="wait" /> waiting to retry
          </li>
        </ul>
      </Card>

      {/* Transport */}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Simulation controls">
        <button type="button" className={btn} onClick={() => setPlaying((p) => !p)}>
          {playing ? "Pause" : "Play"}
        </button>
        <button type="button" className={btn} onClick={stepOnce}>
          Step 1s
        </button>
        <button type="button" className={btn} onClick={reset}>
          Restart
        </button>
        <span className="mx-1 font-mono text-xs text-[var(--color-text-muted)]">speed</span>
        {SPEEDS.map((v) => (
          <button key={v} type="button" aria-pressed={speed === v} className={btn} onClick={() => setSpeed(v)}>
            {v}×
          </button>
        ))}
        <span className="ml-auto font-mono text-xs text-[var(--color-text-muted)]">t = {s.t.toFixed(1)}s</span>
      </div>

      {/* Readouts */}
      <section aria-label="Live readouts" className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3">
        <Stat label="queue depth" value={String(s.depth)} unit=" msgs" data={s.series.depth} color="var(--qp-c-depth)" />
        <Stat label="oldest message" value={s.age.toFixed(1)} unit=" s" data={s.series.age} color="var(--qp-c-age)" />
        <Stat label="throughput" value={s.throughput.toFixed(1)} unit=" /s" data={s.series.throughput} color="var(--qp-c-throughput)" />
        <Stat label="failures" value={s.failures.toFixed(1)} unit=" /s" data={s.series.failures} color="var(--qp-c-failures)" />
        <Stat label="dead-lettered" value={String(s.dlq)} unit=" msgs" data={s.series.dlq} color="var(--qp-c-dlq)" />
      </section>
      <p className="sr-only" aria-live="polite" role="status">
        {summary}
      </p>

      {/* Knobs */}
      <Card className="p-4">
        <fieldset>
          <legend className="mb-3">
            <Label>Controls</Label>
          </legend>
          <div className="grid grid-cols-1 gap-x-6 gap-y-4 min-[480px]:grid-cols-2 lg:grid-cols-3">
            <Slider label="producer rate" unit=" /s" value={params.rate} min={0} max={20} step={1} onChange={(v) => set("rate", v)} />
            <Slider label="consumers" value={params.consumers} min={1} max={MAX_CONSUMERS} step={1} onChange={(v) => set("consumers", v)} />
            <Slider label="processing time" unit=" s" value={params.procTime} min={0.2} max={8} step={0.1} onChange={(v) => set("procTime", Number(v.toFixed(1)))} />
            <Slider label="failure rate" unit="%" value={Math.round(params.failRate * 100)} min={0} max={100} step={5} onChange={(v) => set("failRate", v / 100)} />
            <Slider label="poison messages" unit="%" value={Math.round(params.poison * 100)} min={0} max={50} step={5} onChange={(v) => set("poison", v / 100)} />
            <Slider label="max receives before DLQ" value={params.maxReceives} min={1} max={10} step={1} onChange={(v) => set("maxReceives", v)} />
            <label className="block">
              <span className="font-mono text-xs text-[var(--color-text-muted)]">retry backoff</span>
              <select
                value={params.backoff}
                onChange={(e) => set("backoff", e.target.value as Backoff)}
                className="mt-1 block w-full rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-2 font-mono text-xs text-[var(--color-text)]"
              >
                <option value="none">none (visibility timeout only)</option>
                <option value="fixed">fixed (12 s)</option>
                <option value="exponential">exponential with jitter</option>
              </select>
            </label>
            <label className="flex items-center gap-2 self-end py-2 font-mono text-xs text-[var(--color-text-muted)]">
              <input
                type="checkbox"
                checked={params.autoscale}
                onChange={(e) => set("autoscale", e.target.checked)}
                className="h-4 w-4 accent-[var(--color-accent)]"
              />
              autoscale consumers on queue depth
            </label>
          </div>
        </fieldset>
      </Card>

      {/* Terms */}
      <Card className="p-4">
        <Label>Terms, mapped to SQS</Label>
        <dl className="mt-2 grid gap-x-6 gap-y-1 text-sm text-[var(--color-text-muted)] sm:grid-cols-[auto_1fr]">
          <dt className="font-mono text-xs text-[var(--color-text)]">visibility timeout</dt>
          <dd>How long a received message stays hidden (6 s by default; the retry backoff setting changes it for retries). If it isn&apos;t finished in time, it reappears. SQS: VisibilityTimeout.</dd>
          <dt className="font-mono text-xs text-[var(--color-text)]">max receives</dt>
          <dd>Deliveries allowed before a message is moved aside. SQS: maxReceiveCount.</dd>
          <dt className="font-mono text-xs text-[var(--color-text)]">dead-letter queue</dt>
          <dd>Where messages go after too many failed receives. SQS: DLQ.</dd>
          <dt className="font-mono text-xs text-[var(--color-text)]">at-least-once</dt>
          <dd>A failed or timed-out message is delivered again, so consumers must tolerate repeats.</dd>
        </dl>
        <p className="mt-3 text-xs text-[var(--color-text-dim)]">
          A simplified teaching model, not a benchmark. Runs on a fixed {DT * 1000} ms timestep with a seeded
          random generator, so each scenario plays the same way every time. Message tiles linger on the board for
          about a second so you can follow them; the numbers and charts come straight from the simulation.
        </p>
      </Card>
    </div>
  );
}
