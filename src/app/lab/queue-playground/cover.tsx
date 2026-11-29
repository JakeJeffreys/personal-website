import "./cover.css";

export default function QueueCover() {
  return (
    <svg viewBox="0 0 160 80" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
      <rect width="160" height="80" fill="var(--queue-cover-bg)" />
      <g stroke="var(--queue-cover-line)" strokeWidth="2" fill="none" strokeLinecap="round">
        <path d="M10 22 L52 38" />
        <path d="M10 40 L52 40" />
        <path d="M10 58 L52 42" />
        <rect x="56" y="28" width="58" height="24" rx="4" />
        <path d="M118 40 L150 40 M144 35 L150 40 L144 45" />
        <path d="M85 52 L85 66" strokeDasharray="3 3" stroke="var(--queue-cover-dead)" />
      </g>
      <rect x="72" y="66" width="26" height="8" rx="2" fill="none" stroke="var(--queue-cover-dead)" strokeWidth="2" />
      {[0, 1, 2].map((i) => (
        <circle key={i} className="queue-cover-dot" cx={22 + i * 3} cy={26 + i * 14} r="4" fill="var(--queue-cover-dot)" />
      ))}
      {[0, 1, 2].map((i) => (
        <circle key={i} className="queue-cover-dot" cx={66 + i * 16} cy="40" r="5" fill="var(--queue-cover-dot)" />
      ))}
    </svg>
  );
}
