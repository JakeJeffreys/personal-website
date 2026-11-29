import "./cover.css";

function Pips({ cx, cy, pts }: { cx: number; cy: number; pts: [number, number][] }) {
  return (
    <>
      {pts.map(([x, y], i) => (
        <circle key={i} cx={cx + x} cy={cy + y} r="2.6" fill="var(--dice-cover-face)" />
      ))}
    </>
  );
}

export default function DiceCover() {
  return (
    <svg viewBox="0 0 160 80" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
      <rect width="160" height="80" fill="var(--dice-cover-bg)" />
      <g className="dice-cover-die dice-cover-die-a" transform="rotate(-14 60 42)">
        <rect x="38" y="20" width="44" height="44" rx="8" fill="var(--dice-cover-die)" stroke="var(--dice-cover-ink)" strokeWidth="2" />
        <Pips cx={60} cy={42} pts={[[-12, -12], [0, 0], [12, 12], [-12, 12], [12, -12]]} />
      </g>
      <g className="dice-cover-die dice-cover-die-b" transform="rotate(12 112 40)">
        <rect x="94" y="22" width="36" height="36" rx="7" fill="var(--dice-cover-die)" stroke="var(--dice-cover-ink)" strokeWidth="2" />
        <Pips cx={112} cy={40} pts={[[-8, -8], [8, 8], [-8, 8], [8, -8]]} />
      </g>
    </svg>
  );
}
