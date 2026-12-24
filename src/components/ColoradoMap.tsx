"use client";

import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

// Peaks are [x, y, size] in the 300x220 viewBox, roughly projected from each range's real position.
const RANGES: { name: string; peaks: [number, number, number][] }[] = [
  { name: "Park Range", peaks: [[104, 50, 8], [113, 55, 6]] },
  { name: "Flat Tops", peaks: [[84, 74, 6]] },
  { name: "Front Range", peaks: [[141, 62, 8], [150, 69, 6], [143, 86, 8], [152, 92, 6]] },
  { name: "Pikes Peak", peaks: [[166, 118, 7]] },
  { name: "Elk Mountains", peaks: [[94, 108, 7]] },
  { name: "Sawatch Range", peaks: [[113, 100, 8], [122, 109, 9], [115, 122, 7]] },
  { name: "Sangre de Cristo", peaks: [[151, 141, 7], [158, 153, 6]] },
  { name: "San Juan Mountains", peaks: [[72, 152, 8], [84, 157, 9], [77, 168, 6], [96, 163, 6]] },
];

/** Colorado outline with a pin on Denver. Inline SVG, themed via CSS custom properties. */
export default function ColoradoMap({ className }: { className?: string }) {
  const reduceMotion = useReducedMotion();
  const fade = { duration: reduceMotion ? 0 : 0.25 };
  return (
    <motion.svg
      initial={reduceMotion ? false : "hidden"}
      whileInView="visible"
      viewport={{ once: true, amount: 0.5 }}
      viewBox="0 0 300 220"
      className={cn("h-[220px] w-[300px] lg:h-[264px] lg:w-[360px]", className)}
      role="img"
      aria-label="Map of Colorado with Denver marked"
    >
      <motion.rect
        x="22"
        y="34"
        width="256"
        height="156"
        rx="4"
        fill="var(--color-surface)"
        stroke="var(--color-border)"
        strokeWidth="1.5"
        variants={{ hidden: { opacity: 0 }, visible: { opacity: 1 } }}
        transition={fade}
      />

      {/* Transparent fill so hovering inside a peak, not just its stroke, shows the range's tooltip */}
      <motion.g
        fill="transparent"
        stroke="var(--color-text-muted)"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        variants={{ hidden: { opacity: 0 }, visible: { opacity: 1 } }}
        transition={{ ...fade, delay: reduceMotion ? 0 : 0.05 }}
      >
        {RANGES.map(({ name, peaks }) => (
          <g key={name}>
            <title>{name}</title>
            {peaks.map(([x, y, s]) => (
              <path key={`${x}-${y}`} d={`M${x - s} ${y} L${x} ${y - s * 1.2} L${x + s} ${y}`} />
            ))}
          </g>
        ))}
      </motion.g>

      {/* Denver pin */}
      <motion.g
        variants={{ hidden: { opacity: 0, y: -6 }, visible: { opacity: 1, y: 0 } }}
        transition={{ ...fade, delay: reduceMotion ? 0 : 0.1 }}
      >
        <circle cx="170" cy="83" r="12" fill="var(--color-accent-glow)" />
        <circle cx="170" cy="83" r="5" fill="var(--color-accent)" stroke="var(--color-surface)" strokeWidth="1.5" />
        <text
          x="186"
          y="87"
          style={{ fontFamily: "var(--font-mono)", fontSize: "11px" }}
          fill="var(--color-accent-ink)"
        >
          Denver
        </text>
      </motion.g>

      <text
        x="24"
        y="208"
        style={{ fontFamily: "var(--font-mono)", fontSize: "8px", letterSpacing: "0.1em" }}
        fill="var(--color-text-dim)"
      >
        5,280 FT · 39.74°N 104.99°W
      </text>
    </motion.svg>
  );
}
