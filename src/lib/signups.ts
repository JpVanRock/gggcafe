// Parent sign-ups (user, 2026-12-02): a coach puts a block of time on a team's calendar, split into slots of the
// length they pick, with their own title; each family takes one slot per daughter, first come, first served
// (migration 20261202203800; the database makes the slots and guards the booking). docs/features/coaches-dugout.md.
// No imports, so the unit tests and client components can use it.

/** The slot lengths a coach can pick, in minutes (the database allows the same). */
export const SLOT_MINUTES = [5, 10, 15, 20, 30, 45, 60] as const;
export type SlotMinutes = (typeof SLOT_MINUTES)[number];
/** The most slots one sign-up makes (the database checks the same). */
export const MAX_SLOTS = 96;
export const TITLE_MAX = 80;
export const LOCATION_MAX = 120;
export const NOTES_MAX = 1000;
/** A parent's note to the coaches, and the coach's question above it (user, 2026-12-02; the database checks the same). */
export const NOTE_MAX = 500;
export const PROMPT_MAX = 200;

const minutesOf = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
const hhmmOf = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** "18:15" or "18:15:00" → "6:15 PM" */
export function clockLabel(time: string): string {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** "6:00–8:00 PM", or "11:30 AM–1:00 PM" when it crosses noon. */
export function rangeLabel(start: string, end: string): string {
  const a = clockLabel(start);
  const b = clockLabel(end);
  return a.slice(-2) === b.slice(-2) ? `${a.slice(0, -3)}–${b}` : `${a}–${b}`;
}

/** The slots from `start` to `end` ("18:00", "19:00") every `minutes`: whole slots only, as the database makes them. */
export function slotTimes(start: string, end: string, minutes: number): { start: string; end: string }[] {
  const out: { start: string; end: string }[] = [];
  const last = minutesOf(end);
  if (!(minutes > 0)) return out;
  for (let t = minutesOf(start); t + minutes <= last; t += minutes) out.push({ start: hhmmOf(t), end: hhmmOf(t + minutes) });
  return out;
}

/** Why a block of time can't be saved (and which field to fix), or null. */
export function blockProblem(start: string, end: string, minutes: number): { field: "ends" | "slot_minutes"; message: string } | null {
  if (minutesOf(end) <= minutesOf(start)) return { field: "ends", message: "The end time has to be after the start time." };
  const count = slotTimes(start, end, minutes).length;
  if (count === 0) return { field: "slot_minutes", message: `A ${minutes}-minute slot doesn't fit between the start and the end.` };
  if (count > MAX_SLOTS) return { field: "slot_minutes", message: `That makes ${count} slots, and ${MAX_SLOTS} is the most. Pick longer slots or a shorter block.` };
  return null;
}

/** What the form will make: "4 slots of 15 minutes, 6:00–7:00 PM", or null while it can't be saved. */
export function blockSummary(start: string, end: string, minutes: number): string | null {
  if (!start || !end || blockProblem(start, end, minutes)) return null;
  const slots = slotTimes(start, end, minutes);
  const last = slots[slots.length - 1].end;
  return `${slots.length} slot${slots.length === 1 ? "" : "s"} of ${minutes} minutes, ${rangeLabel(start, last)}${last !== end.slice(0, 5) ? ` (the last ${minutesOf(end) - minutesOf(last)} minutes don't make a whole slot)` : ""}`;
}

/** Where a sign-up stands: open while it has a free slot and the day hasn't passed. */
export type SheetState = "open" | "full" | "past";
export function sheetState(onDate: string, openSlots: number, today: string): SheetState {
  if (onDate < today) return "past";
  return openSlots > 0 ? "open" : "full";
}
export const SHEET_STATE_LABEL: Record<SheetState, string> = { open: "Open", full: "Every time taken", past: "Over" };

/** The parents' page for a sign-up: the link a coach copies or emails. */
export function signupPath(id: string): string {
  return `/family/signups/${id}`;
}
