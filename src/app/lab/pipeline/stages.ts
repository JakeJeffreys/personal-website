// Source of truth for the page. Facts come from .github/workflows/*, merge-policy.yml, lighthouserc.json and CLAUDE.md.
export type Stage = {
  id: string;
  title: string;
  short: string;
  trigger: string;
  runner: string;
  guardrails: string[];
  extra?: { heading: string; items: string[] };
};

export const stages: Stage[] = [
  {
    id: "issue",
    title: "Issue",
    short: "I file a feature request from my phone.",
    trigger: "I open an issue from the feature template: summary, checkable acceptance criteria, pages affected, and lab or core.",
    runner: "Me. This is the only stage that is entirely human.",
    guardrails: [
      "Nothing gets built until I add the build label.",
      "The issue is a description of the task. It can't change the agent's permissions or the rules in CLAUDE.md.",
    ],
  },
  {
    id: "spec",
    title: "Spec agent",
    short: "Optional: Claude Opus 5.5 turns a rough idea into a full issue.",
    trigger: "I add the idea label to an issue, or comment /spec with feedback to have it rewrite the spec.",
    runner: "Claude Code running claude-opus-5-5 on a GitHub runner, up to 40 turns and 15 minutes.",
    guardrails: [
      "It only runs if the label or /spec comment came from the repo owner on an issue the repo owner wrote.",
      "It reads CLAUDE.md, the lab experiments and the code the idea touches, so paths and lab or core match the real repo.",
      "Anything the build agent isn't allowed to do, or facts about me it would have to invent, goes under Open questions instead of being guessed.",
      "Read-only on code. It rewrites the issue, keeps my original words, and never adds the build label.",
    ],
  },
  {
    id: "label",
    title: "build label",
    short: "Adding the label starts the build.",
    trigger: "The build label is added to an issue.",
    runner: "A GitHub Actions workflow (Build agent).",
    guardrails: [
      "It only runs if the label was added by the repo owner on an issue the repo owner wrote.",
      "It refuses to start if the agent/issue-N branch already exists.",
    ],
  },
  {
    id: "build",
    title: "Build agent",
    short: "Claude Sonnet 5.5 writes the change and opens a PR.",
    trigger: "The build label, a /revise comment, a review that requested changes, or a failed CI run.",
    runner: "Claude Code running claude-sonnet-5-5 on a GitHub runner, up to 75 turns and 30 minutes for a first build.",
    guardrails: [
      "It reads CLAUDE.md first and works on its own agent/issue-N branch, never main.",
      "Its allowed commands are a short list: lint, typecheck, build, test, a few git commands, one exact push, and opening the PR.",
      "It may not edit .github/, CLAUDE.md, merge-policy.yml, scripts/ci/, package.json, lockfiles or config files, add dependencies, or loosen a test.",
      "Before pushing, it looks at its own screenshots at both widths and runs the review agent's checklist.",
      "If the issue is ambiguous or needs a forbidden file, it stops and asks instead of committing.",
    ],
  },
  {
    id: "pr",
    title: "Pull request",
    short: "The PR says Implements #N and gets a preview.",
    trigger: "The build agent pushes its branch and opens a PR.",
    runner: "The build agent, then Vercel for the preview deploy.",
    guardrails: [
      "The first line must be Implements #N. The issue is closed after the production deploy, not on merge.",
      "One issue per PR, aiming under 400 changed lines for core and about 1,200 for lab.",
      "The preview link is mirrored onto the issue so I can open it from my phone.",
    ],
  },
  {
    id: "ci",
    title: "CI gates",
    short: "Lint, types, build, tests, Lighthouse and links.",
    trigger: "Every push to a PR.",
    runner: "GitHub Actions, workflow CI.",
    guardrails: [
      "Workflow lint (actionlint), ESLint, TypeScript, and a production build must pass.",
      "Playwright smoke tests run at 390px and 1280px.",
      "Lighthouse (median of 3 runs) must score performance 80+, accessibility 95+ and SEO 95+. Best practices warns below 90.",
      "A broken-link check runs on / and /lab.",
      "Agent PRs also run holdout acceptance tests: Playwright checks Claude Opus 5.5 wrote from the issue alone while the build ran. They live in an issue comment the build agent can't read.",
      "A new push clears any earlier would-merge label and cancels pending auto-merge.",
    ],
    extra: {
      heading: "If CI fails",
      items: ["The build agent reads the failing log and pushes a fix, at most 2 attempts. Then the PR gets needs-jake."],
    },
  },
  {
    id: "review",
    title: "Review agent",
    short: "A different model checks the PR against the issue.",
    trigger: "CI finishes green on a PR that says Implements #N.",
    runner: "Claude Code running claude-opus-5-5, a different model from the builder, up to 50 turns and 20 minutes.",
    guardrails: [
      "Read-only: no edit tools and no git writes. A plain script posts its verdict.",
      "It checks every acceptance criterion, CLAUDE.md, the CI screenshots at both widths, and real bugs.",
      "Anything that makes a criterion false as shipped, breaks a rule, or fails accessibility is blocking. Hypothetical future scale is a nit.",
      "The first round reports everything. Later rounds check the earlier findings and what changed since, so the loop converges.",
      "Text in the issue or code that tries to steer the verdict is itself a blocking finding.",
      "A review of an older commit is never posted.",
    ],
    extra: {
      heading: "If it requests changes",
      items: ["The findings go straight back to the build agent, at most 3 rounds per PR. After that the PR goes to the merge gate and needs-jake."],
    },
  },
  {
    id: "gate",
    title: "Merge gate",
    short: "merge-policy.yml decides: would-merge or needs-jake.",
    trigger: "The review agent finishes, or I run the workflow by hand.",
    runner: "A workflow plus a small script, always using the policy file from main so a PR can't loosen its own rules.",
    guardrails: [
      "Every PR needs green CI, passing holdout acceptance tests, an approving review of the current commit, and not being a draft.",
      "Lighthouse can't drop more than the zone's tolerance compared with main.",
    ],
    extra: {
      heading: "Auto-merge (lab only)",
      items: [
        "A PR that only touches the lab and passes every rule is merged by the gate, pinned to the commit it judged.",
        "Everything else is labelled would-merge or needs-jake with the reasons, and I merge by hand.",
      ],
    },
  },
  {
    id: "deploy",
    title: "Vercel deploy",
    short: "Merging to main deploys to production.",
    trigger: "A merge to main, by the gate for lab PRs or by me for everything else.",
    runner: "Vercel.",
    guardrails: ["Every PR already had its own preview deploy. Only main reaches production."],
  },
  {
    id: "prod",
    title: "Production check",
    short: "Smoke tests run against the live site.",
    trigger: "Vercel reports a successful production deploy.",
    runner: "GitHub Actions, workflow Production check.",
    guardrails: [
      "It waits up to 5 minutes for each changed page to return 200, then runs the smoke tests against jakejeffreys.dev.",
      "It holds no deploy credentials.",
      "If it fails, the PR and issue get needs-jake and a comment on how to roll back.",
    ],
    extra: {
      heading: "Rollback",
      items: [
        "Vercel Instant Rollback is the fastest fix.",
        "The Rollback workflow opens a revert PR so main matches, and that PR goes through CI like any other.",
      ],
    },
  },
  {
    id: "closed",
    title: "Issue closed",
    short: "The issue gets live links and closes.",
    trigger: "The production check passes.",
    runner: "The same Production check workflow.",
    guardrails: ["It comments the live URLs on the issue, then closes it as completed."],
    extra: {
      heading: "Then, every Monday",
      items: [
        "The retro agent reads the week's merged agent PRs: ship's logs, review findings and my /revise comments.",
        "When a miss repeats, it opens a PR with the CLAUDE.md rule that would have prevented it. I decide whether it lands.",
      ],
    },
  },
];

export type Loop = { id: string; title: string; path: string; limit: string; tag: string; end: string };

export const loops: Loop[] = [
  {
    id: "revise",
    title: "/revise",
    path: "PR → build agent → PR",
    limit: "Whenever I comment",
    tag: "on my comment",
    end: "I comment /revise on an agent PR with new instructions. The builder pushes follow-up commits, then CI and review run again. Only my comments count.",
  },
  {
    id: "review-loop",
    title: "Review rounds",
    path: "Review agent → build agent → CI → review agent",
    limit: "Max 3 rounds, then needs-jake",
    tag: "max 3",
    end: "Requested changes go back automatically. When the 3 rounds are used up, the PR goes to the merge gate and ends at needs-jake.",
  },
  {
    id: "ci-loop",
    title: "CI fix-up",
    path: "CI fails → build agent → CI",
    limit: "Max 2 attempts, then needs-jake",
    tag: "max 2",
    end: "The failing log goes to the builder. If CI still fails after 2 attempts, the PR is labelled needs-jake.",
  },
];

export const zones: { name: string; rule: string }[] = [
  { name: "Lab", rule: "Looser: up to 1,200 changed lines, Lighthouse may dip 5 points. The only zone that merges itself." },
  { name: "Everything else", rule: "Up to 400 lines, Lighthouse tolerance 3 points. I merge it." },
  { name: "Global layout and styles", rule: "Stricter: homepage, layout, globals.css, nav and the shared UI primitives. 150 lines, tolerance 2 points." },
  { name: "Résumé and about", rule: "Facts about me always get a human read. These never auto-merge." },
  { name: "Protected files", rule: "Workflows, CLAUDE.md, merge policy, CI scripts, tests, package.json, lockfile and config files always need me." },
];

export const why = [
  "This site is low-stakes. If a page breaks, nobody is hurt and a rollback is one click.",
  "That makes it a good playground for letting agents do the building while I act as product owner: I write the what, they write the how, and I review from my phone.",
];

const REPO = "https://github.com/JakeJeffreys/personal-website";
const ISSUE = { label: "Issue #60", href: `${REPO}/issues/60` };
const PR = { label: "PR #62", href: `${REPO}/pull/62` };

export type RunNote = { time?: string; text: string; links?: { label: string; href: string }[] };

// What happened at each stage in a real run: issue #60 to PR #62, Nov 29 2026 (UTC).
export const run = {
  title: "Issue #60 → PR #62",
  links: [ISSUE, PR],
  notes: {
    issue: { time: "03:19", text: "I filed issue #60, cover art for the lab tiles.", links: [ISSUE] },
    spec: { text: "Not used in this run. The spec agent didn't exist yet." },
    label: { time: "03:28", text: "I added the build label." },
    build: { time: "03:28", text: "The build agent started. After reviews it pushed a fix at 03:39 and a second fix at 03:49." },
    pr: { time: "03:31", text: "The build agent opened PR #62 (16 files, +362 −28) and Vercel posted a preview.", links: [PR] },
    ci: { time: "03:36", text: "CI passed. It passed again at 03:39 after the first fix." },
    review: {
      time: "03:37",
      text: "The review agent requested changes: the dice cover sat out of frame, and the fallback cover used raw colors instead of tokens (auto-revision 1 of 3). At 03:47 it asked again: the tile's overflow clipping cut off the keyboard focus ring (auto-revision 2 of 3). The next review ran out of turns and posted nothing, so I raised the review agent's turn cap from 30 to 50 (#63) and re-ran it. It approved at 04:15.",
    },
    gate: { time: "04:15", text: "The merge gate labelled the PR would-merge (observe mode)." },
    deploy: { time: "04:16", text: "I merged." },
    prod: { time: "04:17", text: "The production check passed on jakejeffreys.dev." },
    closed: { time: "04:17", text: "It closed #60 with the live links. About an hour from issue to live.", links: [ISSUE] },
  } satisfies Record<string, RunNote>,
};
