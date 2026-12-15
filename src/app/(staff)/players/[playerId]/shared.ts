// Shared by server and client code on the player dashboard (no server-only imports here).

export const MENTAL_FIELDS = [
  { name: "focus_words", label: "Focus words", hint: "Two or three cue words to come back to" },
  { name: "pre_game_routine", label: "Pre-game routine", hint: "Before the first pitch" },
  { name: "pre_pitch_routine", label: "Pre-pitch routine", hint: "Between pitches and before each at-bat" },
  { name: "reset_routine", label: "Reset routine", hint: "After a mistake or a bad at-bat" },
  { name: "confidence_statements", label: "Confidence statements", hint: "What the player believes about their game" },
  { name: "pressure_plan", label: "Big-moment plan", hint: "Bases loaded, last inning, two strikes" },
  // Lesson 9's T-chart (user, 2026-12-15): shown side by side, and printed on her Mental Game Plan Card
  { name: "poison_words", label: "Poison words", hint: "The words you use when you're frustrated: the ones to avoid" },
  { name: "superpower_words", label: "Superpower words", hint: "What you'd say to encourage your best friend if they were struggling" },
  { name: "notes", label: "Notes", hint: "Anything else" },
] as const;

export type MentalField = (typeof MENTAL_FIELDS)[number]["name"];
export type MentalPlan = Record<MentalField, string | null> & {
  updated_at: string;
  /** her intensity zone (My signals, saved beside it, was archived 2026-11-23: not loaded) */
  zone_low?: number | null;
  zone_high?: number | null;
};
