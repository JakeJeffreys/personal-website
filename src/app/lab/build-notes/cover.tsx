import "./cover.css";

export default function BuildNotesCover() {
  return (
    <svg viewBox="0 0 160 80" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
      <rect width="160" height="80" fill="var(--log-cover-bg)" />
      <path d="M0 16H160M0 30H160M0 44H160M0 58H160M0 72H160" stroke="var(--log-cover-rule)" strokeWidth="1" />
      <path d="M14 12 L14 80" stroke="var(--log-cover-red)" strokeWidth="1" />
      <g stroke="var(--log-cover-ink)" strokeWidth="2" strokeLinecap="round" opacity="0.75">
        <path d="M22 13 H62 M22 27 H48 M22 41 H58 M22 55 H40" />
      </g>
      <g transform="translate(116 40)">
        <circle r="26" fill="none" stroke="var(--log-cover-ink)" strokeWidth="2" />
        <path d="M0 -30 V-22 M0 22 V30 M-30 0 H-22 M22 0 H30" stroke="var(--log-cover-ink)" strokeWidth="2" />
        <g className="log-cover-needle">
          <path d="M0 -20 L5 0 L0 20 L-5 0 Z" fill="var(--log-cover-red)" transform="rotate(35)" />
        </g>
        <circle r="2" fill="var(--log-cover-ink)" />
      </g>
    </svg>
  );
}
