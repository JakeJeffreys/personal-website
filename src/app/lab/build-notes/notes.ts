const REPO = "JakeJeffreys/personal-website";
const API = `https://api.github.com/repos/${REPO}`;

export type LogEntry = { when: string | null; trigger: string | null; lines: string[] };

export type Note = {
  pr: number;
  prUrl: string;
  issue: number | null;
  issueUrl: string | null;
  title: string;
  merged: string;
  entries: LogEntry[];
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
type Issue = { number: number; title: string };
type Comment = { body: string };
type IssueEvent = { event: string; label?: { name: string } };

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    next: { revalidate: 3600 },
    headers: { Accept: "application/vnd.github+json" },
  });
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  return res.json();
}

/** Entries under a "Ship's log" heading, split on bold `**<date> UTC · <trigger>**` headers. Plain text only: never parsed as HTML. */
export function extractLog(body: string | null): LogEntry[] | null {
  if (!body) return null;
  const lines = body.replace(/\r\n/g, "\n").replace(/<!--[\s\S]*?-->/g, "").split("\n");
  const isHeading = (l: string) => /^#{1,6}\s/.test(l);
  const start = lines.findIndex((l) => /^#{1,6}\s+ship['’]?s log\s*#*\s*$/i.test(l));
  if (start === -1) return null;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex(isHeading);
  const section = end === -1 ? rest : rest.slice(0, end);

  const entries: LogEntry[] = [];
  let cur: LogEntry | null = null;
  for (const raw of section) {
    const line = raw.trim();
    const h = line.match(/^\*\*(.+?)\s+UTC\s*[·•|-]\s*(.+?)\*\*$/);
    if (h) {
      cur = { when: `${h[1]} UTC`, trigger: h[2], lines: [] };
      entries.push(cur);
    } else if (line) {
      if (!cur) {
        cur = { when: null, trigger: null, lines: [] };
        entries.push(cur);
      }
      cur.lines.push(line);
    }
  }
  return entries.length ? entries : null;
}

/** Returns null when GitHub can't be reached, so the page can show a fallback. */
export async function getBuildNotes(): Promise<Note[] | null> {
  try {
    const pulls = await get<Pull[]>("/pulls?state=closed&sort=updated&direction=desc&per_page=100");
    const withLogs = pulls
      .filter((p) => p.merged_at && p.head.ref.startsWith("agent/"))
      .map((p) => ({ p, entries: extractLog(p.body) }))
      .filter((x): x is { p: Pull; entries: LogEntry[] } => x.entries !== null);

    // Per-PR lookups only for PRs that have a log, so old entries stay accurate without a fixed window.
    const notes = await Promise.all(
      withLogs.map(async ({ p, entries }): Promise<Note> => {
        const issue = Number(p.body?.match(/Implements #(\d+)/)?.[1] ?? p.head.ref.match(/issue-(\d+)/)?.[1]) || null;
        const [comments, events, issueData] = await Promise.all([
          get<Comment[]>(`/issues/${p.number}/comments?per_page=100`),
          get<IssueEvent[]>(`/issues/${p.number}/events?per_page=100`),
          issue ? get<Issue>(`/issues/${issue}`) : Promise.resolve(null),
        ]);
        return {
          pr: p.number,
          prUrl: p.html_url,
          issue,
          issueUrl: issue ? `https://github.com/${REPO}/issues/${issue}` : null,
          title: issueData?.title || `Pull request #${p.number}`,
          merged: p.merged_at as string,
          entries,
          autoRevisions: comments.filter((c) => c.body.startsWith("<!-- agent-autorevise -->")).length,
          revises: comments.filter((c) => c.body.startsWith("/revise")).length,
          // Events keep the history after merge-gate removes the label.
          needsJake:
            p.labels.some((l) => l.name === "needs-jake") ||
            events.some((e) => e.event === "labeled" && e.label?.name === "needs-jake") ||
            comments.some((c) => c.body.includes("Labelled `needs-jake`")),
        };
      }),
    );
    return notes.sort((a, b) => b.merged.localeCompare(a.merged));
  } catch (err) {
    console.error("Ship's log fetch failed:", err);
    return null;
  }
}
