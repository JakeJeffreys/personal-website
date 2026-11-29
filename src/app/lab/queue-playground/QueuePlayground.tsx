"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { Card, Label } from "@/components/ui";
import Chart from "./Chart";
import { SCENARIOS, type Scenario } from "./scenarios";
import { DT, MAX_CONSUMERS, Sim, type Backoff, type Params, type Snapshot } from "./sim";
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

function Dot({ tone, animate }: { tone: "msg" | "retry" | "poison"; animate: boolean }) {
  const bg =
    tone === "poison" ? "var(--qp-poison)" : tone === "retry" ? "var(--qp-retry)" : "var(--color-accent)";
  return (
    <span
      className={animate ? "qp-dot block h-3 w-3 rounded-[2px]" : "block h-3 w-3 rounded-[2px]"}
      style={{ background: bg }}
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
        `At ${Math.round(s.t)} seconds: ${s.depth} messages waiting, oldest ${s.age.toFixed(1)} seconds old, ` +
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
  const dots = useMemo(() => s.queue.slice(0, 60), [s.queue]);
  const fillPct = Math.min(100, (s.depth / 60) * 100);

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
        <div className="flex flex-col items-stretch gap-3 md:flex-row md:items-start">
          <div className="md:w-24">
            <Label>producers</Label>
            <div className="mt-2 flex gap-1.5 md:flex-col" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="h-6 w-6 rounded-full border border-[var(--color-border)] bg-[var(--color-surface-2)]"
                />
              ))}
            </div>
            <p className="mt-2 font-mono text-xs text-[var(--color-text-muted)]">{params.rate}/s</p>
          </div>

          <Arrow reduced={reduced} />

          <div className="min-w-0 flex-1">
            <Label>queue · {s.depth - s.delayed} ready · {s.delayed} waiting to retry</Label>
            {reduced ? (
              <div
                className="mt-2 h-4 overflow-hidden rounded-[2px] border border-[var(--color-border)]"
                aria-hidden="true"
              >
                <div className="h-full" style={{ width: `${fillPct}%`, background: "var(--color-accent)" }} />
              </div>
            ) : (
              <div
                className="mt-2 flex min-h-[3.5rem] flex-wrap content-start gap-1 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-background)] p-2"
                aria-hidden="true"
              >
                {dots.map((m) => (
                  <Dot
                    key={m.id}
                    animate
                    tone={m.poison && m.receives > 0 ? "poison" : m.receives > 0 ? "retry" : "msg"}
                  />
                ))}
                {s.depth - s.delayed > dots.length && (
                  <span className="font-mono text-xs text-[var(--color-text-muted)]">
                    +{s.depth - s.delayed - dots.length}
                  </span>
                )}
              </div>
            )}
            <p className="mt-1 font-mono text-xs text-[var(--color-text-dim)]">
              blue = new, amber = retried, red = poison
            </p>
          </div>

          <Arrow reduced={reduced} />

          <div className="min-w-0 flex-1">
            <Label>
              consumers · {busy}/{s.slots.length} busy
            </Label>
            <div className="mt-2 grid grid-cols-4 gap-1.5 sm:grid-cols-6" aria-hidden="true">
              {s.slots.map((c, i) => (
                <div
                  key={i}
                  className="relative h-8 overflow-hidden rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-background)]"
                >
                  {c.busy && (
                    <div
                      className="absolute inset-y-0 left-0"
                      style={{
                        width: `${c.progress * 100}%`,
                        background: c.poison
                          ? "var(--qp-poison)"
                          : c.retried
                            ? "var(--qp-retry)"
                            : "var(--color-accent)",
                        opacity: 0.55,
                      }}
                    />
                  )}
                </div>
              ))}
            </div>
            <p className="mt-1 font-mono text-xs text-[var(--color-text-dim)]">
              max {MAX_CONSUMERS} with autoscaling
            </p>
          </div>

          <Arrow reduced={reduced} />

          <div className="md:w-28">
            <Label tone="muted">dead-letter queue</Label>
            <div
              className="mt-2 flex min-h-[3.5rem] flex-wrap content-start gap-1 rounded-[var(--radius-card)] border border-dashed border-[var(--qp-poison)] p-2"
              aria-hidden="true"
            >
              {!reduced &&
                s.dlqRecent.map((id) => (
                  <span key={id} className="block h-3 w-3 rounded-[2px]" style={{ background: "var(--qp-poison)" }} />
                ))}
            </div>
            <p className="mt-1 font-mono text-sm text-[var(--color-text)]">{s.dlq}</p>
          </div>
        </div>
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
        <Stat label="queue depth" value={String(s.depth)} unit=" msgs" data={s.series.depth} color="var(--color-accent)" />
        <Stat label="oldest message" value={s.age.toFixed(1)} unit=" s" data={s.series.age} color="var(--qp-retry)" />
        <Stat label="throughput" value={s.throughput.toFixed(1)} unit=" /s" data={s.series.throughput} color="var(--qp-ok)" />
        <Stat label="failures" value={s.failures.toFixed(1)} unit=" /s" data={s.series.failures} color="var(--qp-poison)" />
        <Stat label="dead-lettered" value={String(s.dlq)} unit=" msgs" data={s.series.dlq} color="var(--qp-poison)" />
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
          random generator, so each scenario plays the same way every time.
        </p>
      </Card>
    </div>
  );
}

function Arrow({ reduced }: { reduced: boolean }) {
  return (
    <div className="flex items-center justify-center self-stretch md:w-8 md:pt-8" aria-hidden="true">
      <div className={reduced ? "h-6 w-0.5 bg-[var(--color-border)] md:h-0.5 md:w-8" : "qp-flow-v h-6 md:hidden"} />
      {!reduced && <div className="qp-flow-h hidden w-8 md:block" />}
    </div>
  );
}
