const REPO = "JakeJeffreys/personal-website";
const API = `https://api.github.com/repos/${REPO}`;
// Unauthenticated GitHub allows 60 calls an hour. Live state: 2 calls plus one per open agent PR, every 10 minutes.
// Plus 1 call for recent workflow runs every 10 minutes, and history (deploys and the last run): 4 to 12 calls, hourly.
const REVALIDATE = 600;
const HISTORY = 3600;

export type StageId = "spec" | "build" | "inspect" | "review" | "gate" | "deploy" | "prod";

export type Item = { label: string; title: string; href: string; stage: StageId; status: string };
export type Delivery = { label: string; title: string; href: string; merged: string };
export type Segment = { kind: "agent" | "check" | "wait" | "ship"; label: string; minutes: number };
export type Run = { label: string; href: string; segments: Segment[]; minutes: number };
/** Running total of production deploys at the end of each week, oldest first. Only ever climbs, so quiet weeks read as a plateau. */
export type Deploys = { cumulative: number[]; total: number; since: string };
export type Outcome = "pass" | "fail" | "running" | "cancelled";
export type Runs = {
  recent: { outcome: Outcome; title: string }[];
  running: number;
  passed: number;
  finished: number;
  failing: { name: string; subject: string; href: string }[];
};
export type FactoryState = {
  items: Item[];
  lastDelivery: Delivery | null;
  shipped: number;
  lastRun: Run | null;
  deploys: Deploys | null;
  runs: Runs | null;
  fetchedAt: string;
};

type Label = { name: string };
type Issue = { number: number; title: string; html_url: string; labels: Label[]; pull_request?: unknown };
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
type CheckRuns = { check_runs: { status: string; conclusion: string | null }[] };
type IssueEvent = { event: string; created_at: string; label?: { name: string } };
type Review = { user: { login: string } | null; body: string; submitted_at: string };
type Comment = { body: string; created_at: string };
type Deployment = { created_at: string };
type WorkflowRun = {
  name: string;
  display_title: string;
  status: string;
  conclusion: string | null;
  head_branch: string;
  html_url: string;
  created_at: string;
};

async function get<T>(path: string, revalidate = REVALIDATE): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    next: { revalidate },
    headers: { Accept: "application/vnd.github+json" },
  });
  if (!res.ok) throw new Error(`GitHub ${path} failed: ${res.status}`);
  return res.json();
}

const names = (labels: Label[]) => labels.map((l) => l.name);
const issueOf = (p: Pull) => Number(p.head.ref.replace(/^agent\/issue-/, "")) || null;

const minutesBetween = (from: string, to: string) => (new Date(to).getTime() - new Date(from).getTime()) / 60000;

/** Where the time went on one merged agent PR: build label → PR → approved → merged → live. Null if a step is missing. */
async function getRun(p: Pull): Promise<Run | null> {
  const issue = issueOf(p);
  if (!issue || !p.merged_at) return null;
  const [events, reviews, comments] = await Promise.all([
    get<IssueEvent[]>(`/issues/${issue}/events?per_page=100`, HISTORY),
    get<Review[]>(`/pulls/${p.number}/reviews?per_page=100`, HISTORY),
    get<Comment[]>(`/issues/${p.number}/comments?per_page=100`, HISTORY),
  ]);
  const labeled = events
    .filter((e) => e.event === "labeled" && e.label?.name === "build" && e.created_at <= p.created_at)
    .pop()?.created_at;
  const approved = reviews
    .filter((r) => r.user?.login === "github-actions[bot]" && /verdict=approve\b/.test(r.body) && r.submitted_at <= p.merged_at!)
    .pop()?.submitted_at;
  const live = comments.find((c) => c.body.includes("Live and smoke-tested") && c.created_at >= p.merged_at!)?.created_at;
  if (!labeled || !approved || !live) return null;

  const segments: Segment[] = [
    { kind: "agent", label: "building", minutes: minutesBetween(labeled, p.created_at) },
    { kind: "check", label: "tests and review", minutes: minutesBetween(p.created_at, approved) },
    { kind: "wait", label: "waiting for me", minutes: minutesBetween(approved, p.merged_at) },
    { kind: "ship", label: "shipping", minutes: minutesBetween(p.merged_at, live) },
  ];
  return { label: `#${p.number}`, href: p.html_url, segments, minutes: minutesBetween(labeled, live) };
}

/** The newest of these merged PRs that has made it all the way to live. A just-merged PR is still shipping. */
async function latestCompleteRun(pulls: Pull[]): Promise<Run | null> {
  for (const p of pulls) {
    const run = await getRun(p).catch(() => null);
    if (run) return run;
  }
  return null;
}

/** Recent workflow runs, for the condensed control room. Skipped runs did nothing and are left out. */
async function getRuns(): Promise<Runs> {
  const { workflow_runs } = await get<{ workflow_runs: WorkflowRun[] }>("/actions/runs?per_page=100");
  const runs = workflow_runs.flatMap((r) => {
    const outcome: Outcome | null =
      r.status !== "completed"
        ? "running"
        : r.conclusion === "success"
          ? "pass"
          : r.conclusion === "cancelled"
            ? "cancelled"
            : r.conclusion === "skipped" || r.conclusion === "neutral"
              ? null
              : "fail";
    return outcome ? [{ ...r, outcome }] : [];
  });
  const subject = (r: WorkflowRun) =>
    r.display_title !== r.name ? r.display_title : r.head_branch !== "main" ? r.head_branch : "";
  const finished = runs.slice(0, 50).filter((r) => r.outcome === "pass" || r.outcome === "fail");
  // A workflow needs Jake when its latest finished run in the last week failed.
  const weekAgo = Date.now() - 7 * 24 * 3600 * 1000;
  const latest = new Map<string, (typeof runs)[number]>();
  for (const r of runs) if (r.outcome !== "running" && r.outcome !== "cancelled" && !latest.has(r.name)) latest.set(r.name, r);
  return {
    recent: runs
      .slice(0, 24)
      .reverse()
      .map((r) => ({ outcome: r.outcome, title: `${r.name}: ${r.outcome}${subject(r) ? ` · ${subject(r)}` : ""}` })),
    running: runs.filter((r) => r.outcome === "running").length,
    passed: finished.filter((r) => r.outcome === "pass").length,
    finished: finished.length,
    failing: [...latest.values()]
      .filter((r) => r.outcome === "fail" && Date.parse(r.created_at) > weekAgo)
      .map((r) => ({ name: r.name, subject: subject(r), href: r.html_url })),
  };
}

async function getDeploys(): Promise<Deploys | null> {
  const all: Deployment[] = [];
  for (let page = 1; page <= 3; page++) {
    const batch = await get<Deployment[]>(`/deployments?environment=Production&per_page=100&page=${page}`, HISTORY);
    all.push(...batch);
    if (batch.length < 100) break;
  }
  const times = all.map((d) => Date.parse(d.created_at)).sort((a, b) => a - b);
  if (!times.length) return null;
  const week = 7 * 86400000;
  const weeks = Math.floor((Date.now() - times[0]) / week) + 1;
  const cumulative = Array.from({ length: weeks }, (_, i) => times.filter((t) => t < times[0] + (i + 1) * week).length);
  return { cumulative, total: times.length, since: new Date(times[0]).toISOString() };
}

/** Where each piece of live work sits in the pipeline. Returns null if GitHub can't be reached. */
export async function getFactoryState(): Promise<FactoryState | null> {
  try {
    const [issues, pulls] = await Promise.all([
      get<Issue[]>("/issues?state=open&per_page=100"),
      get<Pull[]>("/pulls?state=all&sort=created&direction=desc&per_page=100"),
    ]);
    const agent = pulls.filter((p) => p.head.ref.startsWith("agent/issue-"));
    const openIssues = new Map(issues.filter((i) => !i.pull_request).map((i) => [i.number, i]));
    const placed = new Set<number>();
    const items: Item[] = [];

    const open = agent.filter((p) => p.state === "open").slice(0, 4);
    const runs = await Promise.all(
      open.map((p) =>
        get<CheckRuns>(`/commits/${p.head.sha}/check-runs?check_name=checks`).then(
          (r) => r.check_runs[0] ?? null,
          () => null
        )
      )
    );
    open.forEach((p, i) => {
      const labels = names(p.labels);
      const run = runs[i];
      const [stage, status]: [StageId, string] = labels.includes("needs-jake")
        ? ["gate", "waiting for me"]
        : labels.includes("would-merge")
          ? ["gate", "cleared to merge"]
          : !run || run.status !== "completed"
            ? ["inspect", "in CI"]
            : run.conclusion === "success"
              ? ["review", "in review"]
              : ["build", "fixing a CI failure"];
      items.push({ label: `#${p.number}`, title: p.title, href: p.html_url, stage, status });
      const issue = issueOf(p);
      if (issue) placed.add(issue);
    });

    // Merged but its issue isn't closed yet: the production check hasn't finished.
    const dayAgo = Date.now() - 24 * 3600 * 1000;
    for (const p of agent) {
      const issue = issueOf(p);
      if (!p.merged_at || !issue || placed.has(issue) || !openIssues.has(issue)) continue;
      if (new Date(p.merged_at).getTime() < dayAgo) continue;
      items.push({ label: `#${p.number}`, title: p.title, href: p.html_url, stage: "prod", status: "checking production" });
      placed.add(issue);
    }

    for (const issue of openIssues.values()) {
      if (placed.has(issue.number)) continue;
      const labels = names(issue.labels);
      const stage: StageId | null = labels.includes("build") ? "build" : labels.includes("idea") ? "spec" : null;
      if (!stage) continue;
      const status = labels.includes("needs-jake")
        ? "waiting for me"
        : stage === "build"
          ? "being built"
          : "being specced";
      items.push({ label: `#${issue.number}`, title: issue.title.replace(/^\[feature\]\s*/, ""), href: issue.html_url, stage, status });
    }

    const merged = agent
      .filter((p) => p.merged_at)
      .sort((a, b) => b.merged_at!.localeCompare(a.merged_at!));
    const last = merged[0];
    // History is a nice-to-have: if it fails, the live state still renders.
    const [lastRun, deploys, recentRuns] = await Promise.all([
      latestCompleteRun(merged.slice(0, 3)),
      getDeploys().catch(() => null),
      getRuns().catch(() => null),
    ]);
    return {
      items,
      lastDelivery: last
        ? { label: `#${last.number}`, title: last.title, href: last.html_url, merged: last.merged_at! }
        : null,
      shipped: merged.length,
      lastRun,
      deploys,
      runs: recentRuns,
      fetchedAt: new Date().toISOString(),
    };
  } catch (error) {
    console.error("Failed to fetch factory state:", error);
    return null;
  }
}
