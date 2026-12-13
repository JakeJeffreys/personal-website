const REPO = "JakeJeffreys/personal-website";
const API = `https://api.github.com/repos/${REPO}`;

type Pull = {
  number: number;
  html_url: string;
  title: string;
  body: string | null;
  created_at: string;
  merged_at: string | null;
  state: string;
  head: { ref: string };
  labels: { name: string }[];
};
type Comment = { body: string; created_at: string; issue_url: string; user: { login: string; type: string } | null };
type IssueEvent = { event: string; created_at: string; label?: { name: string }; issue?: { number: number } };

export type Outcome = "merged" | "open" | "closed";

export type PrRow = {
  pr: number;
  prUrl: string;
  issue: number | null;
  issueUrl: string | null;
  title: string;
  opened: string;
  autoRevisions: number;
  reviseComments: number;
  needsJake: boolean;
  /** The merge gate merged it, not Jake. */
  autoMerged: boolean;
  outcome: Outcome;
  buildToPrMin: number | null;
  toProdMin: number | null;
};

export type Stats = {
  rows: PrRow[]; // newest first
  opened: number;
  merged: number;
  cleanShare: number | null;
  avgRevisions: number | null;
  needsJakeShare: number | null;
  reviseTotal: number;
  medianBuildToPrMin: number | null;
  medianToProdMin: number | null;
  fetchedAt: string;
};

async function list<T>(path: string, pages: number): Promise<T[]> {
  const out: T[] = [];
  for (let page = 1; page <= pages; page++) {
    const sep = path.includes("?") ? "&" : "?";
    const res = await fetch(`${API}${path}${sep}per_page=100&page=${page}`, {
      next: { revalidate: 3600 },
      headers: { Accept: "application/vnd.github+json" },
    });
    if (!res.ok) throw new Error(`GitHub ${path} failed: ${res.status}`);
    const batch: T[] = await res.json();
    out.push(...batch);
    if (batch.length < 100) break;
  }
  return out;
}

const minutes = (from: string, to: string) => (new Date(to).getTime() - new Date(from).getTime()) / 60000;

function median(xs: number[]): number | null {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** At most six calls: pulls (1), label events (2), issue comments (3). Returns null if GitHub can't be reached. */
export async function getPipelineStats(): Promise<Stats | null> {
  try {
    const [pulls, events, comments] = await Promise.all([
      list<Pull>("/pulls?state=all&sort=created&direction=desc", 1),
      list<IssueEvent>("/issues/events", 2),
      list<Comment>("/issues/comments?sort=created&direction=desc", 3),
    ]);

    // Rows older than what the capped comment/event lists cover would show false zeros.
    const cutoff = [
      comments.length >= 300 ? comments[comments.length - 1]?.created_at : null,
      events.length >= 200 ? events[events.length - 1]?.created_at : null,
    ]
      .filter((d): d is string => !!d)
      .sort()
      .pop();

    const commentsByNumber = new Map<number, Comment[]>();
    for (const c of comments) {
      const n = Number(c.issue_url.split("/").pop());
      commentsByNumber.set(n, [...(commentsByNumber.get(n) ?? []), c]);
    }

    const labeled = events.filter((e) => e.event === "labeled" && e.label && e.issue);
    const rows: PrRow[] = pulls
      .filter((p) => p.head.ref.startsWith("agent/") && (!cutoff || p.created_at >= cutoff))
      .map((p) => {
        const issue =
          Number(p.body?.match(/Implements #(\d+)/)?.[1] ?? p.head.ref.match(/^agent\/issue-(\d+)/)?.[1]) || null;
        const own = commentsByNumber.get(p.number) ?? [];
        const issueComments = issue ? (commentsByNumber.get(issue) ?? []) : [];

        const autoRevisions = own.filter((c) => c.body.includes("<!-- agent-autorevise -->")).length;
        const reviseComments = own.filter((c) => c.user?.type !== "Bot" && /^\s*\/revise\b/.test(c.body)).length;
        const live = [...own, ...issueComments]
          .filter((c) => c.body.includes("🚀 Live and smoke-tested on production"))
          .sort((a, b) => a.created_at.localeCompare(b.created_at))[0];

        const needsJake =
          p.labels.some((l) => l.name === "needs-jake") ||
          labeled.some((e) => e.label!.name === "needs-jake" && e.issue!.number === p.number);

        const buildLabel = labeled
          .filter((e) => e.label!.name === "build" && e.issue!.number === issue && e.created_at <= p.created_at)
          .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];

        const outcome: Outcome = p.merged_at ? "merged" : p.state === "open" ? "open" : "closed";
        const autoMerged =
          outcome === "merged" &&
          own.some((c) => c.body.startsWith("<!-- merge-policy -->") && c.body.includes("auto-merging"));
        return {
          pr: p.number,
          prUrl: p.html_url,
          issue,
          issueUrl: issue ? `https://github.com/${REPO}/issues/${issue}` : null,
          title: p.title,
          opened: p.created_at,
          autoRevisions,
          reviseComments,
          needsJake,
          autoMerged,
          outcome,
          buildToPrMin: buildLabel ? minutes(buildLabel.created_at, p.created_at) : null,
          toProdMin: live ? minutes(p.created_at, live.created_at) : null,
        };
      });

    const merged = rows.filter((r) => r.outcome === "merged");
    const share = (n: number, d: number) => (d ? n / d : null);
    return {
      rows,
      opened: rows.length,
      merged: merged.length,
      cleanShare: share(merged.filter((r) => r.autoRevisions === 0).length, merged.length),
      avgRevisions: rows.length ? rows.reduce((s, r) => s + r.autoRevisions, 0) / rows.length : null,
      needsJakeShare: share(rows.filter((r) => r.needsJake).length, rows.length),
      reviseTotal: rows.reduce((s, r) => s + r.reviseComments, 0),
      medianBuildToPrMin: median(rows.flatMap((r) => (r.buildToPrMin === null ? [] : [r.buildToPrMin]))),
      medianToProdMin: median(rows.flatMap((r) => (r.toProdMin === null ? [] : [r.toProdMin]))),
      fetchedAt: new Date().toISOString(),
    };
  } catch (error) {
    console.error("Failed to fetch pipeline stats:", error);
    return null;
  }
}

export function formatMinutes(m: number | null): string {
  if (m === null) return "—";
  if (m < 1) return "<1 min";
  if (m < 60) return `${Math.round(m)} min`;
  if (m < 60 * 48) return `${(m / 60).toFixed(1)} h`;
  return `${(m / 1440).toFixed(1)} d`;
}

export const pct = (x: number | null) => (x === null ? "—" : `${Math.round(x * 100)}%`);
