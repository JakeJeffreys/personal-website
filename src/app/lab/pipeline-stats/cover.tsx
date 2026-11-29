import "./cover.css";

const BARS = [18, 30, 24, 42, 36, 52, 46];

export default function PipelineStatsCover() {
  return (
    <svg viewBox="0 0 160 80" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
      <rect width="160" height="80" fill="var(--stats-cover-bg)" />
      <path d="M14 66 H146" stroke="var(--stats-cover-axis)" strokeWidth="1.5" />
      {BARS.map((h, i) => (
        <rect
          key={i}
          className="stats-cover-bar"
          x={20 + i * 18}
          y={66 - h}
          width="11"
          height={h}
          rx="2"
          fill={i === BARS.length - 1 ? "var(--stats-cover-hot)" : "var(--stats-cover-bar)"}
        />
      ))}
      <path d="M25 44 L43 34 L61 40 L79 22 L97 28 L115 14 L133 18" fill="none" stroke="var(--stats-cover-hot)" strokeWidth="1.5" strokeDasharray="3 3" />
    </svg>
  );
}
