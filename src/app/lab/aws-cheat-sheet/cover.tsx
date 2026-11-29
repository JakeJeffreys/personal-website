import "./cover.css";

export default function AwsCover() {
  return (
    <svg viewBox="0 0 160 80" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
      <rect width="160" height="80" fill="var(--aws-cover-bg)" />
      <path d="M0 20H160M0 40H160M0 60H160M40 0V80M80 0V80M120 0V80" stroke="var(--aws-cover-grid)" strokeWidth="1" />
      <g fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <rect x="10" y="26" width="32" height="28" rx="3" stroke="var(--aws-cover-blue)" />
        <rect x="64" y="12" width="32" height="24" rx="3" stroke="var(--aws-cover-orange)" />
        <rect x="64" y="46" width="32" height="24" rx="3" stroke="var(--aws-cover-orange)" />
        <rect x="118" y="26" width="32" height="28" rx="3" stroke="var(--aws-cover-green)" />
        <g className="aws-cover-arrow" stroke="var(--aws-cover-blue)">
          <path d="M44 36 L62 26 M56 25 L62 26 L60 32" />
          <path d="M44 44 L62 56 M60 50 L62 56 L56 57" />
        </g>
        <g className="aws-cover-arrow" stroke="var(--aws-cover-green)">
          <path d="M98 26 L116 36 M110 36 L116 36 L112 31" />
          <path d="M98 56 L116 46 M110 45 L116 46 L114 52" />
        </g>
      </g>
    </svg>
  );
}
