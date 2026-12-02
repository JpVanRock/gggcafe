import "server-only";
// Parent sign-ups (user, 2026-12-02): loading a team's sign-ups with how many slots each has and which are taken, and
// showing them on the calendars. Coaches read every one (staff RLS); a parent reads her daughters' current teams'.
import type { createClient } from "@/lib/supabase/server";
import type { CalEvent } from "@/app/(staff)/dugout/calendar/calendar";
import { clockLabel } from "@/lib/signups";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export type SignupSlot = { id: string; starts: string; ends: string; player_id: string | null; booked_at: string | null };
export type Signup = {
  id: string;
  team_id: string;
  title: string;
  on_date: string;
  starts: string;
  ends: string;
  slot_minutes: number;
  location: string | null;
  notes: string | null;
  emailed_at: string | null;
  /** the coach's question above the parents' note box */
  note_prompt: string | null;
  slots: SignupSlot[];
  /** slots nobody has taken */
  open: number;
};

const SHEET_COLUMNS = "id, team_id, title, on_date, starts, ends, slot_minutes, location, notes, emailed_at, note_prompt";

/** Sign-ups on these teams between two days (inclusive), by day and start, each with its slots. */
export async function loadSignups(supabase: Supabase, teamIds: string[], from: string, to?: string, limit = 50): Promise<Signup[]> {
  if (!teamIds.length) return [];
  let query = supabase.from("signup_sheets").select(SHEET_COLUMNS).in("team_id", teamIds).gte("on_date", from);
  if (to) query = query.lte("on_date", to);
  const { data: sheets } = await query.order("on_date").order("starts").limit(limit);
  return withSlots(supabase, sheets ?? []);
}

/** One sign-up with its slots, or null when it's gone or not the caller's to see. */
export async function loadSignup(supabase: Supabase, id: string): Promise<Signup | null> {
  const { data } = await supabase.from("signup_sheets").select(SHEET_COLUMNS).eq("id", id).maybeSingle();
  if (!data) return null;
  return (await withSlots(supabase, [data]))[0];
}

/** The parents' notes on a sign-up, by player: every one for coaches, her own daughters' for a parent (RLS). */
export async function loadSignupNotes(supabase: Supabase, sheetId: string): Promise<Map<string, string>> {
  const { data } = await supabase.from("signup_notes").select("player_id, body").eq("sheet_id", sheetId);
  return new Map((data ?? []).map((n) => [n.player_id, n.body]));
}

async function withSlots(supabase: Supabase, sheets: Omit<Signup, "slots" | "open">[]): Promise<Signup[]> {
  if (!sheets.length) return [];
  const { data: slots } = await supabase
    .from("signup_slots")
    .select("id, sheet_id, starts, ends, player_id, booked_at")
    .in("sheet_id", sheets.map((s) => s.id))
    .order("starts");
  const bySheet = new Map<string, SignupSlot[]>();
  for (const s of slots ?? []) {
    const list = bySheet.get(s.sheet_id) ?? [];
    list.push({ id: s.id, starts: s.starts, ends: s.ends, player_id: s.player_id, booked_at: s.booked_at });
    bySheet.set(s.sheet_id, list);
  }
  return sheets.map((s) => {
    const list = bySheet.get(s.id) ?? [];
    return { ...s, slots: list, open: list.filter((x) => !x.player_id).length };
  });
}

/**
 * Sign-ups as calendar entries: the block on its day, opening the sign-up page (`href`). `mine` names a family's own
 * booked times ("Your time: 6:15 PM"); without it the entry says how many are taken.
 */
export function signupEvents(signups: Signup[], href: (id: string) => string, mine?: Set<string>): CalEvent[] {
  return signups.map((s) => {
    const own = mine ? s.slots.filter((x) => x.player_id && mine.has(x.player_id)) : [];
    const taken = s.slots.length - s.open;
    return {
      id: `signup-${s.id}`,
      kind: "meeting" as const,
      title: `Sign-up · ${s.title}`,
      date: s.on_date,
      start: s.starts.slice(0, 5),
      end: s.ends.slice(0, 5),
      location: s.location,
      notes: mine
        ? own.length
          ? `Your time: ${own.map((x) => clockLabel(x.starts)).join(", ")}`
          : `${s.open} of ${s.slots.length} times open · ${s.slot_minutes} minutes each`
        : `${taken} of ${s.slots.length} times taken · ${s.slot_minutes} minutes each`,
      seriesId: null,
      byline: null,
      planId: null,
      href: href(s.id),
      hrefLabel: mine ? (own.length ? "See or change your time" : "Pick a time") : "Open the sign-up",
    };
  });
}
