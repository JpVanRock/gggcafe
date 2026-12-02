"use server";

// Parent sign-ups (user, 2026-12-02), the coaches' side: add a block of time split into slots, change its title,
// place or notes, remove it, free a slot, and email the link to the team's parents. Coaches, assistants and admins
// (the database checks the same: staff RLS and the functions in migration 20261202203800).
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { editorCheck } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { emailConfigured } from "@/lib/email";
import { todayISO } from "@/lib/dates";
import { invalid, isoDate, text, type FormState } from "@/lib/form";
import { STALE, failed, must, runAction } from "@/lib/actions";
import { isUuid } from "@/lib/softball";
import { timeOf } from "@/lib/team-events";
import { LOCATION_MAX, NOTES_MAX, PROMPT_MAX, SLOT_MINUTES, TITLE_MAX, blockProblem } from "@/lib/signups";

/** The title, place, notes and question for parents, checked (shared by adding and changing). */
function readWords(
  fd: FormData,
): { error: FormState } | { title: string; location: string | null; notes: string | null; note_prompt: string | null } {
  const title = text(fd, "title");
  if (!title) return { error: invalid("title", "Give it a title parents will recognize.") };
  if (title.length > TITLE_MAX) return { error: invalid("title", `Keep the title to ${TITLE_MAX} characters.`) };
  const location = text(fd, "location");
  if (location && location.length > LOCATION_MAX) return { error: invalid("location", `Keep the place to ${LOCATION_MAX} characters.`) };
  const notes = text(fd, "notes");
  if (notes && notes.length > NOTES_MAX) return { error: invalid("notes", `Keep the notes to ${NOTES_MAX} characters.`) };
  const note_prompt = text(fd, "note_prompt");
  if (note_prompt && note_prompt.length > PROMPT_MAX) return { error: invalid("note_prompt", `Keep the question to ${PROMPT_MAX} characters.`) };
  return { title, location, notes, note_prompt };
}

/** Adds a sign-up (the database makes its slots), then opens it so the coach can copy or email the link. */
export async function createSignup(_prev: FormState, fd: FormData): Promise<FormState> {
  return runAction(async () => {
    const denied = await editorCheck();
    if (denied) return failed(denied);
    const teamId = text(fd, "team_id");
    if (!isUuid(teamId)) return failed(STALE);
    const words = readWords(fd);
    if ("error" in words) return words.error;
    const onDate = isoDate(fd, "on_date");
    if (!onDate) return invalid("on_date", "Pick the day.");
    if (onDate < todayISO()) return invalid("on_date", "Pick today or a day ahead.");
    const starts = timeOf(fd, "starts");
    if (!starts) return invalid("starts", "Pick a start time.");
    const ends = timeOf(fd, "ends");
    if (!ends) return invalid("ends", "Pick an end time.");
    const minutes = Number(text(fd, "slot_minutes"));
    if (!(SLOT_MINUTES as readonly number[]).includes(minutes)) return invalid("slot_minutes", "Pick how long each slot is.");
    const problem = blockProblem(starts, ends, minutes);
    if (problem) return invalid(problem.field, problem.message);
    const supabase = await createClient();
    const { data } = must(
      await supabase
        .from("signup_sheets")
        .insert({ team_id: teamId, ...words, on_date: onDate, starts, ends, slot_minutes: minutes })
        .select("id")
        .single(),
    );
    if (!data) return failed("That didn't save. Try again.");
    redirect(`/dugout/calendar/signups/${data.id}?added=1`);
  });
}

/** Changes the title, place, notes or question. The date and times stay: parents booked those. */
export async function updateSignup(_prev: FormState, fd: FormData): Promise<FormState> {
  return runAction(async () => {
    const denied = await editorCheck();
    if (denied) return failed(denied);
    const id = text(fd, "id");
    if (!isUuid(id)) return failed(STALE);
    const words = readWords(fd);
    if ("error" in words) return words.error;
    const supabase = await createClient();
    const { data } = must(await supabase.from("signup_sheets").update(words).eq("id", id).select("id"));
    if (!data?.length) return failed("That sign-up was removed, or you can't change it.");
    refresh();
  });
}

/** Removes a sign-up and every booking on it, then back to the calendar. */
export async function deleteSignup(_prev: FormState, fd: FormData): Promise<FormState> {
  return runAction(async () => {
    const denied = await editorCheck();
    if (denied) return failed(denied);
    const id = text(fd, "id");
    const teamId = text(fd, "team_id");
    if (!isUuid(id) || !isUuid(teamId)) return failed(STALE);
    const supabase = await createClient();
    must(await supabase.from("signup_sheets").delete().eq("id", id));
    redirect(`/dugout/calendar?team=${teamId}`);
  });
}

/** Frees a taken slot (the family can pick again). */
export async function freeSignupSlot(_prev: FormState, fd: FormData): Promise<FormState> {
  return runAction(async () => {
    const denied = await editorCheck();
    if (denied) return failed(denied);
    const slotId = text(fd, "slot_id");
    if (!isUuid(slotId)) return failed(STALE);
    const supabase = await createClient();
    must(await supabase.rpc("release_signup_slot", { p_slot_id: slotId }));
    refresh();
  });
}

export type EmailSignupState = { error: string | null; sent?: number };

/** Emails the link to the parents of the team's current players (through the job worker: nobody sees the addresses). */
export async function emailSignup(_prev: EmailSignupState, fd: FormData): Promise<EmailSignupState> {
  let sent = 0;
  const result = await runAction(async () => {
    const denied = await editorCheck();
    if (denied) return failed(denied);
    if (!emailConfigured()) return failed("Email isn't set up on GGG.Cafe yet. Copy the link and send it yourself.");
    const id = text(fd, "id");
    if (!isUuid(id)) return failed(STALE);
    const supabase = await createClient();
    const { data } = must(await supabase.rpc("email_signup_sheet", { p_sheet_id: id }));
    if (!data) return failed("No parent of a current player has joined the team on GGG.Cafe yet, so there's no one to email. Copy the link instead.");
    sent = data;
    refresh();
  });
  return result.error ? { error: result.error } : { error: null, sent };
}
