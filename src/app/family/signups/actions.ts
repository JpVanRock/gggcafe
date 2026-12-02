"use server";

// Parent sign-ups (user, 2026-12-02), the parents' side: take a time for a daughter, first come, first served (taking
// another moves her), or give it back. The database decides (book_signup_slot / release_signup_slot, migration
// 20261202203800): her approved parent, on the team's current roster, before the day.
import { refresh } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { text } from "@/lib/form";
import { STALE } from "@/lib/actions";
import { isUuid } from "@/lib/softball";
import { reportError } from "@/lib/errors";

export type PickState = { error: string | null; picked?: string };

function message(code: string | undefined): string {
  switch (code) {
    case "P0014":
      return "Someone just took that time. Pick another open one.";
    case "P0013":
      return "This sign-up is over, so times can't change now.";
    case "P0002":
      return "The coach removed this sign-up.";
    case "P0015":
      return "Pick a time first, then add your note.";
    case "23514":
      return "Keep the note to 500 characters.";
    case "23505":
      return "She already has a time here. Reload to see it.";
    case "42501":
      return "You can pick a time only for your own daughter on this team.";
    default:
      return "That didn't go through. Try again.";
  }
}

/** Takes a slot for her (her other time on the same sign-up goes back in the same step). */
export async function pickSignupSlot(_prev: PickState, fd: FormData): Promise<PickState> {
  if (!(await getCurrentUser())) return { error: "Your session has ended. Sign in again." };
  const slotId = text(fd, "slot_id");
  const playerId = text(fd, "player_id");
  if (!isUuid(slotId) || !isUuid(playerId)) return { error: STALE };
  const supabase = await createClient();
  const { error } = await supabase.rpc("book_signup_slot", { p_slot_id: slotId, p_player_id: playerId });
  // someone else got there first: show the times as they are now
  refresh();
  if (error) {
    if (!/^(P00\d\d|23505|42501)$/.test(error.code ?? "")) await reportError({ source: "action", error: new Error(error.message), context: { code: error.code } });
    return { error: message(error.code) };
  }
  return { error: null, picked: slotId };
}

/** Saves her parent's note to the coaches on a sign-up she has a time on (empty removes it). Only coaches and her own
 * parents read it. */
export async function saveSignupNote(_prev: PickState, fd: FormData): Promise<PickState> {
  if (!(await getCurrentUser())) return { error: "Your session has ended. Sign in again." };
  const sheetId = text(fd, "sheet_id");
  const playerId = text(fd, "player_id");
  if (!isUuid(sheetId) || !isUuid(playerId)) return { error: STALE };
  const body = text(fd, "body") ?? "";
  if (body.length > 500) return { error: "Keep the note to 500 characters." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_signup_note", { p_sheet_id: sheetId, p_player_id: playerId, p_body: body });
  refresh();
  if (error) {
    if (!/^(P00\d\d|23514|42501)$/.test(error.code ?? "")) await reportError({ source: "action", error: new Error(error.message), context: { code: error.code } });
    return { error: message(error.code) };
  }
  return { error: null, picked: body ? "saved" : "cleared" };
}

/** Gives her time back, so another family can take it. */
export async function giveBackSignupSlot(_prev: PickState, fd: FormData): Promise<PickState> {
  if (!(await getCurrentUser())) return { error: "Your session has ended. Sign in again." };
  const slotId = text(fd, "slot_id");
  if (!isUuid(slotId)) return { error: STALE };
  const supabase = await createClient();
  const { error } = await supabase.rpc("release_signup_slot", { p_slot_id: slotId });
  refresh();
  if (error) return { error: message(error.code) };
  return { error: null };
}
