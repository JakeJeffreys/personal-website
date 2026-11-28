const REPO = "JakeJeffreys/personal-website";
const API = `https://api.github.com/repos/${REPO}`;

export type Note = {
  pr: number;
  prUrl: string;
  issue: number | null;
  issueUrl: string | null;
  title: string;
  merged: string;
  note: string;
  autoRevisions: number;
  revises: number;
  needsJake: boolean;
};

type Pull = {
  number: number;
  html_url: string;
  body: string | null;
  merged_at: string | null;
  head: { ref: string };
  labels: { name: string }[];
};
type Issue = { number: number; title: string; pull_request?: unknown };
type Comment = { issue_url: string; body: string };

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    next: { revalidate: 3600 },
    headers: { Accept: "application/vnd.github+json" },
  });
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  return res.json();
}

/** Text under a "Build notes" heading, up to the next heading. Plain text only: it is never parsed as HTML. */
export function extractNotes(body: string | null): string | null {
  if (!body) return null;
  const lines = body.replace(/\r\n/g, "\n").replace(/<!--[\s\S]*?-->/g, "").split("\n");
  const isHeading = (l: string) => /^#{1,6}\s/.test(l);
  const start = lines.findIndex((l) => isHeading(l) && /^#{1,6}\s+build notes\s*#*\s*$/i.test(l));
  if (start === -1) return null;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex(isHeading);
  const text = (end === -1 ? rest : rest.slice(0, end)).join("\n").trim();
  return text || null;
}

/** Returns null when GitHub can't be reached, so the page can show a fallback. */
export async function getBuildNotes(): Promise<Note[] | null> {
  try {
    // Four repo-wide list calls per hour keep this far under the 60 requests an hour limit.
    const [pulls, issues, c1, c2] = await Promise.all([
      get<Pull[]>("/pulls?state=closed&sort=updated&direction=desc&per_page=100"),
      get<Issue[]>("/issues?state=all&per_page=100"),
      get<Comment[]>("/issues/comments?sort=created&direction=desc&per_page=100"),
      get<Comment[]>("/issues/comments?sort=created&direction=desc&per_page=100&page=2"),
    ]);
    const comments = [...c1, ...c2];
    const titles = new Map(issues.filter((i) => !i.pull_request).map((i) => [i.number, i.title]));

    const notes: Note[] = [];
    for (const p of pulls) {
      if (!p.merged_at || !p.head.ref.startsWith("agent/")) continue;
      const note = extractNotes(p.body);
      if (!note) continue;
      const issue = Number(p.body?.match(/Implements #(\d+)/)?.[1] ?? p.head.ref.match(/issue-(\d+)/)?.[1]) || null;
      const mine = comments.filter((c) => c.issue_url.endsWith(`/issues/${p.number}`));
      notes.push({
        pr: p.number,
        prUrl: p.html_url,
        issue,
        issueUrl: issue ? `https://github.com/${REPO}/issues/${issue}` : null,
        title: (issue && titles.get(issue)) || `Pull request #${p.number}`,
        merged: p.merged_at,
        note,
        autoRevisions: mine.filter((c) => c.body.startsWith("<!-- agent-autorevise -->")).length,
        revises: mine.filter((c) => c.body.startsWith("/revise")).length,
        needsJake:
          p.labels.some((l) => l.name === "needs-jake") || mine.some((c) => c.body.includes("Labelled `needs-jake`")),
      });
    }
    return notes.sort((a, b) => b.merged.localeCompare(a.merged));
  } catch (err) {
    console.error("Build notes fetch failed:", err);
    return null;
  }
}
