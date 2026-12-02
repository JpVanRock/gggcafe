// Run with: npm run test:unit
// Parent sign-ups (2026-12-02): the slot math (it matches the database's), the form checks, where a sign-up stands,
// the email job, and where sign-in sends someone who followed a link.
import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_SLOTS, SLOT_MINUTES, blockProblem, blockSummary, clockLabel, rangeLabel, sheetState, signupPath, slotTimes } from "../../src/lib/signups.ts";
import { safeNext } from "../../src/lib/safe-next.ts";
import { isJobKind, jobPayload, signupSheetEmail } from "../../src/lib/jobs/rules.ts";

test("slots run from the start every increment, whole slots only", () => {
  assert.deepEqual(slotTimes("18:00", "19:00", 15).map((s) => `${s.start}-${s.end}`), ["18:00-18:15", "18:15-18:30", "18:30-18:45", "18:45-19:00"]);
  // the database's own example: 40 minutes in 15s is two slots
  assert.equal(slotTimes("18:00", "18:40", 15).length, 2);
  assert.equal(slotTimes("18:00", "18:10", 15).length, 0);
  assert.equal(slotTimes("09:30", "12:00", 45).length, 3);
  assert.deepEqual(slotTimes("11:45", "13:00", 30).map((s) => s.start), ["11:45", "12:15"]);
  assert.deepEqual(slotTimes("18:00", "19:00", 0), []);
});

test("the form's checks match the database's", () => {
  assert.deepEqual(SLOT_MINUTES, [5, 10, 15, 20, 30, 45, 60]);
  assert.equal(blockProblem("19:00", "18:00", 15)?.field, "ends");
  assert.equal(blockProblem("18:00", "18:00", 15)?.field, "ends");
  assert.equal(blockProblem("18:00", "18:10", 15)?.field, "slot_minutes");
  // 9 hours of 5-minute slots is 108
  assert.match(blockProblem("08:00", "17:00", 5)?.message ?? "", /108 slots/);
  assert.equal(blockProblem("08:00", "16:00", 5), null);
  assert.equal(slotTimes("08:00", "16:00", 5).length, MAX_SLOTS);
  assert.equal(blockProblem("18:00", "20:00", 15), null);
});

test("what the form says it will make", () => {
  assert.equal(blockSummary("18:00", "20:00", 15), "8 slots of 15 minutes, 6:00–8:00 PM");
  assert.equal(blockSummary("18:00", "18:40", 15), "2 slots of 15 minutes, 6:00–6:30 PM (the last 10 minutes don't make a whole slot)");
  assert.equal(blockSummary("11:30", "13:00", 30), "3 slots of 30 minutes, 11:30 AM–1:00 PM");
  assert.equal(blockSummary("18:00", "19:00", 60), "1 slot of 60 minutes, 6:00–7:00 PM");
  assert.equal(blockSummary("19:00", "18:00", 15), null);
  assert.equal(blockSummary("", "18:00", 15), null);
});

test("clock labels", () => {
  assert.equal(clockLabel("18:15:00"), "6:15 PM");
  assert.equal(clockLabel("00:05"), "12:05 AM");
  assert.equal(clockLabel("12:00"), "12:00 PM");
  assert.equal(rangeLabel("18:00:00", "20:00:00"), "6:00–8:00 PM");
  assert.equal(rangeLabel("09:00", "13:00"), "9:00 AM–1:00 PM");
});

test("where a sign-up stands, and its link", () => {
  assert.equal(sheetState("2026-12-09", 3, "2026-12-02"), "open");
  assert.equal(sheetState("2026-12-09", 0, "2026-12-02"), "full");
  assert.equal(sheetState("2026-12-02", 1, "2026-12-02"), "open");
  assert.equal(sheetState("2026-12-01", 5, "2026-12-02"), "past");
  assert.equal(signupPath("abc"), "/family/signups/abc");
});

test("after sign-in, only this site's own pages", () => {
  assert.equal(safeNext("/family/signups/0b3c2a1e-0000-0000-0000-000000000001"), "/family/signups/0b3c2a1e-0000-0000-0000-000000000001");
  assert.equal(safeNext("/dugout/calendar?team=x&month=2026-12"), "/dugout/calendar?team=x&month=2026-12");
  for (const bad of ["https://evil.test", "//evil.test/x", "/\\evil.test", "family", "/a b", "", null, 42, `/${"x".repeat(600)}`]) {
    assert.equal(safeNext(bad), null, String(bad));
  }
});

test("the sign-up email job", () => {
  const SHEET = "0b3c2a1e-0000-4000-8000-000000000001";
  assert.ok(isJobKind("email.signup_sheet"));
  assert.deepEqual(jobPayload("email.signup_sheet", { sheet_id: SHEET, sender: " Pat Torres " }), { sheetId: SHEET, sender: "Pat Torres" });
  assert.deepEqual(jobPayload("email.signup_sheet", { sheet_id: SHEET }), { sheetId: SHEET, sender: "Your coach" });
  assert.equal(jobPayload("email.signup_sheet", { sheet_id: "nope" }), null);
  const email = signupSheetEmail({
    sender: "Pat Torres",
    team: "GGG 14U",
    title: "Parent meetings <1:1>",
    when: "Tue, Dec 9 · 6:00–8:00 PM",
    slotMinutes: 15,
    openSlots: 1,
    location: "Field house",
    notes: "Bring questions.\nTen minutes each.",
    url: "https://www.ggg.cafe/family/signups/x",
  });
  assert.equal(email.subject, "Pick a time: Parent meetings <1:1> (GGG 14U)");
  assert.match(email.text, /1 time is still open/);
  assert.match(email.text, /https:\/\/www\.ggg\.cafe\/family\/signups\/x/);
  assert.match(email.html, /Parent meetings &lt;1:1&gt;/);
  assert.match(email.html, /Bring questions\.<br>Ten minutes each\./);
  assert.ok(!email.html.includes("<1:1>"));
});
