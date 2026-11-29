import { formatMinutes, type PrRow } from "./stats";

const W = 320; // near the card width at 390px, so tick text stays about 11px
const H = 180;
const PAD = { l: 44, r: 8, t: 8, b: 24 };
const axis = { stroke: "var(--color-border)", strokeWidth: 1 };
const tick = { fill: "var(--color-text-muted)", fontSize: 11, fontFamily: "var(--font-mono)" };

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

/** Bars of minutes from PR opened to the production smoke-test comment, oldest to newest. */
export function TimeToProdChart({ rows }: { rows: PrRow[] }) {
  const data = rows.filter((r) => r.toProdMin !== null).slice(0, 20).reverse();
  if (data.length === 0) return <p className="text-sm" style={{ color: "var(--color-text-muted)" }}>No PRs have reached production yet.</p>;
  const max = Math.max(...data.map((r) => r.toProdMin!), 1);
  const iw = W - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const slot = iw / data.length;
  const bw = Math.min(slot * 0.7, 28);
  const summary = `Bar chart of minutes from PR opened to live in production for the last ${data.length} PRs: ${data
    .map((r) => `#${r.pr} ${formatMinutes(r.toProdMin)}`)
    .join(", ")}.`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary} className="h-auto w-full">
      <line x1={PAD.l} x2={W - PAD.r} y1={PAD.t + ih} y2={PAD.t + ih} {...axis} />
      <line x1={PAD.l} x2={PAD.l} y1={PAD.t} y2={PAD.t + ih} {...axis} />
      <text x={PAD.l - 6} y={PAD.t + 10} textAnchor="end" {...tick}>{formatMinutes(max)}</text>
      <text x={PAD.l - 6} y={PAD.t + ih} textAnchor="end" {...tick}>0</text>
      {data.map((r, i) => {
        const h = (r.toProdMin! / max) * ih;
        const x = PAD.l + slot * i + (slot - bw) / 2;
        return (
          <g key={r.pr}>
            <rect x={x} y={PAD.t + ih - h} width={bw} height={Math.max(h, 1)} fill="var(--color-accent)" rx={2} />
            {(data.length <= 10 || i % 2 === 0) && (
              <text x={x + bw / 2} y={H - 8} textAnchor="middle" {...tick}>#{r.pr}</text>
            )}
          </g>
        );
      })}
    </svg>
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
  const max = Math.max(...data.map(([, w]) => w.clean + w.revised + w["needs-jake"]), 1);
  const iw = W - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const slot = iw / data.length;
  const bw = Math.min(slot * 0.7, 40);
  const summary = `Stacked bar chart of PRs opened per week by outcome: ${data
    .map(([k, w]) => `week of ${k}: ${w.clean} approved first try, ${w.revised} auto-revised, ${w["needs-jake"]} needs-jake`)
    .join("; ")}.`;
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary} className="h-auto w-full">
        <line x1={PAD.l} x2={W - PAD.r} y1={PAD.t + ih} y2={PAD.t + ih} {...axis} />
        <line x1={PAD.l} x2={PAD.l} y1={PAD.t} y2={PAD.t + ih} {...axis} />
        <text x={PAD.l - 6} y={PAD.t + 10} textAnchor="end" {...tick}>{max}</text>
        <text x={PAD.l - 6} y={PAD.t + ih} textAnchor="end" {...tick}>0</text>
        {data.map(([k, w], i) => {
          const x = PAD.l + slot * i + (slot - bw) / 2;
          let y = PAD.t + ih;
          return (
            <g key={k}>
              {CATEGORIES.map((c) => {
                const h = (w[c.key] / max) * ih;
                y -= h;
                return h > 0 ? <rect key={c.key} x={x} y={y} width={bw} height={h} fill={c.fill} stroke="var(--color-background)" /> : null;
              })}
              {(data.length <= 6 || i % 2 === 0) && (
                <text x={x + bw / 2} y={H - 8} textAnchor="middle" {...tick}>{k.slice(5)}</text>
              )}
            </g>
          );
        })}
      </svg>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs" style={{ color: "var(--color-text-muted)" }}>
        {CATEGORIES.map((c) => (
          <li key={c.key} className="flex items-center gap-1.5">
            <svg width="10" height="10" aria-hidden="true"><rect width="10" height="10" fill={c.fill} /></svg>
            {c.label}
          </li>
        ))}
      </ul>
    </>
  );
}
