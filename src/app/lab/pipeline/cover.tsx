import "./cover.css";

export default function PipelineCover() {
  return (
    <svg viewBox="0 0 160 80" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
      <rect width="160" height="80" fill="var(--pipe-cover-bg)" />
      <path d="M20 40 H140" stroke="var(--pipe-cover-line)" strokeWidth="2" strokeDasharray="4 3" />
      {[20, 56, 92, 128].map((x, i) => (
        <rect
          key={x}
          x={x - 11}
          y="29"
          width="22"
          height="22"
          rx="5"
          fill="var(--pipe-cover-node)"
          stroke={i === 3 ? "var(--pipe-cover-done)" : "var(--pipe-cover-line)"}
          strokeWidth="2"
        />
      ))}
      <path d="M122 40 L127 45 L135 35" fill="none" stroke="var(--pipe-cover-done)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle className="pipe-cover-pulse" cx="34" cy="40" r="3.5" fill="var(--pipe-cover-line)" />
    </svg>
  );
}
