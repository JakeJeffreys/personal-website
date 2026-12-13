import "./cover.css";

// Rows of run dots, like the workflow panel: mostly green, one red, one running.
const ROWS = ["ppppppfp", "pppppppp", "ppfpppppr", "pppppp"];

export default function ControlRoomCover() {
  return (
    <svg viewBox="0 0 160 80" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
      <rect width="160" height="80" fill="var(--cr-cover-bg)" />
      {ROWS.map((row, y) => (
        <g key={y}>
          <rect x="16" y={15 + y * 15} width="28" height="5" rx="2" fill="var(--cr-cover-label)" />
          {[...row].map((c, x) => (
            <circle
              key={x}
              className={c === "r" ? "cr-cover-running" : undefined}
              cx={56 + x * 11}
              cy={17.5 + y * 15}
              r="3.5"
              fill={c === "p" ? "var(--cr-cover-pass)" : c === "f" ? "var(--cr-cover-fail)" : "var(--cr-cover-run)"}
            />
          ))}
        </g>
      ))}
    </svg>
  );
}
