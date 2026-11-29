const W = 160;
const H = 40;

/** Tiny inline SVG line chart; the parent supplies the text alternative. */
export default function Chart({ data, color }: { data: number[]; color: string }) {
  const max = Math.max(1, ...data);
  const step = data.length > 1 ? W / (data.length - 1) : W;
  const pts = data.map((v, i) => `${(i * step).toFixed(1)},${(H - 2 - (v / max) * (H - 4)).toFixed(1)}`);
  const line = pts.join(" ");
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      className="h-10 w-full"
    >
      <line x1="0" y1={H - 1} x2={W} y2={H - 1} stroke="var(--color-border)" strokeWidth="1" />
      {data.length > 1 && (
        <>
          <polygon points={`0,${H} ${line} ${W},${H}`} fill={color} opacity="0.12" />
          <polyline
            points={line}
            fill="none"
            stroke={color}
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
          />
        </>
      )}
    </svg>
  );
}
