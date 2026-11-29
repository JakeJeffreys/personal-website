import { zones } from "./stages";

// Zones are listed loosest to strictest, so bar length doubles as strictness.
export default function ZoneLadder() {
  return (
    <ol className="space-y-3" aria-label="Merge gate zones, loosest to strictest">
      {zones.map((z, i) => {
        const last = i === zones.length - 1;
        return (
          <li key={z.name}>
            <div
              className="h-2 rounded-full"
              aria-hidden="true"
              style={{
                width: `${((i + 1) / zones.length) * 100}%`,
                backgroundColor: last ? "var(--color-accent-ink)" : "var(--color-border)",
              }}
            />
            <p className="mt-1 text-sm leading-6" style={{ color: "var(--color-text-muted)" }}>
              <span className="font-mono text-xs uppercase tracking-[0.14em]" style={{ color: "var(--color-text)" }}>
                {z.name}
              </span>{" "}
              {z.rule}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
