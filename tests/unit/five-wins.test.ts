// Run with: npm run test:unit
// Five wins after practice (user, 2026-12-15): her score, the practices she can still log, her five.
import { test } from "node:test";
import assert from "node:assert/strict";
import { LOG_WINDOW_HOURS, WIN_MAX, WINS_PER_PRACTICE, cleanWins, fiveWinsScore, openPractices } from "../../src/lib/five-wins.ts";

const FIVE = ["a", "b", "c", "d", "e"];
const now = new Date("2026-12-16T02:00:00Z");
const ago = (h: number) => new Date(now.getTime() - h * 3600_000).toISOString();

test("Five Wins score: the share of her latest practices she logged", () => {
  assert.equal(fiveWinsScore([]), null);
  assert.deepEqual(fiveWinsScore([{ wins: FIVE }, { wins: null }, { wins: FIVE }, { wins: FIVE }]), { score: 75, logged: 3, total: 4 });
  assert.deepEqual(fiveWinsScore([{ wins: null }]), { score: 0, logged: 0, total: 1 });
  assert.equal(fiveWinsScore(Array.from({ length: 3 }, (_, i) => ({ wins: i ? FIVE : null })))?.score, 67);
});

test("open practices: ended, not logged, within a day, newest first", () => {
  const practices = [
    { id: "old", ends_at: ago(LOG_WINDOW_HOURS + 1), wins: null },
    { id: "logged", ends_at: ago(1), wins: FIVE },
    { id: "yesterday", ends_at: ago(20), wins: null },
    { id: "today", ends_at: ago(1), wins: null },
    { id: "later", ends_at: ago(-2), wins: null },
  ];
  assert.deepEqual(openPractices(practices, now).map((p) => p.id), ["today", "yesterday"]);
});

test("her five: trimmed, every one written, each one short", () => {
  assert.equal(WINS_PER_PRACTICE, 5);
  assert.deepEqual(cleanWins([" Cutoffs ", "Dugout  energy", "c", "d", "e", "extra"]), { wins: ["Cutoffs", "Dugout energy", "c", "d", "e"] });
  assert.deepEqual(cleanWins(["a", "b", " ", "d", "e"]), { missing: 2 });
  assert.deepEqual(cleanWins(["a", "b", "c"]), { missing: 3 });
  assert.deepEqual(cleanWins(["a", "x".repeat(WIN_MAX + 1), "c", "d", "e"]), { tooLong: 1 });
  // five of the longest fit the database's 1000-character total
  assert.ok(WINS_PER_PRACTICE * WIN_MAX <= 1000);
});
