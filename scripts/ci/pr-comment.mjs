// Builds the sticky CI comment. Usage: node pr-comment.mjs <ci-dir> <image-base-url> <checks-result> <run-url>
import { existsSync, readdirSync, readFileSync } from "node:fs";

const [dir, imageBase, result, runUrl] = process.argv.slice(2);
const MARKER = "<!-- ci-report -->";
const out = [MARKER];

out.push(result === "success" ? "### ✅ CI passed" : `### ❌ CI ${result}`);
out.push(`[Run logs and artifacts](${runUrl})`);

const scoresPath = `${dir}/lighthouse/scores.json`;
if (existsSync(scoresPath)) {
  const scores = JSON.parse(readFileSync(scoresPath, "utf8"));
  out.push("", "#### Lighthouse (median of 3)", "", "| Page | Perf | A11y | SEO | Best practices |", "|---|---|---|---|---|");
  for (const [path, s] of Object.entries(scores)) {
    out.push(`| \`${path}\` | ${s.performance} | ${s.accessibility} | ${s.seo} | ${s["best-practices"]} |`);
  }
}

const shotsDir = `${dir}/screenshots`;
const shots = existsSync(shotsDir) ? readdirSync(shotsDir).filter((f) => f.endsWith(".png")).sort() : [];
if (shots.length) {
  out.push("", "#### Screenshots of changed pages");
  const pages = [...new Set(shots.map((f) => f.replace(/^(mobile|desktop)-/, "")))];
  for (const page of pages) {
    const label = page.replace(/\.png$/, "");
    out.push("", `**${label}**`, "");
    // Desktop gets the full comment width; mobile is collapsed so it doesn't squeeze desktop into a half column.
    if (shots.includes(`desktop-${page}`)) {
      out.push(`<img src="${imageBase}/desktop-${page}" width="100%" alt="${label} at 1280px">`);
    }
    if (shots.includes(`mobile-${page}`)) {
      out.push(
        "",
        "<details><summary>Mobile (390px)</summary>",
        "",
        `<img src="${imageBase}/mobile-${page}" width="300" alt="${label} at 390px">`,
        "",
        "</details>",
      );
    }
  }
} else {
  out.push("", "_No page changes detected, so no screenshots._");
}

process.stdout.write(out.join("\n") + "\n");
