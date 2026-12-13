const REPO = "JakeJeffreys/personal-website";
const API = `https://api.github.com/repos/${REPO}`;
// Unauthenticated GitHub allows 60 calls an hour; this is 2 calls plus one per open agent PR, every 10 minutes.
const REVALIDATE = 600;

export type StageId = "loop" | "spec" | "build" | "inspect" | "review" | "gate" | "deploy" | "prod";

export type Item = { label: string; title: string; href: string; stage: StageId; status: string };
export type Delivery = { label: string; title: string; href: string; merged: string };
export type FactoryState = { items: Item[]; lastDelivery: Delivery | null; shipped: number; fetchedAt: string };

type Label = { name: string };
type Issue = { number: number; title: string; html_url: string; labels: Label[]; pull_request?: unknown };
type Pull = {
  number: number;
  title: string;
  html_url: string;
  state: string;
  merged_at: string | null;
  head: { ref: string; sha: string };
  labels: Label[];
};
type CheckRuns = { check_runs: { status: string; conclusion: string | null }[] };

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    next: { revalidate: REVALIDATE },
    headers: { Accept: "application/vnd.github+json" },
  });
  if (!res.ok) throw new Error(`GitHub ${path} failed: ${res.status}`);
  return res.json();
}

const names = (labels: Label[]) => labels.map((l) => l.name);
const issueOf = (p: Pull) => Number(p.head.ref.replace(/^agent\/issue-/, "")) || null;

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
    return {
      items,
      lastDelivery: last
        ? { label: `#${last.number}`, title: last.title, href: last.html_url, merged: last.merged_at! }
        : null,
      shipped: merged.length,
      fetchedAt: new Date().toISOString(),
    };
  } catch (error) {
    console.error("Failed to fetch factory state:", error);
    return null;
  }
}
