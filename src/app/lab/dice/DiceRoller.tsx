"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Card } from "@/components/ui";
import Histogram from "./Histogram";
import { pickLine, type Situation } from "./narrator";

type Kind = "d4" | "d6" | "cursed" | "d8" | "d12" | "d20";
const KINDS: Kind[] = ["d4", "d6", "cursed", "d8", "d12", "d20"];
const MAX_DICE = 6;
const ROLL_MS = 600;
const RARE_ODDS = 1 / 200;
const HISTORY = 10;

const NAMES: Record<Kind, string> = { d4: "d4", d6: "d6", cursed: "cursed d6", d8: "d8", d12: "d12", d20: "d20" };
// Faces each die can show. The cursed die only ever has a 1.
const faces = (k: Kind) => (k === "cursed" ? [1] : Array.from({ length: Number(k.slice(1)) }, (_, i) => i + 1));
const sides = (k: Kind) => faces(k).length;

// Flat outlines on a 64x64 box for the non-pip dice.
const SHAPES: Partial<Record<Kind, string>> = {
  d4: "32,6 60,56 4,56",
  d8: "32,4 58,32 32,60 6,32",
  d12: "32,4 58,24 48,56 16,56 6,24",
  d20: "32,4 56,18 56,46 32,60 8,46 8,18",
};

// Pip positions on a 3x3 grid (0-8) for each d6 face.
const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

type Counts = Record<Kind, number>;
type Entry = { id: number; label: string; values: number[]; total: number };

const EMPTY: Counts = { d4: 0, d6: 2, cursed: 0, d8: 0, d12: 0, d20: 0 };
const flatten = (c: Counts) => KINDS.flatMap((k) => Array<Kind>(c[k]).fill(k));
const labelOf = (c: Counts) =>
  KINDS.filter((k) => c[k] > 0)
    .map((k) => `${c[k]}${k === "cursed" ? "×cursed d6" : k}`)
    .join(" + ");
const rollOf = (k: Kind) => {
  const f = faces(k);
  return f[Math.floor(Math.random() * f.length)];
};

// Probability of each total from min to max, by convolving the dice.
function distribution(kinds: Kind[]): number[] {
  let dist = [1];
  for (const k of kinds) {
    const f = faces(k);
    const next = Array<number>(dist.length + f.length - 1).fill(0);
    dist.forEach((p, i) => f.forEach((v) => (next[i + v - 1] += p / f.length)));
    dist = next;
  }
  return dist;
}

function situationOf(kinds: Kind[], values: number[], lowStreak: boolean): Situation {
  const sum = values.reduce((a, b) => a + b, 0);
  const cursed = kinds.includes("cursed");
  if (kinds.some((k, i) => k === "d20" && values[i] === 20)) return "nat20";
  if (kinds.some((k, i) => k === "d20" && values[i] === 1)) return "nat1";
  if (kinds.length === 2 && kinds.every((k) => k === "d6") && sum === 2) return "snakeEyes";
  if (!cursed && kinds.length > 1 && kinds.every((k, i) => values[i] === sides(k))) return "allMax";
  if (lowStreak) return "lowStreak";
  if (!cursed && kinds.length > 1 && values.every((v) => v === values[0])) return "allSame";
  if (sum === 7) return "seven";
  if (cursed) return "cursed";
  return "generic";
}

function Die({ kind, value, rolling, edge, reduce }: { kind: Kind; value: number; rolling: boolean; edge: boolean; reduce: boolean | null }) {
  const name = NAMES[kind];
  if (edge) {
    return (
      <motion.div
        role="img"
        aria-label={`${name} landed on its edge, counted as ${value}`}
        className="h-16 w-3 sm:h-20"
        style={{ backgroundColor: "var(--color-surface)", border: "1px solid var(--color-border)", borderRadius: 2, marginInline: 26 }}
        animate={reduce ? undefined : { rotate: [0, 6, -5, 3, 0] }}
        transition={{ duration: 0.25 }}
      />
    );
  }
  const shape = SHAPES[kind];
  return (
    <motion.div
      role="img"
      aria-label={`${name} showing ${value}`}
      className={
        shape
          ? "h-16 w-16 sm:h-20 sm:w-20"
          : "grid h-16 w-16 grid-cols-3 grid-rows-3 p-2 sm:h-20 sm:w-20"
      }
      style={
        shape
          ? undefined
          : {
              backgroundColor: "var(--color-surface)",
              border: `1px ${kind === "cursed" ? "dashed" : "solid"} var(--color-border)`,
              borderRadius: "var(--radius-card)",
            }
      }
      animate={rolling && !reduce ? { y: [0, -6, 0], rotate: [-14, 14, -14] } : { y: 0, rotate: 0 }}
      transition={rolling && !reduce ? { duration: 0.2, repeat: Infinity } : { duration: 0.2, ease: "easeOut" }}
    >
      {shape ? (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <polygon points={shape} fill="var(--color-surface)" stroke="var(--color-border)" strokeWidth="1.5" strokeLinejoin="round" />
          <text x="32" y={kind === "d4" ? 46 : 38} textAnchor="middle" fontSize="20" fill="var(--color-text)" className="font-mono">
            {value}
          </text>
        </svg>
      ) : (
        Array.from({ length: 9 }, (_, i) => (
          <span key={i} className="flex items-center justify-center" aria-hidden="true">
            {PIPS[value].includes(i) && (
              <span className="block h-2.5 w-2.5 rounded-full sm:h-3 sm:w-3" style={{ backgroundColor: "var(--color-text)" }} />
            )}
          </span>
        ))
      )}
    </motion.div>
  );
}

const btn =
  "flex h-11 w-11 items-center justify-center font-mono focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 aria-disabled:cursor-not-allowed aria-disabled:opacity-60";
const btnStyle = {
  border: "1px solid var(--color-border)",
  borderRadius: "var(--radius-card)",
  backgroundColor: "var(--color-surface)",
  color: "var(--color-text)",
  outlineColor: "var(--color-accent-ink)",
};

export default function DiceRoller() {
  const reduce = useReducedMotion();
  const [counts, setCounts] = useState<Counts>(EMPTY);
  const [kinds, setKinds] = useState<Kind[]>([]);
  const [values, setValues] = useState<number[]>([]);
  const [rolling, setRolling] = useState(false);
  const [edge, setEdge] = useState<number | null>(null);
  const [line, setLine] = useState("");
  const [odds, setOdds] = useState("");
  const [message, setMessage] = useState("");
  const [history, setHistory] = useState<Entry[]>([]);
  const [tally, setTally] = useState<number[] | null>(null);
  const [rolls, setRolls] = useState(0);
  const timers = useRef<{ tick?: ReturnType<typeof setInterval>; end?: ReturnType<typeof setTimeout>; say?: ReturnType<typeof setTimeout> }>({});
  const lastLine = useRef<string | null>(null);
  const lows = useRef<boolean[]>([]);
  const nextId = useRef(0);

  useEffect(() => {
    const t = timers.current;
    return () => {
      clearInterval(t.tick);
      clearTimeout(t.end);
      clearTimeout(t.say);
    };
  }, []);

  const pool = flatten(counts);
  const dist = distribution(pool);
  const min = pool.length;

  function change(kind: Kind, delta: number) {
    // Guarded instead of `disabled` so a focused button keeps focus at a limit.
    if (rolling || counts[kind] + delta < 0 || pool.length + delta < 1 || pool.length + delta > MAX_DICE) return;
    setCounts((c) => ({ ...c, [kind]: c[kind] + delta }));
    // New dice, new statistics.
    setKinds([]);
    setValues([]);
    setEdge(null);
    setLine("");
    setOdds("");
    setMessage("");
    setHistory([]);
    setTally(null);
    setRolls(0);
    lows.current = [];
  }

  function roll() {
    if (rolling || pool.length === 0) return;
    const dice = pool;
    const final = dice.map(rollOf);
    const finish = () => {
      const sum = final.reduce((a, b) => a + b, 0);
      const lo = dice.length;
      const hi = dice.reduce((a, k) => a + Math.max(...faces(k)), 0);
      lows.current = [...lows.current, hi > lo && (sum - lo) / (hi - lo) < 0.25].slice(-3);
      const streak = lows.current.length === 3 && lows.current.every(Boolean);
      const rare = Math.random() < RARE_ODDS;
      const text = pickLine(rare ? "rare" : situationOf(dice, final, streak), lastLine.current);
      lastLine.current = text;
      const oddsText = `odds of this exact roll: 1 in ${dice.reduce((a, k) => a * sides(k), 1).toLocaleString("en-US")}`;
      setKinds(dice);
      setValues(final);
      setEdge(rare ? Math.floor(Math.random() * dice.length) : null);
      setRolling(false);
      setLine(text);
      setOdds(oddsText);
      setRolls((n) => n + 1);
      setTally((t) => {
        const next = t ? [...t] : Array<number>(dist.length).fill(0);
        next[sum - lo] += 1;
        return next;
      });
      setHistory((h) => [{ id: nextId.current++, label: labelOf(counts), values: final, total: sum }, ...h].slice(0, HISTORY));
      // Set after a beat so an identical result still changes the live region and is re-announced.
      timers.current.say = setTimeout(() => setMessage(`Total ${sum}. ${text} ${oddsText}.`), 100);
    };
    clearTimeout(timers.current.say);
    setMessage("");
    setEdge(null);
    if (reduce) {
      finish();
      return;
    }
    setRolling(true);
    setKinds(dice);
    timers.current.tick = setInterval(() => setValues(dice.map(rollOf)), 90);
    timers.current.end = setTimeout(() => {
      clearInterval(timers.current.tick);
      finish();
    }, ROLL_MS);
  }

  const total = values.reduce((a, b) => a + b, 0);
  const shown = values.length > 0 && !rolling;
  const muted = { color: "var(--color-text-muted)" };

  return (
    <Card className="p-6">
      <fieldset className="mb-6">
        <legend className="mb-3 text-sm" style={muted}>
          Pick up to {MAX_DICE} dice ({pool.length} chosen)
        </legend>
        <ul className="m-0 flex list-none flex-wrap gap-x-6 gap-y-3 p-0">
          {KINDS.map((k) => (
            <li key={k} className="flex items-center gap-2">
              <span className="w-20 font-mono text-sm">{NAMES[k]}</span>
              <button type="button" className={btn} style={btnStyle} aria-label={`Remove one ${NAMES[k]}`} aria-disabled={rolling || counts[k] === 0 || pool.length <= 1} onClick={() => change(k, -1)}>
                −
              </button>
              <span className="w-5 text-center font-mono" aria-label={`${counts[k]} ${NAMES[k]}`}>
                {counts[k]}
              </span>
              <button type="button" className={btn} style={btnStyle} aria-label={`Add one ${NAMES[k]}`} aria-disabled={rolling || pool.length >= MAX_DICE} onClick={() => change(k, 1)}>
                +
              </button>
            </li>
          ))}
        </ul>
      </fieldset>

      <button
        type="button"
        onClick={roll}
        aria-disabled={rolling}
        className="min-h-11 px-6 font-mono text-sm uppercase tracking-[0.18em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
        style={{
          backgroundColor: "var(--color-text)",
          color: "var(--color-surface)",
          borderRadius: "var(--radius-card)",
          outlineColor: "var(--color-accent-ink)",
        }}
      >
        Roll {labelOf(counts)}
      </button>

      <div
        className="mt-8 flex min-h-28 flex-wrap items-end gap-4 p-4"
        style={{
          border: "1px solid var(--color-border)",
          borderRadius: "var(--radius-card)",
          backgroundImage: "radial-gradient(color-mix(in srgb, var(--color-text-muted) 22%, transparent) 1px, transparent 1px)",
          backgroundSize: "14px 14px",
        }}
      >
        {values.map((v, i) => (
          <Die key={i} kind={kinds[i]} value={v} rolling={rolling} edge={!rolling && edge === i} reduce={reduce} />
        ))}
      </div>

      <p className="mt-6 min-h-10 font-mono text-2xl" style={{ color: "var(--color-text)" }}>
        {shown ? `Total: ${total}` : ""}
      </p>
      <p className="min-h-7 font-[family-name:var(--font-dice-display)] text-lg italic" style={{ color: "var(--color-text)" }}>
        {shown ? line : ""}
      </p>
      <p className="min-h-6 font-mono text-xs" style={muted}>
        {shown ? odds : ""}
      </p>

      <p role="status" aria-live="polite" className="sr-only">
        {message}
      </p>

      <div className="mt-8 grid gap-8 sm:grid-cols-2">
        <section aria-labelledby="dice-history">
          <h2 id="dice-history" className="mb-3 font-mono text-xs uppercase tracking-[0.14em]" style={muted}>
            Last {HISTORY} rolls
          </h2>
          {history.length === 0 ? (
            <p className="text-sm" style={muted}>
              Nothing yet.
            </p>
          ) : (
            <ol className="m-0 list-none space-y-1 p-0 font-mono text-sm">
              {history.map((h) => (
                <li key={h.id}>
                  <span style={muted}>{h.label}:</span> {h.values.join(", ")} = {h.total}
                </li>
              ))}
            </ol>
          )}
        </section>
        <section aria-labelledby="dice-histogram">
          <h2 id="dice-histogram" className="mb-3 font-mono text-xs uppercase tracking-[0.14em]" style={muted}>
            Totals so far
          </h2>
          <Histogram min={min} counts={tally ?? Array<number>(dist.length).fill(0)} expected={dist} rolls={rolls} />
        </section>
      </div>
    </Card>
  );
}
