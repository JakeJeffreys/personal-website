import "./cover.css";

// Delays double each retry until they hit the cap.
const HEIGHTS = [4, 8, 16, 32, 40, 40];
const BASE = 64;
const CAP = BASE - 40;

export default function BackoffCover() {
  return (
    <svg viewBox="0 0 160 80" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
      <rect width="160" height="80" fill="var(--backoff-cover-bg)" />
      <path d={`M24 ${BASE} H136`} stroke="var(--backoff-cover-base)" strokeWidth="2" strokeLinecap="round" />
      {HEIGHTS.map((h, i) => (
        <rect
          key={i}
          className="backoff-cover-bar"
          x={30 + i * 17}
          y={BASE - h}
          width="11"
          height={h}
          rx="2"
          fill="var(--backoff-cover-bar)"
        />
      ))}
      <path
        d={`M24 ${CAP - 4} H136`}
        stroke="var(--backoff-cover-cap)"
        strokeWidth="1.5"
        strokeDasharray="4 3"
        strokeLinecap="round"
      />
    </svg>
  );
}
