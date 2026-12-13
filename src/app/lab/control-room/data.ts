const REPO = "JakeJeffreys/personal-website";
const API = `https://api.github.com/repos/${REPO}`;
// Unauthenticated GitHub allows 60 calls an hour: 4 calls plus 2 per open agent PR (max 4), every 5 minutes at most.
export const REVALIDATE = 300;

export type Kind = "agent" | "check" | "ship";
export type Outcome = "pass" | "fail" | "running" | "cancelled";
export type Signal = Outcome | "pending";
export type StageId = "queue" | "spec" | "build" | "checks" | "review" | "gate" | "shipping";

export type BoardCard = {
  label: string;
  title: string;
  href: string;
  stage: StageId;
  status: string;
  since: string;
  ci?: Signal;
  holdout?: Signal;
  review?: Signal;
  needsYou: boolean;
};
export type RunDot = { outcome: Outcome; href: string; at: string; title: string };
export type WorkflowRow = { name: string; kind: Kind; runs: RunDot[]; passed: number; finished: number };
export type FeedItem = { at: string; outcome: Outcome; text: string; href: string };
export type Attention = { text: string; href: string; action: string };
export type ControlRoom = {
  cards: BoardCard[];
  workflows: WorkflowRow[];
  feed: FeedItem[];
  attention: Attention[];
  running: number;
  passed: number;
  finished: number;
  lastDeploy: { at: string; sha: string } | null;
  prodCheck: Outcome | null;
  fetchedAt: string;
};

// Pipeline order. Workflows with no runs in the window still show, so a new one is visible from day one.
export const WORKFLOWS: { name: string; kind: Kind }[] = [
  { name: "Spec agent", kind: "agent" },
  { name: "Acceptance agent", kind: "agent" },
  { name: "Build agent", kind: "agent" },
  { name: "CI", kind: "check" },
  { name: "Review agent", kind: "agent" },
  { name: "Merge gate", kind: "check" },
  { name: "Conflict check", kind: "check" },
  { name: "Preview to issue", kind: "ship" },
  { name: "Production check", kind: "ship" },
  { name: "Rollback", kind: "ship" },
  { name: "Retro agent", kind: "agent" },
];

type Label = { name: string };
type Run = {
  name: string;
  display_title: string;
  status: string;
  conclusion: string | null;
  head_branch: string;
  head_sha: string;
  html_url: string;
  created_at: string;
};
type Issue = { number: number; title: string; html_url: string; labels: Label[]; created_at: string; pull_request?: unknown };
type Pull = {
  number: number;
  title: string;
  html_url: string;
  state: string;
  created_at: string;
  merged_at: string | null;
  head: { ref: string; sha: string };
  labels: Label[];
};
type Deployment = { sha: string; created_at: string };
type Review = { user: { login: string } | null; body: string };
type CombinedStatus = { statuses: { context: string; state: string }[] };

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    next: { revalidate: REVALIDATE },
    headers: { Accept: "application/vnd.github+json" },
  });
  if (!res.ok) throw new Error(`GitHub ${path} failed: ${res.status}`);
  return res.json();
}

/** Skipped and neutral runs did nothing, so they're left out entirely. */
function outcomeOf(r: Run): Outcome | null {
  if (r.status !== "completed") return "running";
  if (r.conclusion === "success") return "pass";
  if (r.conclusion === "cancelled") return "cancelled";
  if (r.conclusion === "skipped" || r.conclusion === "neutral") return null;
  return "fail";
}

const VERB: Record<Outcome, string> = { pass: "passed", fail: "failed", running: "running", cancelled: "cancelled" };
const names = (labels: Label[]) => labels.map((l) => l.name);
const issueOf = (ref: string) => Number(ref.replace(/^agent\/issue-/, "")) || null;
// Some workflows title every run with their own name; the branch says more then.
const subjectOf = (r: Run) => (r.display_title !== r.name ? r.display_title : r.head_branch !== "main" ? r.head_branch : "");

export async function getControlRoom(): Promise<ControlRoom | null> {
  try {
    const [{ workflow_runs: all }, issues, pulls, deploys] = await Promise.all([
      get<{ workflow_runs: Run[] }>("/actions/runs?per_page=100"),
      get<Issue[]>("/issues?state=open&per_page=100"),
      get<Pull[]>("/pulls?state=all&sort=created&direction=desc&per_page=30"),
      get<Deployment[]>("/deployments?environment=Production&per_page=20"),
    ]);
    const runs = all.flatMap((r) => {
      const outcome = outcomeOf(r);
      return outcome ? [{ ...r, outcome }] : [];
    });

    // Board: open agent PRs first, then issues that don't have one yet.
    const agentPulls = pulls.filter((p) => p.head.ref.startsWith("agent/issue-"));
    const open = agentPulls.filter((p) => p.state === "open").slice(0, 4);
    const details = await Promise.all(
      open.map((p) =>
        Promise.all([
          get<CombinedStatus>(`/commits/${p.head.sha}/status`).catch(() => null),
          get<Review[]>(`/pulls/${p.number}/reviews?per_page=100`).catch(() => []),
        ])
      )
    );
    const placed = new Set<number>();
    const cards: BoardCard[] = open.map((p, i) => {
      const [status, reviews] = details[i];
      const labels = names(p.labels);
      const ciRun = runs.find((r) => r.name === "CI" && r.head_sha === p.head.sha);
      const ci: Signal = ciRun?.outcome ?? "pending";
      const acceptance = status?.statuses.find((s) => s.context === "acceptance")?.state;
      const holdout: Signal =
        acceptance === "success" ? "pass" : acceptance === "failure" || acceptance === "error" ? "fail" : "pending";
      const verdict = reviews
        .filter((r) => r.user?.login === "github-actions[bot]")
        .map((r) => r.body.match(/verdict=([a-z_]+) sha=([0-9a-f]+)/))
        .filter((m): m is RegExpMatchArray => !!m && p.head.sha.startsWith(m[2]))
        .pop()?.[1];
      const review: Signal = verdict === "approve" ? "pass" : verdict ? "fail" : "pending";

      const [stage, text]: [StageId, string] = labels.includes("needs-jake")
        ? ["gate", "needs your call"]
        : labels.includes("would-merge")
          ? ["gate", "cleared to merge"]
          : ci === "pending" || ci === "running"
            ? ["checks", "CI running"]
            : ci !== "pass"
              ? ["build", "fixing CI"]
              : review === "fail"
                ? ["build", "revising after review"]
                : review === "pass"
                  ? ["gate", "at the merge gate"]
                  : ["review", "in review"];
      const issue = issueOf(p.head.ref);
      if (issue) placed.add(issue);
      return {
        label: `#${p.number}`,
        title: p.title,
        href: p.html_url,
        stage,
        status: text,
        since: p.created_at,
        ci,
        holdout,
        review,
        needsYou: labels.includes("needs-jake"),
      };
    });

    const openIssues = new Map(issues.filter((i) => !i.pull_request).map((i) => [i.number, i]));
    const dayAgo = Date.now() - 24 * 3600 * 1000;
    for (const p of agentPulls) {
      const issue = issueOf(p.head.ref);
      if (!p.merged_at || !issue || placed.has(issue) || !openIssues.has(issue)) continue;
      if (Date.parse(p.merged_at) < dayAgo) continue;
      placed.add(issue);
      cards.push({ label: `#${p.number}`, title: p.title, href: p.html_url, stage: "shipping", status: "production check", since: p.merged_at, needsYou: false });
    }
    for (const i of openIssues.values()) {
      if (placed.has(i.number)) continue;
      const labels = names(i.labels);
      const [stage, text]: [StageId, string] | [null, null] = labels.includes("needs-jake")
        ? ["build", "build stopped, needs you"]
        : labels.includes("build")
          ? ["build", "being built"]
          : labels.includes("idea")
            ? ["spec", "being specced"]
            : i.title.startsWith("[feature]")
              ? ["queue", "waiting for the build label"]
              : [null, null];
      if (!stage) continue;
      cards.push({ label: `#${i.number}`, title: i.title.replace(/^\[feature\]\s*/, ""), href: i.html_url, stage, status: text, since: i.created_at, needsYou: labels.includes("needs-jake") });
    }

    const workflows: WorkflowRow[] = WORKFLOWS.map((w) => {
      const mine = runs.filter((r) => r.name === w.name);
      const recent = mine.slice(0, 12).reverse();
      const finished = mine.filter((r) => r.outcome === "pass" || r.outcome === "fail");
      return {
        ...w,
        runs: recent.map((r) => ({
          outcome: r.outcome,
          href: r.html_url,
          at: r.created_at,
          title: `${VERB[r.outcome]}${subjectOf(r) ? `: ${subjectOf(r)}` : ""}`,
        })),
        passed: finished.filter((r) => r.outcome === "pass").length,
        finished: finished.length,
      };
    });

    // Needs you: decisions waiting on Jake, and any workflow whose latest finished run in the last week failed.
    const attention: Attention[] = cards
      .filter((c) => c.needsYou)
      .map((c) => ({ text: `${c.label} ${c.title}: ${c.status}`, href: c.href, action: "decide" }));
    const weekAgo = Date.now() - 7 * 24 * 3600 * 1000;
    for (const w of WORKFLOWS) {
      const last = runs.find((r) => r.name === w.name && r.outcome !== "running" && r.outcome !== "cancelled");
      if (last?.outcome === "fail" && Date.parse(last.created_at) > weekAgo) {
        attention.push({ text: `${w.name} failed${subjectOf(last) ? ` on ${subjectOf(last)}` : ""}`, href: last.html_url, action: "view run" });
      }
    }

    const feed: FeedItem[] = [
      ...runs.slice(0, 20).map((r) => ({
        at: r.created_at,
        outcome: r.outcome,
        text: `${r.name} ${VERB[r.outcome]}${subjectOf(r) ? ` · ${subjectOf(r)}` : ""}`,
        href: r.html_url,
      })),
      ...pulls
        .filter((p) => p.merged_at)
        .slice(0, 10)
        .map((p) => ({ at: p.merged_at!, outcome: "pass" as const, text: `Merged #${p.number} · ${p.title}`, href: p.html_url })),
    ]
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, 15);

    const finished = runs.slice(0, 50).filter((r) => r.outcome === "pass" || r.outcome === "fail");
    const prod = runs.find((r) => r.name === "Production check" && r.outcome !== "running");
    return {
      cards,
      workflows,
      feed,
      attention,
      running: runs.filter((r) => r.outcome === "running").length,
      passed: finished.filter((r) => r.outcome === "pass").length,
      finished: finished.length,
      lastDeploy: deploys[0] ? { at: deploys[0].created_at, sha: deploys[0].sha.slice(0, 7) } : null,
      prodCheck: prod?.outcome ?? null,
      fetchedAt: new Date().toISOString(),
    };
  } catch (error) {
    console.error("Failed to load the control room:", error);
    return null;
  }
}
