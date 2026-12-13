// Applies the retro agent's CLAUDE.md edits and writes the PR body.
// Usage: node retro-apply.mjs <result.json> <prs-json-array> <CLAUDE.md> <body.md>
// An edit whose `find` text is missing or appears more than once is skipped and listed, never guessed at.
import { readFileSync, writeFileSync } from "node:fs";

const [resultFile, prsJson, target, bodyFile] = process.argv.slice(2);
const { summary, edits, ideas } = JSON.parse(readFileSync(resultFile, "utf8"));
const prs = JSON.parse(prsJson);
let text = readFileSync(target, "utf8");

const applied = [];
const skipped = [];
for (const e of edits) {
  const count = e.find ? text.split(e.find).length - 1 : 0;
  if (count !== 1 || e.find === e.replace) {
    skipped.push({ ...e, reason: count === 0 ? "text not found" : count > 1 ? "text not unique" : "no change" });
    continue;
  }
  text = text.replace(e.find, () => e.replace);
  applied.push(e);
}
writeFileSync(target, text);

const out = [
  `Retro over ${prs.map((n) => `#${n}`).join(", ")}.`,
  "",
  summary,
  "",
  "### Proposed CLAUDE.md changes",
  "",
  ...(applied.length ? applied.map((e) => `- ${e.why}`) : ["None this time."]),
];
if (skipped.length) {
  out.push("", "### Edits that couldn't be applied", "", ...skipped.map((e) => `- ${e.why} (${e.reason})`));
}
if (ideas.length) out.push("", "### Ideas outside CLAUDE.md", "", ...ideas.map((i) => `- ${i}`));
out.push("", "<sub>Opened by the retro agent. CLAUDE.md never auto-merges.</sub>");
writeFileSync(bodyFile, out.join("\n") + "\n");
