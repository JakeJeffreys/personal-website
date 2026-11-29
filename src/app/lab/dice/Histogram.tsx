// Counts of past totals as bars, with the expected distribution as a line.
export default function Histogram({
  min,
  counts,
  expected,
  rolls,
}: {
  min: number;
  counts: number[];
  expected: number[];
  rolls: number;
}) {
  const W = 300;
  const H = 90;
  const bins = expected.length;
  const bw = W / bins;
  const scale = Math.max(rolls, 1);
  const top = Math.max(1, ...counts, ...expected.map((p) => p * scale));
  const y = (v: number) => H - (v / top) * H;
  const line = expected.map((p, i) => `${(i + 0.5) * bw},${y(p * scale)}`).join(" ");

  let best = 0;
  counts.forEach((c, i) => {
    if (c > counts[best]) best = i;
  });
  let likely = 0;
  expected.forEach((p, i) => {
    if (p > expected[likely]) likely = i;
  });
  const text =
    rolls === 0
      ? `No rolls yet. The most likely total is ${min + likely}.`
      : `${rolls} ${rolls === 1 ? "roll" : "rolls"}. Most common total so far: ${min + best}, seen ${counts[best]} ${counts[best] === 1 ? "time" : "times"}. Most likely total: ${min + likely}.`;

  return (
    <figure className="m-0">
      <svg
        viewBox={`0 0 ${W} ${H + 14}`}
        role="img"
        aria-label={text}
        className="h-auto w-full"
        style={{ maxWidth: 420 }}
      >
        <line x1="0" x2={W} y1={H} y2={H} stroke="var(--color-border)" />
        {counts.map((c, i) => (
          <rect
            key={i}
            x={i * bw + 0.5}
            y={y(c)}
            width={Math.max(bw - 1, 0.5)}
            height={H - y(c)}
            fill="var(--color-text-muted)"
          />
        ))}
        <polyline points={line} fill="none" stroke="var(--color-accent-ink)" strokeWidth="1.5" />
        <text x="0" y={H + 11} fontSize="9" fill="var(--color-text-muted)" className="font-mono">
          {min}
        </text>
        <text x={W} y={H + 11} fontSize="9" textAnchor="end" fill="var(--color-text-muted)" className="font-mono">
          {min + bins - 1}
        </text>
      </svg>
      <figcaption className="mt-2 text-xs" style={{ color: "var(--color-text-muted)" }}>
        Bars: your totals. Line: expected. {text}
      </figcaption>
    </figure>
  );
}
