import Link from "next/link";
import { Card, Label } from "@/components/ui";
import { covers, type Experiment } from "@/app/lab/experiments";

/** Deterministic hash so a slug always yields the same pattern. */
function seed(slug: string) {
  let h = 2166136261;
  for (const c of slug) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

function FallbackCover({ slug }: { slug: string }) {
  let s = seed(slug);
  const next = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  const tokens = ["var(--color-accent)", "var(--color-text-muted)", "var(--color-border)"];
  const shapes = Array.from({ length: 7 }, (_, i) => {
    const kind = Math.floor(next() * 3);
    const fill = tokens[Math.floor(next() * 3)];
    return { i, kind, fill, x: 10 + next() * 140, y: 8 + next() * 74, r: 6 + next() * 14, rot: next() * 90 };
  });
  return (
    <svg viewBox="0 0 160 80" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
      <rect width="160" height="80" fill="var(--color-surface)" />
      {shapes.map(({ i, kind, fill, x, y, r, rot }) => {
        return kind === 0 ? (
          <circle key={i} cx={x} cy={y} r={r} fill={fill} fillOpacity={0.4} />
        ) : kind === 1 ? (
          <rect key={i} x={x - r} y={y - r} width={r * 2} height={r * 2} fill={fill} fillOpacity={0.4} transform={`rotate(${rot} ${x} ${y})`} />
        ) : (
          <path key={i} d={`M${x - r} ${y + r} L${x} ${y - r} L${x + r} ${y + r} Z`} fill={fill} fillOpacity={0.4} />
        );
      })}
    </svg>
  );
}

/** One tile for /lab and the homepage: house-style frame, experiment-styled decorative cover on top. */
export default function LabTile({
  exp,
  headingLevel,
  showDate = true,
}: {
  exp: Experiment;
  headingLevel: "h2" | "h3";
  // The homepage leaves dates off so a quiet stretch doesn't read as an abandoned site.
  showDate?: boolean;
}) {
  const Heading = headingLevel;
  const Cover = covers[exp.slug];
  return (
    <Card interactive className="h-full">
      <Link href={`/lab/${exp.slug}`} data-lab-tile className="flex h-full flex-col">
        <div aria-hidden="true" className="aspect-[2/1] w-full overflow-hidden rounded-t-[var(--radius-card)] border-b border-[var(--color-border)]">
          {Cover ? <Cover /> : <FallbackCover slug={exp.slug} />}
        </div>
        <div className="flex flex-1 flex-col gap-3 p-6">
          <Heading className="text-lg font-semibold tracking-tight" style={{ color: "var(--color-text)" }}>
            {exp.title}
          </Heading>
          <p className="flex-1 text-sm leading-6" style={{ color: "var(--color-text-muted)" }}>
            {exp.blurb}
          </p>
          {showDate && (
            <time dateTime={exp.added}>
              <Label tone="dim">{exp.added.slice(0, 10)}</Label>
            </time>
          )}
        </div>
      </Link>
    </Card>
  );
}
