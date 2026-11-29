export type Experiment = {
  slug: string;
  title: string;
  blurb: string;
  // ISO date (YYYY-MM-DD) the experiment was added
  added: string;
};

// Newest first. Each slug has a page at src/app/lab/<slug>/page.tsx.
export const experiments: Experiment[] = [
  {
    slug: "build-notes",
    title: "Ship's log",
    blurb: "The build agent's ship's log, one voyage per merged PR.",
    added: "2026-11-28",
  },
  {
    slug: "queue-playground",
    title: "Queue playground",
    blurb: "Producers, consumers and a dead-letter queue you can poke at.",
    added: "2026-11-28",
  },
  {
    slug: "pipeline-stats",
    title: "Pipeline stats",
    blurb: "A live scoreboard for the agent pipeline, from this repo's GitHub history.",
    added: "2026-11-28",
  },
  {
    slug: "aws-cheat-sheet",
    title: "AWS cheat sheet",
    blurb: "Common AWS architecture patterns sketched on a whiteboard.",
    added: "2026-11-28",
  },
  {
    slug: "pipeline",
    title: "Agent pipeline",
    blurb: "How an issue from my phone becomes a live page, step by step.",
    added: "2026-11-28",
  },
  {
    slug: "dice",
    title: "Dice",
    blurb: "Mix d4 to d20 and a cursed die, with a dry narrator, odds, and a histogram.",
    added: "2026-11-27",
  },
];
