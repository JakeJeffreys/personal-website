"use client";

import { useState } from "react";
import { Card } from "@/components/ui";

type Jitter = "none" | "full" | "equal";
type Policy = { base: number; mult: number; max: number; retries: number };

const MAX_RETRIES = 10;
const fresh = () => Array.from({ length: MAX_RETRIES }, () => Math.random());

const inputCls =
  "w-full rounded-md border bg-[var(--color-background)] px-3 py-2 font-mono text-sm focus-visible:outline-2 focus-visible:outline-offset-2";
const focusStyle = { borderColor: "var(--color-border)", outlineColor: "var(--color-accent)" };
const labelCls = "mb-1 block font-mono text-xs uppercase tracking-[0.1em]";
const cellBorder = { borderColor: "var(--color-border)" };

function parse(s: string): number | null {
  if (s.trim() === "") return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

const validRetries = (n: number) => Number.isInteger(n) && n >= 1 && n <= MAX_RETRIES;

export default function Backoff() {
  const [raw, setRaw] = useState({ base: "100", mult: "2", max: "10000", retries: "5" });
  const [policy, setPolicy] = useState<Policy>({ base: 100, mult: 2, max: 10000, retries: 5 });
  const [jitter, setJitter] = useState<Jitter>("none");
  // Fixed until jitter is chosen, so server and client markup match.
  const [rolls, setRolls] = useState<number[]>(() => Array(MAX_RETRIES).fill(0.5));

  const retriesBad = raw.retries.trim() === "" || !validRetries(Number(raw.retries));

  function update(key: keyof Policy, value: string) {
    setRaw((r) => ({ ...r, [key]: value }));
    const n = parse(value);
    if (n === null) return;
    if (key === "retries" && !validRetries(n)) return;
    setPolicy((p) => ({ ...p, [key]: n }));
  }

  const rows = Array.from({ length: policy.retries }, (_, i) => {
    const capped = Math.min(policy.max, policy.base * Math.pow(policy.mult, i));
    const r = rolls[i];
    const delay =
      jitter === "full" ? capped * r : jitter === "equal" ? capped / 2 + (capped / 2) * r : capped;
    return { n: i + 1, delay: Math.round(delay) };
  });
  let sum = 0;
  const withCum = rows.map((r) => ({ ...r, cum: (sum += r.delay) }));
  const total = sum;
  const pos = (t: number) => (total > 0 ? (t / total) * 100 : 0);

  const field = (id: keyof Policy, label: string) => (
    <div>
      <label htmlFor={`bo-${id}`} className={labelCls} style={{ color: "var(--color-text-muted)" }}>
        {label}
      </label>
      <input
        id={`bo-${id}`}
        type="number"
        inputMode="decimal"
        min={id === "retries" ? 1 : 0}
        max={id === "retries" ? MAX_RETRIES : undefined}
        step={id === "retries" ? 1 : "any"}
        value={raw[id]}
        onChange={(e) => update(id, e.target.value)}
        aria-invalid={id === "retries" && retriesBad ? true : undefined}
        aria-describedby={id === "retries" && retriesBad ? "bo-retries-err" : undefined}
        className={inputCls}
        style={focusStyle}
      />
    </div>
  );

  return (
    <div className="mt-8 space-y-6">
      <Card className="p-5">
        <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2">
          {field("base", "Base delay (ms)")}
          {field("mult", "Multiplier")}
          {field("max", "Max delay (ms)")}
          {field("retries", "Retries")}
          <div>
            <label htmlFor="bo-jitter" className={labelCls} style={{ color: "var(--color-text-muted)" }}>
              Jitter
            </label>
            <select
              id="bo-jitter"
              value={jitter}
              onChange={(e) => {
                const j = e.target.value as Jitter;
                setJitter(j);
                if (j !== "none") setRolls(fresh());
              }}
              className={inputCls}
              style={focusStyle}
            >
              <option value="none">None</option>
              <option value="full">Full</option>
              <option value="equal">Equal</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={() => setRolls(fresh())}
              disabled={jitter === "none"}
              className="rounded-md border px-4 py-2 font-mono text-sm focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              style={{ borderColor: "var(--color-border)", outlineColor: "var(--color-accent)" }}
            >
              Reroll
            </button>
          </div>
        </div>
        {retriesBad && (
          <p id="bo-retries-err" role="alert" className="mt-4 text-sm" style={{ color: "var(--color-accent-ink)" }}>
            Retries must be from 1 to 10
          </p>
        )}
      </Card>

      <Card className="p-5">
        <p className="font-mono text-sm" aria-live="polite">
          Total wait: {total} ms
        </p>
        <div className="mt-6 px-3">
          <div
            className="relative h-8"
            role="img"
            aria-label={`Timeline of ${policy.retries + 1} attempts over ${total} ms`}
          >
            <div className="absolute left-0 right-0 top-4 h-px" style={{ background: "var(--color-border)" }} />
            {[{ n: 0, cum: 0 }, ...withCum].map((r) => (
              <span
                key={r.n}
                title={`Attempt ${r.n + 1} at ${r.cum} ms`}
                className="absolute top-[11px] h-3 w-3 -translate-x-1/2 rounded-full"
                style={{ left: `${pos(r.cum)}%`, background: "var(--color-accent)", opacity: 0.8 }}
              />
            ))}
          </div>
          <div className="mt-1 flex justify-between font-mono text-xs" style={{ color: "var(--color-text-muted)" }}>
            <span>0 ms</span>
            <span>{total} ms</span>
          </div>
        </div>
        <p className="mt-3 text-xs" style={{ color: "var(--color-text-muted)" }}>
          Dots are attempts: the first at 0 ms, then one after each retry delay.
        </p>
      </Card>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left font-mono text-sm">
          <caption className="sr-only">Retry delays</caption>
          <thead>
            <tr style={{ color: "var(--color-text-muted)" }}>
              <th scope="col" className="border-b px-2 py-2 font-normal" style={cellBorder}>Retry</th>
              <th scope="col" className="border-b px-2 py-2 text-right font-normal" style={cellBorder}>Delay (ms)</th>
              <th scope="col" className="border-b px-2 py-2 text-right font-normal" style={cellBorder}>Cumulative (ms)</th>
            </tr>
          </thead>
          <tbody>
            {withCum.map((r) => (
              <tr key={r.n}>
                <td className="border-b px-2 py-2" style={cellBorder}>{r.n}</td>
                <td className="border-b px-2 py-2 text-right" style={cellBorder}>{r.delay}</td>
                <td className="border-b px-2 py-2 text-right" style={cellBorder}>{r.cum}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
