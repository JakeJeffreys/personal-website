export type Situation =
  | "rare"
  | "nat20"
  | "nat1"
  | "snakeEyes"
  | "allMax"
  | "lowStreak"
  | "allSame"
  | "seven"
  | "cursed"
  | "generic";

export const LINES: Record<Situation, string[]> = {
  rare: [
    "A die has rolled off the card and is now under the fridge. It is not coming back.",
    "One die landed on its edge. The narrator is calling it a draw with physics.",
    "A die bounced off the card, left the room, and is reconsidering its career.",
    "A die is balanced on its edge. Nobody breathe.",
  ],
  nat20: [
    "A natural 20. The narrator would like to say it saw this coming. It did not.",
    "Twenty. Somewhere a dungeon master is sighing.",
    "A natural 20. Please spend it on something worthwhile, like lunch.",
  ],
  nat1: [
    "A natural 1. The die has filed a formal apology.",
    "One. The narrator is looking at its shoes.",
    "A natural 1. This is fine. This is statistically fine.",
  ],
  snakeEyes: [
    "Snake eyes. The dice are staring back.",
    "Two ones. A tiny, perfect disappointment.",
    "Snake eyes. Odds of this: low. Odds of mentioning it: 100%.",
  ],
  allMax: [
    "Every die is at its maximum. Suspicious, but the narrator will allow it.",
    "All max. Please buy a lottery ticket and then a smaller hat for your ego.",
    "Maximum on every die. The dice are showing off.",
  ],
  lowStreak: [
    "Three low rolls in a row. The dice are not angry, just disappointed.",
    "Low again. At this point it is a personality.",
    "A streak of low rolls. The narrator recommends a snack.",
  ],
  allSame: [
    "All the same. The dice have been talking.",
    "Matching dice. Coincidence, or a very small conspiracy.",
    "Everything matches. The narrator finds this a bit much.",
  ],
  seven: [
    "A sum of seven. The most popular total, doing what it does.",
    "Seven. Nothing to see here, which is the point of seven.",
    "Seven again? Seven is just the total that shows up to everything.",
  ],
  cursed: [
    "The cursed die rolled a 1. It did not. Please look elsewhere.",
    "A 1 from the cursed die. The narrator insists it was not a 1.",
    "The cursed die says 1. The narrator says that was a 4, and will not discuss it.",
  ],
  generic: [
    "Dice have been rolled. Results may vary, but this one is fixed.",
    "A roll happened. The narrator has no notes.",
    "Fine. Perfectly average. Roll again?",
    "The dice landed. Gravity remains undefeated.",
    "That is a number. The narrator is moderately impressed.",
  ],
};

// Picks a line for the situation, never the same one as last time.
export function pickLine(situation: Situation, last: string | null): string {
  const pool = LINES[situation].filter((l) => l !== last);
  return pool[Math.floor(Math.random() * pool.length)];
}
