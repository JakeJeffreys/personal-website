import { formatMinutes, type PrRow } from "./stats";

const mono = "font-mono text-xs";
const muted = { color: "var(--color-text-muted)" };

type Category = "clean" | "revised" | "needs-jake";
const CATEGORIES: { key: Category; label: string; fill: string }[] = [
  { key: "clean", label: "approved first try", fill: "var(--color-accent)" },
  { key: "revised", label: "auto-revised", fill: "var(--color-text-dim)" },
  { key: "needs-jake", label: "needs-jake", fill: "var(--color-text)" },
];

const categoryOf = (r: PrRow): Category => (r.needsJake ? "needs-jake" : r.autoRevisions > 0 ? "revised" : "clean");

function weekStart(iso: string): string {
  const d = new Date(iso);
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/** Horizontal bars of minutes from PR opened to the production smoke-test comment, oldest to newest. */
export function TimeToProdChart({ rows }: { rows: PrRow[] }) {
  const data = rows.filter((r) => r.toProdMin !== null).slice(0, 20).reverse();
  if (data.length === 0) return <p className="text-sm" style={muted}>No PRs have reached production yet.</p>;
  const max = Math.max(...data.map((r) => r.toProdMin!), 1);
  const summary = `Bar chart of minutes from PR opened to live in production for the last ${data.length} PRs: ${data
    .map((r) => `#${r.pr} ${formatMinutes(r.toProdMin)}`)
    .join(", ")}.`;
  return (
    <div role="img" aria-label={summary}>
      <ul className={`${mono} space-y-1`} aria-hidden="true">
        {data.map((r) => (
          <li key={r.pr} className="flex items-center gap-2">
            <span className="w-10 shrink-0 text-right" style={muted}>#{r.pr}</span>
            {/* Value labels sit at the bar end so short bars stay readable next to the tallest. */}
            <span className="flex min-w-0 flex-1 items-center gap-2">
              <span className="h-3 min-w-px rounded-sm" style={{ width: `calc((100% - 4.5rem) * ${r.toProdMin! / max})`, background: "var(--color-accent)" }} />
              <span className="shrink-0" style={{ color: "var(--color-text)" }}>{formatMinutes(r.toProdMin)}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Weekly stacked counts of PRs by how they went. */
export function OutcomesChart({ rows }: { rows: PrRow[] }) {
  if (rows.length === 0) return null;
  const weeks = new Map<string, Record<Category, number>>();
  for (const r of [...rows].reverse()) {
    const k = weekStart(r.opened);
    const w = weeks.get(k) ?? { clean: 0, revised: 0, "needs-jake": 0 };
    w[categoryOf(r)]++;
    weeks.set(k, w);
  }
  const data = [...weeks.entries()].slice(-12);
  const total = (w: Record<Category, number>) => w.clean + w.revised + w["needs-jake"];
  const max = Math.max(...data.map(([, w]) => total(w)), 1);
  const totals = CATEGORIES.map((c) => ({ ...c, n: data.reduce((a, [, w]) => a + w[c.key], 0) }));
  const summary = `Stacked bar chart of PRs opened per week by outcome: ${data
    .map(([k, w]) => `week of ${k}: ${w.clean} approved first try, ${w.revised} auto-revised, ${w["needs-jake"]} needs-jake`)
    .join("; ")}.`;
  const plotH = 140;
  return (
    <>
      <div role="img" aria-label={summary}>
        <div aria-hidden="true" className={`${mono} flex gap-2`} style={muted}>
          <div className="flex flex-col justify-between text-right" style={{ height: plotH }}>
            <span>{max}</span>
            <span>0</span>
          </div>
          <div className="flex min-w-0 flex-1 items-end gap-2 border-b border-l px-2" style={{ borderColor: "var(--color-border)" }}>
            {data.map(([k, w]) => (
              <div key={k} className="flex w-full max-w-10 flex-col items-center">
                <span style={{ color: "var(--color-text)" }}>{total(w)}</span>
                <div className="flex w-full flex-col-reverse" style={{ height: (total(w) / max) * (plotH - 20) }}>
                  {CATEGORIES.map((c) =>
                    w[c.key] > 0 ? <div key={c.key} style={{ flex: w[c.key], background: c.fill, borderTop: "1px solid var(--color-background)" }} /> : null,
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
        <div aria-hidden="true" className={`${mono} flex gap-2`} style={muted}>
          <span className="invisible">{max}</span>
          <div className="flex flex-1 gap-2 px-2">
            {data.map(([k]) => (
              <span key={k} className="w-full max-w-10 text-center">{k.slice(5)}</span>
            ))}
          </div>
        </div>
      </div>
      <ul className={`mt-3 flex flex-wrap gap-x-4 gap-y-1 ${mono}`} style={muted}>
        {totals.map((c) => (
          <li key={c.key} className="flex items-center gap-1.5">
            <span className="inline-block size-2.5" style={c.n > 0 ? { background: c.fill } : { border: "1px solid var(--color-border)" }} aria-hidden="true" />
            {c.label}: {c.n}
          </li>
        ))}
      </ul>
    </>
  );
}

/** One stacked bar: who merged each agent PR. The number this pipeline is trying to move. */
export function AutonomyChart({ rows }: { rows: PrRow[] }) {
  if (rows.length === 0) return null;
  const parts = [
    { label: "merged by the gate", n: rows.filter((r) => r.autoMerged).length, fill: "var(--color-accent)" },
    { label: "merged by me", n: rows.filter((r) => r.outcome === "merged" && !r.autoMerged).length, fill: "var(--color-text-dim)" },
    { label: "not merged", n: rows.filter((r) => r.outcome !== "merged").length, fill: "var(--color-border)" },
  ];
  const summary = `Of ${rows.length} agent PRs: ${parts.map((p) => `${p.n} ${p.label}`).join(", ")}.`;
  return (
    <>
      <div role="img" aria-label={summary}>
        <div aria-hidden="true" className="flex h-4 gap-0.5 overflow-hidden rounded-sm">
          {parts.map((p) => (p.n > 0 ? <span key={p.label} style={{ flex: p.n, background: p.fill }} /> : null))}
        </div>
      </div>
      <ul className={`mt-3 flex flex-wrap gap-x-4 gap-y-1 ${mono}`} style={muted}>
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-1.5">
            <span className="inline-block size-2.5" style={p.n > 0 ? { background: p.fill } : { border: "1px solid var(--color-border)" }} aria-hidden="true" />
            {p.label}: {p.n}
          </li>
        ))}
      </ul>
    </>
  );
}
