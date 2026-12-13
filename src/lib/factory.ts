const REPO = "JakeJeffreys/personal-website";
const API = `https://api.github.com/repos/${REPO}`;
// Unauthenticated GitHub allows 60 calls an hour. Live state: 2 calls plus one per open agent PR, every 10 minutes.
// History (deploys and the last run): 4 calls, hourly.
const REVALIDATE = 600;
const HISTORY = 3600;

export type StageId = "spec" | "build" | "inspect" | "review" | "gate" | "deploy" | "prod";

export type Item = { label: string; title: string; href: string; stage: StageId; status: string };
export type Delivery = { label: string; title: string; href: string; merged: string };
export type Segment = { kind: "agent" | "check" | "wait" | "ship"; label: string; minutes: number };
export type Run = { label: string; href: string; segments: Segment[]; minutes: number };
export type Deploys = { perDay: number[]; total: number };
export type FactoryState = {
  items: Item[];
  lastDelivery: Delivery | null;
  shipped: number;
  lastRun: Run | null;
  deploys: Deploys | null;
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
    { kind: "check", label: "checks and review", minutes: minutesBetween(p.created_at, approved) },
    { kind: "wait", label: "waiting for me", minutes: minutesBetween(approved, p.merged_at) },
    { kind: "ship", label: "deploy and production check", minutes: minutesBetween(p.merged_at, live) },
  ];
  return { label: `#${p.number}`, href: p.html_url, segments, minutes: minutesBetween(labeled, live) };
}

/** Production deploys per UTC day for the last 30 days, oldest first. */
async function getDeploys(): Promise<Deploys> {
  const deployments = await get<Deployment[]>("/deployments?environment=Production&per_page=100", HISTORY);
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const perDay = Array<number>(30).fill(0);
  for (const d of deployments) {
    const day = new Date(d.created_at);
    day.setUTCHours(0, 0, 0, 0);
    const ago = Math.round((today.getTime() - day.getTime()) / 86400000);
    if (ago >= 0 && ago < 30) perDay[29 - ago]++;
  }
  return { perDay, total: perDay.reduce((a, b) => a + b, 0) };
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
      items.push({ label: `#${issue.number}`, title: issue.title, href: issue.html_url, stage, status });
    }

    const merged = agent
      .filter((p) => p.merged_at)
      .sort((a, b) => b.merged_at!.localeCompare(a.merged_at!));
    const last = merged[0];
    // History is a nice-to-have: if it fails, the live state still renders.
    const [lastRun, deploys] = await Promise.all([
      last ? getRun(last).catch(() => null) : null,
      getDeploys().catch(() => null),
    ]);
    return {
      items,
      lastDelivery: last
        ? { label: `#${last.number}`, title: last.title, href: last.html_url, merged: last.merged_at! }
        : null,
      shipped: merged.length,
      lastRun,
      deploys,
      fetchedAt: new Date().toISOString(),
    };
  } catch (error) {
    console.error("Failed to fetch factory state:", error);
    return null;
  }
}
