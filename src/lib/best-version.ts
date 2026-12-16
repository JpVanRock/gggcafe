// The Best Version of You (user, 2026-11-10): the top of every player's Goals page. Four
// questions (the user's wording, 2026-12-15): what she loves about softball, what it will take
// to be her best, what she'll sacrifice for it, and what being a good teammate means. The first
// note asks why she's willing to work hard and compete; the other notes are the originals. Then the 15 Minutes a Day Personal Challenge: what she'll do for
// fifteen minutes on her off days. Keys stay the same, so her earlier answers stay with them.
// Her answers live in public.player_best_version. No imports, so it runs in unit tests and
// client code.

export const BEST_VERSION_TITLE = "The Best Version of You";
export const BEST_VERSION_GOAL = "The goal: work to be the best version of yourself.";

export type BestVersionPrompt = { key: string; question: string; note: string };

export const BEST_VERSION_PROMPTS: BestVersionPrompt[] = [
  {
    key: "want",
    question: "What do you love about playing softball?",
    note: "Why are you willing to work hard and compete?",
  },
  {
    key: "cost",
    question: "What do you believe it will take to be the best athlete version of yourself?",
    note: "Your most valuable resource is your time. There's no do-over for preparation or for practice.",
  },
  {
    key: "price",
    question: "What sacrifices are you willing to make to accomplish your goal?",
    note: "If you don't sacrifice now for what you want later, what you want later becomes the sacrifice.",
  },
  {
    key: "teammate",
    question: "What do you think it means to be a good teammate?",
    note: "Be honest. Then be the teammate you'd want next to you.",
  },
];

export const CHALLENGE = {
  key: "fifteen",
  title: "15 Minutes a Day Personal Challenge",
  question: "What can I do for fifteen minutes on my off days to be my best?",
  ideas: [
    "Tee work: a set number of quality swings",
    "A throwing or wall-ball routine",
    "Footwork, ladder or agility work",
    "A core and band circuit",
    "See your next game: walk through your at-bats and your plays in the field",
  ],
};

export const BEST_VERSION_KEYS = [...BEST_VERSION_PROMPTS.map((p) => p.key), CHALLENGE.key];
export const BEST_VERSION_MAX = 1000;

export type BestVersionAnswers = Record<string, string>;

/** Her answers from a form: only the known keys, trimmed and capped; empty ones left out. */
export function cleanBestVersion(input: Record<string, unknown>): BestVersionAnswers {
  const out: BestVersionAnswers = {};
  for (const key of BEST_VERSION_KEYS) {
    const v = typeof input[key] === "string" ? (input[key] as string).replace(/\s+\n/g, "\n").trim().slice(0, BEST_VERSION_MAX) : "";
    if (v) out[key] = v;
  }
  return out;
}
