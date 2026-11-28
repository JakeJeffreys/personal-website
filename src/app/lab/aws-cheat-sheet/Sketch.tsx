import type { CSSProperties } from "react";
import type { Diagram as DiagramData, Marker, Node } from "./diagrams";

// Deterministic jitter so server and client draw identical strokes.
function rng(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x6d2b79f5;
    return ((h ^ (h >>> 13)) >>> 0) / 4294967296 - 0.5;
  };
}
const n = (v: number) => Math.round(v * 10) / 10;
const color = (c: Marker = "ink") => `var(--wb-${c})`;

function wobbleLine(r: () => number, x1: number, y1: number, x2: number, y2: number) {
  const mx = (x1 + x2) / 2 + r() * 3;
  const my = (y1 + y2) / 2 + r() * 3;
  return `M${n(x1 + r())} ${n(y1 + r())}Q${n(mx)} ${n(my)} ${n(x2 + r())} ${n(y2 + r())}`;
}

function wobbleRect(seed: string, x: number, y: number, w: number, h: number) {
  const r = rng(seed);
  const p = [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x - 1, y + 1]];
  return p.slice(0, 4).map((a, i) => wobbleLine(r, a[0], a[1], p[i + 1][0], p[i + 1][1])).join("");
}

const center = (nd: Node) => ({ x: nd.x + nd.w / 2, y: nd.y + (nd.h ?? 26) / 2 });
// Point where the ray from a node's center toward (dx, dy) leaves its box.
function exit(nd: Node, dx: number, dy: number, pad = 3) {
  const c = center(nd);
  const t = Math.min((nd.w / 2 + pad) / (Math.abs(dx) || 1e-6), ((nd.h ?? 26) / 2 + pad) / (Math.abs(dy) || 1e-6));
  return { x: c.x + dx * t, y: c.y + dy * t };
}

export default function Sketch({ diagram, title, flow, id }: { diagram: DiagramData; title: string; flow: string; id: string }) {
  const byId = new Map(diagram.nodes.map((nd) => [nd.id, nd]));
  let step = 0;
  // Each stroke draws in after the previous one; reduced motion turns this off in CSS.
  const draw = (): { className: string; pathLength: number; style: CSSProperties } => ({
    className: "wb-draw",
    pathLength: 1,
    style: { animationDelay: `${step++ * 45}ms` },
  });
  return (
    <svg viewBox={`0 0 320 ${diagram.h}`} role="img" aria-labelledby={`${id}-t ${id}-d`} className="wb-hand block w-full" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8}>
      <title id={`${id}-t`}>{title}</title>
      <desc id={`${id}-d`}>{flow}</desc>
      {diagram.groups?.map((g) => (
        <g key={g.label} stroke={color(g.color ?? "blue")}>
          <path d={wobbleRect(`${id}${g.label}`, g.x, g.y, g.w, g.h)} strokeDasharray="5 4" strokeWidth={1.4} />
          <text x={g.x + 6} y={g.y + 13} fill={color(g.color ?? "blue")} stroke="none" fontSize={13}>
            {g.label}
          </text>
        </g>
      ))}
      {diagram.edges.map((e, i) => {
        const a = byId.get(e.from)!;
        const b = byId.get(e.to)!;
        const ca = center(a);
        const cb = center(b);
        const dx = cb.x - ca.x;
        const dy = cb.y - ca.y;
        const s = exit(a, dx, dy);
        const t = exit(b, -dx, -dy, 4);
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len;
        const uy = dy / len;
        const head = [0.45, -0.45]
          .map((rot) => `M${n(t.x)} ${n(t.y)}L${n(t.x - 7 * (ux * Math.cos(rot) - uy * Math.sin(rot)))} ${n(t.y - 7 * (uy * Math.cos(rot) + ux * Math.sin(rot)))}`)
          .join("");
        return (
          <g key={i} stroke={color(e.color)}>
            {/* Dashed edges skip the draw-in, which needs a solid dash pattern. */}
            {e.dashed ? <path d={wobbleLine(rng(`${id}e${i}`), s.x, s.y, t.x, t.y)} strokeDasharray="4 3" /> : <path d={wobbleLine(rng(`${id}e${i}`), s.x, s.y, t.x, t.y)} {...draw()} />}
            <path d={head} {...draw()} />
            {e.label && (
              <text x={(s.x + t.x) / 2 + (e.lx ?? 4)} y={(s.y + t.y) / 2 + (e.ly ?? -4)} fill={color(e.color)} stroke="none" fontSize={12}>
                {e.label}
              </text>
            )}
          </g>
        );
      })}
      {diagram.nodes.map((nd) => {
        const h = nd.h ?? 26;
        return (
          <g key={nd.id}>
            {!nd.text && <path d={wobbleRect(`${id}${nd.id}`, nd.x, nd.y, nd.w, h)} stroke={color(nd.color)} {...draw()} />}
            <text x={nd.text ? nd.x : nd.x + nd.w / 2} y={nd.y + h / 2 + 4.5} textAnchor={nd.text ? "start" : "middle"} fill="var(--wb-ink)" stroke="none" fontSize={15}>
              {nd.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
