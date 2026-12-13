// Turns a holdout acceptance run into the `acceptance` commit status and a PR comment.
// Usage: node acceptance-report.mjs <holdout-dir> <run-url> <comment.md>
// Reads <dir>/issue.txt and, when the tests ran, <dir>/results.json (Playwright's JSON reporter).
// Prints {"state": "success" | "failure" | "error", "description": "..."}.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [dir, runUrl, commentFile] = process.argv.slice(2);
const issue = readFileSync(join(dir, "issue.txt"), "utf8").trim();
const resultsFile = join(dir, "results.json");

const clean = (s) => s.replace(/\x1b\[[0-9;]*m/g, "").trim();
const cell = (s) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");

const out = ["<!-- acceptance-result -->"];
let state;
let description;

if (!existsSync(resultsFile)) {
  state = "error";
  description = `No holdout tests on #${issue}`;
  out.push(
    "### ⏭️ Holdout acceptance: no tests",
    "",
    `Issue #${issue} has no holdout tests, so this PR can't auto-merge. ` +
      `Write them with \`gh workflow run acceptance-agent.yml -f issue=${issue}\`, then re-run CI.`
  );
} else {
  const report = JSON.parse(readFileSync(resultsFile, "utf8"));
  const specs = [];
  const walk = (suite) => {
    for (const spec of suite.specs ?? []) specs.push(spec);
    for (const child of suite.suites ?? []) walk(child);
  };
  for (const suite of report.suites ?? []) walk(suite);

  // A test retried into a pass ("flaky") still counts as a pass.
  const passed = (t) => t.status === "expected" || t.status === "flaky";
  const failures = [];
  const rows = specs.map((spec) => {
    const byProject = Object.fromEntries(spec.tests.map((t) => [t.projectName, t]));
    for (const t of spec.tests) {
      if (passed(t) || t.status === "skipped") continue;
      const err = t.results.map((r) => r.error?.message).find(Boolean) ?? "No error message";
      failures.push({ title: spec.title, project: t.projectName, err: clean(err).split("\n").slice(0, 6).join("\n") });
    }
    const mark = (p) => (!byProject[p] ? "–" : byProject[p].status === "skipped" ? "⏭️" : passed(byProject[p]) ? "✅" : "❌");
    return `| ${cell(spec.title)} | ${mark("mobile")} | ${mark("desktop")} |`;
  });
  const loadErrors = (report.errors ?? []).map((e) => clean(e.message ?? String(e)));
  const okSpecs = specs.filter((s) => s.tests.every((t) => passed(t) || t.status === "skipped")).length;

  if (loadErrors.length || specs.length === 0) {
    state = "error";
    description = "The holdout tests didn't load";
    out.push("### ⚠️ Holdout acceptance: tests didn't load", "", "```", ...loadErrors.slice(0, 3), "```");
  } else {
    state = failures.length ? "failure" : "success";
    description = `${okSpecs} of ${specs.length} holdout criteria passed at 390px and 1280px`;
    out.push(`### ${failures.length ? "❌" : "✅"} Holdout acceptance: ${okSpecs} of ${specs.length} passed`);
  }
  out.push(
    "",
    `Written from #${issue} before the build. The build agent never saw them.`,
    "",
    "| Criterion | 390px | 1280px |",
    "|---|---|---|",
    ...rows
  );
  if (failures.length) {
    out.push("", "<details><summary>Failures</summary>", "");
    for (const f of failures) out.push(`**${f.title}** (${f.project})`, "", "```", f.err, "```", "");
    out.push("</details>");
  }
}

out.push(
  "",
  `<sub>Required for auto-merge. If a test is wrong rather than the code, edit it in the holdout comment on #${issue} and re-run CI. [Run](${runUrl})</sub>`
);
writeFileSync(commentFile, out.join("\n") + "\n");
console.log(JSON.stringify({ state, description: description.slice(0, 140) }));
