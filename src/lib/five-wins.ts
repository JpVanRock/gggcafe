// Five wins after practice (user, 2026-12-15): after each practice every player lists five things she did well. The
// alert is a notification that shows for three hours after the practice ends (private.send_five_wins, every ten
// minutes); she can log a practice until a day after it ends. Her Five Wins score is the share of her last ten
// practices she logged, counted only for this. The practices come from private.five_wins() (her current teams'
// practices from 2026-12-15 on, ended, the latest ten). No imports, so unit tests can use it.

export const WINS_PER_PRACTICE = 5;
export const WIN_MAX = 200;
/** how long after a practice ends she can still log it */
export const LOG_WINDOW_HOURS = 24;
/** how long the alert shows after a practice ends (private.send_five_wins) */
export const ALERT_HOURS = 3;

export type PracticeWins = {
  event_id: string;
  team_id: string;
  practice_on: string;
  ends_at: string;
  wins: string[] | null;
  logged_at: string | null;
};

/** Her Five Wins score: the share of these practices (her latest ten) she logged, 0 to 100; null before her first. */
export function fiveWinsScore(practices: Pick<PracticeWins, "wins">[]): { score: number; logged: number; total: number } | null {
  if (!practices.length) return null;
  const logged = practices.filter((p) => p.wins?.length).length;
  return { score: Math.round((100 * logged) / practices.length), logged, total: practices.length };
}

/** Practices she can still log: ended within the last day and not logged yet, newest first. */
export function openPractices<T extends Pick<PracticeWins, "ends_at" | "wins">>(practices: T[], now: Date = new Date()): T[] {
  const limit = LOG_WINDOW_HOURS * 60 * 60 * 1000;
  return practices
    .filter((p) => !p.wins?.length && now.getTime() - new Date(p.ends_at).getTime() <= limit && new Date(p.ends_at) <= now)
    .sort((a, b) => b.ends_at.localeCompare(a.ends_at));
}

/** Her five, trimmed; or which one is missing or too long (its 0-based place). */
export function cleanWins(raw: (string | null | undefined)[]): { wins: string[] } | { missing: number } | { tooLong: number } {
  const wins: string[] = [];
  for (let i = 0; i < WINS_PER_PRACTICE; i++) {
    const w = (raw[i] ?? "").trim().replace(/\s+/g, " ");
    if (!w) return { missing: i };
    if (w.length > WIN_MAX) return { tooLong: i };
    wins.push(w);
  }
  return { wins };
}
