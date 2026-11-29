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
  /** False when the PR predates the comment/event history fetched, so the counts can't be trusted. */
  outcomeKnown: boolean;
};

type Pull = {
  number: number;
  html_url: string;
  title: string;
  created_at: string;
  body: string | null;
  merged_at: string | null;
  head: { ref: string };
  labels: { name: string }[];
};
type Issue = { number: number; title: string };
type Comment = { body: string; issue_url: string; created_at: string };
type IssueEvent = { created_at: string; event: string; label?: { name: string }; issue?: { number: number } };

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

const issueNum = (url: string) => Number(url.match(/\/(\d+)$/)?.[1]) || 0;

/** Optional lookups: a failure costs detail (titles, outcome counts), not the whole page. */
async function soft<T>(path: string): Promise<T[] | null> {
  try {
    return await get<T[]>(path);
  } catch (err) {
    console.error("Ship's log lookup failed:", err);
    return null;
  }
}

const PR_PAGES = 5;

/** Closed PRs a page at a time, so older logged voyages survive past 100 closed PRs. The first page must load. */
async function closedPulls(): Promise<Pull[]> {
  const all: Pull[] = [];
  for (let i = 1; i <= PR_PAGES; i++) {
    const path = `/pulls?state=closed&sort=updated&direction=desc&per_page=100&page=${i}`;
    const page = i === 1 ? await get<Pull[]>(path) : await soft<Pull>(path);
    if (!page) break;
    all.push(...page);
    if (page.length < 100) break;
  }
  return all;
}

const PAGES = 3;

/** A few pages of a repo-wide list; `oldest` is set only when the pages were full, i.e. older items may exist beyond them. */
async function pages<T extends { created_at: string }>(path: string) {
  const all = await Promise.all(Array.from({ length: PAGES }, (_, i) => soft<T>(`${path}per_page=100&page=${i + 1}`)));
  const failed = all.some((p) => p === null);
  const items = all.flatMap((p) => p ?? []);
  const full = all.every((p) => p?.length === 100);
  return { items, failed, oldest: full ? items.reduce((m, x) => (x.created_at < m ? x.created_at : m), "9") : null };
}

/** Repo-wide list calls (a few pages each) whatever the number of logged PRs. Null when the PR list can't be reached. */
export async function getBuildNotes(): Promise<Note[] | null> {
  try {
    const [pulls, issues, commentPages, eventPages] = await Promise.all([
      closedPulls(),
      soft<Issue>("/issues?state=all&sort=updated&direction=desc&per_page=100"),
      pages<Comment>("/issues/comments?sort=created&direction=desc&"),
      pages<IssueEvent>("/issues/events?"),
    ]);
    const comments = commentPages.items;
    const events = eventPages.items;
    const titles = new Map((issues ?? []).map((i) => [i.number, i.title]));
    const notes = pulls
      .filter((p) => p.merged_at && p.head.ref.startsWith("agent/"))
      .flatMap((p): Note[] => {
        const entries = extractLog(p.body);
        if (!entries) return [];
        const issue = Number(p.body?.match(/Implements #(\d+)/)?.[1] ?? p.head.ref.match(/issue-(\d+)/)?.[1]) || null;
        const mine = comments.filter((c) => issueNum(c.issue_url) === p.number);
        return [
          {
            pr: p.number,
            prUrl: p.html_url,
            issue,
            issueUrl: issue ? `https://github.com/${REPO}/issues/${issue}` : null,
            title: (issue && titles.get(issue)) || p.title,
            merged: p.merged_at as string,
            entries,
            autoRevisions: mine.filter((c) => c.body.startsWith("<!-- agent-autorevise -->")).length,
            revises: mine.filter((c) => c.body.startsWith("/revise")).length,
            outcomeKnown: !commentPages.failed && !eventPages.failed && [commentPages.oldest, eventPages.oldest].every((o) => !o || p.created_at >= o),
            // Events keep the history after merge-gate removes the label.
            needsJake:
              p.labels.some((l) => l.name === "needs-jake") ||
              events.some((e) => e.issue?.number === p.number && e.event === "labeled" && e.label?.name === "needs-jake") ||
              mine.some((c) => c.body.includes("Labelled `needs-jake`")),
          },
        ];
      });
    return notes.sort((a, b) => b.merged.localeCompare(a.merged));
  } catch (err) {
    console.error("Ship's log fetch failed:", err);
    return null;
  }
}
