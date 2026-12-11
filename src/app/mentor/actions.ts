"use server";

// Mentor actions: ask to work with a team or one player (the parent code), message a player (text,
// a photo, a suggested drill; shared with the coaches only if she chooses) or her parents, training on her
// players' weeks (one player or a group), and notes and focus areas for the coaches. The
// database checks all of it again (her players only; names and authors from the database).
import { refresh } from "next/cache";
import { getMentor, getMentorAccess, getPlayerFeaturesOff, mentorCheck, switchedOff } from "@/lib/auth";
import { STALE, failed, must, runAction } from "@/lib/actions";
import { friendlyDbError, invalid, text, type FormState } from "@/lib/form";
import { isUuid } from "@/lib/softball";
import { cleanPhone } from "@/lib/account-types";
import { MESSAGE_PHOTO_BUCKET, cleanFocus, cleanMentorNote, cleanMentorRequest, cleanMessage, cleanNewDrill, cleanText, isFocusStatus, mentorTraining, type Audience } from "@/lib/mentors";
import { createClient } from "@/lib/supabase/server";

type Result = { error: string | null };

// ---------------------------------------------------------------------------
// Asking to mentor
// ---------------------------------------------------------------------------

/** Ask to work with a whole team (the head coach approves) or one player (her parents approve). */
export async function requestMentor(_prev: FormState, fd: FormData): Promise<FormState> {
  return runAction(async () => {
    const req = cleanMentorRequest({ code: fd.get("code"), scope: fd.get("scope"), player: fd.get("player") });
    if ("error" in req) return invalid(req.field, req.error);
    const supabase = await createClient();
    const { error } = await supabase.rpc("request_mentor", { p_code: req.code, p_player_name: req.playerName ?? "" });
    if (error) {
      if (error.code === "P0006") return invalid("code", "That code doesn't match a team. Check the parent code with the head coach or a parent.");
      if (error.code === "P0007") return invalid("player", "She isn't on that team's roster under that name. Use her name as the team has it.");
      if (error.code === "P0008") return invalid("player", "Two players on that team have that name. Ask her parents which name to use.");
      if (error.code === "42501") return failed("Only mentor accounts can ask. Sign up as a mentor first.");
      return failed(friendlyDbError(error));
    }
    refresh();
  });
}

/** Withdraw a request, or stop working with a team or player. */
export async function withdrawMentorLink(_prev: FormState, fd: FormData): Promise<FormState> {
  return runAction(async () => {
    const id = text(fd, "link_id");
    if (!isUuid(id)) return failed(STALE);
    const mentor = await getMentor();
    if (!mentor) return failed("Only mentors can do that.");
    const supabase = await createClient();
    must(await supabase.from("mentor_links").delete().eq("id", id).eq("mentor_id", mentor.userId));
    refresh();
  });
}

/**
 * A mentor adds or changes the phone number the site admins reach her on (user, 2026-12-11; sign-up has asked for it
 * since 2026-12-10). It's display text in her account's metadata, which only she and the admins (View as) read, and
 * it decides nothing, so any signed-in account may set its own.
 */
export async function saveMyPhone(_prev: FormState, fd: FormData): Promise<FormState> {
  return runAction(async () => {
    const phone = cleanPhone(text(fd, "phone"));
    if (!phone) return invalid("phone", "Enter your phone number, with the area code.");
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    if (!data?.claims) return failed(STALE);
    const { error } = await supabase.auth.updateUser({ data: { phone } });
    if (error) return failed("Couldn't save your phone number. Try again in a moment.");
    // a fresh sign-in token: the page reads the number from it, so it shows the new one at once
    await supabase.auth.refreshSession();
    refresh();
  });
}

// ---------------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------------

export async function sendMentorMessage(input: {
  playerId: string;
  body?: string;
  photoPath?: string;
  drillId?: string;
  newDrill?: { name?: string; videoUrl?: string; description?: string } | null;
  share?: boolean;
}): Promise<Result> {
  const denied = (await mentorCheck(input.playerId)) ?? (await switchedOff("mentor.messages", { playerId: input.playerId }));
  if (denied) return { error: denied };
  const mentor = (await getMentor())!;
  const supabase = await createClient();

  let drillId = input.drillId;
  if (input.newDrill) {
    const drill = cleanNewDrill(input.newDrill);
    if (typeof drill === "string") return { error: drill };
    const { data, error } = await supabase.from("practice_drills").insert(drill).select("id").single();
    if (error) return { error: error.code === "23505" ? "There's already a drill with that name in the library. Pick it from the list." : friendlyDbError(error) };
    drillId = data.id;
  }

  const message = cleanMessage({ body: input.body, photoPath: input.photoPath, drillId }, mentor.userId);
  if (typeof message === "string") return { error: message };
  const { error } = await supabase.from("mentor_messages").insert({
    player_id: input.playerId,
    body: message.body,
    photo_path: message.photoPath,
    drill_id: message.drillId,
    shared_with_coaches: Boolean(input.share),
  });
  if (error) return { error: friendlyDbError(error) };
  // writing back means she read the player's answers
  await markRepliesRead(supabase, mentor.userId, input.playerId, "player");
  refresh();
  return { error: null };
}

/**
 * Her conversation with a player's parents (user, 2026-11-23: "send summary messages to parents as a separate field"):
 * text only; the parents get a notice and an email, and the player never sees it. Bound to the player on the page.
 */
export async function sendParentMessage(playerId: string, body: string): Promise<Result> {
  if (!isUuid(playerId)) return { error: STALE };
  const denied = (await mentorCheck(playerId)) ?? (await switchedOff("mentor.parent_messages", { playerId }));
  if (denied) return { error: denied };
  const mentor = (await getMentor())!;
  const text = cleanText(body);
  if (typeof text === "string") return { error: text };
  const supabase = await createClient();
  const { error } = await supabase.from("mentor_messages").insert({ player_id: playerId, audience: "parents", body: text.body });
  if (error) return { error: friendlyDbError(error) };
  await markRepliesRead(supabase, mentor.userId, playerId, "parents");
  refresh();
  return { error: null };
}

/** She opened a conversation: the answers in it are read (no refresh: the page already shows them). */
export async function markConversationRead(playerId: string, audience: Audience): Promise<Result> {
  if (!isUuid(playerId) || (audience !== "player" && audience !== "parents")) return { error: STALE };
  const mentor = await getMentor();
  if (!mentor) return { error: "Only mentors can do that." };
  const supabase = await createClient();
  await markRepliesRead(supabase, mentor.userId, playerId, audience);
  return { error: null };
}

async function markRepliesRead(supabase: Awaited<ReturnType<typeof createClient>>, mentorId: string, playerId: string, audience: Audience | null) {
  let q = supabase
    .from("mentor_messages")
    .update({ read_at: new Date().toISOString() })
    .eq("mentor_id", mentorId)
    .eq("player_id", playerId)
    .neq("author_role", "mentor")
    .is("read_at", null);
  if (audience) q = q.eq("audience", audience);
  const { error } = await q;
  if (error) console.error("Marking replies read failed:", error.message);
}

/**
 * One message to every player on a team she mentors as a whole (user, 2026-11-23: "message the whole team"): a copy
 * in each player's own conversation (and her banner), written in one go so it's all or nothing. Players whose head
 * coach switched mentor messages off (on any of their teams) are left out. The database checks every row again.
 */
export async function sendTeamMessage(input: {
  teamId: string;
  body?: string;
  photoPath?: string;
  drillId?: string;
  newDrill?: { name?: string; videoUrl?: string; description?: string } | null;
  share?: boolean;
}): Promise<Result & { sent?: number }> {
  if (!isUuid(input.teamId)) return { error: STALE };
  const denied = await mentorCheck(undefined, input.teamId);
  if (denied) return { error: denied };
  const mentor = (await getMentor())!;
  const access = await getMentorAccess();
  const roster = access.rosters.find((r) => r.teamId === input.teamId)?.players ?? [];
  if (roster.length === 0) return { error: "Nobody is on that team's roster yet." };
  const offFor = await Promise.all(roster.map(async (p) => (await getPlayerFeaturesOff(p.id)).has("mentor.messages")));
  const to = roster.filter((_, i) => !offFor[i]).map((p) => p.id);
  if (to.length === 0) return { error: "Message players is turned off for now by the head coach." };
  const supabase = await createClient();

  let drillId = input.drillId;
  if (input.newDrill) {
    const drill = cleanNewDrill(input.newDrill);
    if (typeof drill === "string") return { error: drill };
    const { data, error } = await supabase.from("practice_drills").insert(drill).select("id").single();
    if (error) return { error: error.code === "23505" ? "There's already a drill with that name in the library. Pick it from the list." : friendlyDbError(error) };
    drillId = data.id;
  }
  const message = cleanMessage({ body: input.body, photoPath: input.photoPath, drillId }, mentor.userId);
  if (typeof message === "string") return { error: message };
  const { error } = await supabase.from("mentor_messages").insert(
    to.map((playerId) => ({
      player_id: playerId,
      body: message.body,
      photo_path: message.photoPath,
      drill_id: message.drillId,
      shared_with_coaches: Boolean(input.share),
    })),
  );
  if (error) return { error: friendlyDbError(error) };
  refresh();
  return { error: null, sent: to.length };
}

/** Take back a message she sent (and its photo, unless another message still shows it: a team message shares one). */
export async function deleteMentorMessage(input: { id: string }): Promise<Result> {
  const mentor = await getMentor();
  if (!mentor) return { error: "Only mentors can do that." };
  if (!isUuid(input.id)) return { error: "Unknown message." };
  const supabase = await createClient();
  const { data } = await supabase.from("mentor_messages").select("photo_path").eq("id", input.id).eq("sender_id", mentor.userId).maybeSingle();
  const { error } = await supabase.from("mentor_messages").delete().eq("id", input.id).eq("sender_id", mentor.userId);
  if (error) return { error: friendlyDbError(error) };
  if (data?.photo_path) {
    const { count } = await supabase.from("mentor_messages").select("id", { count: "exact", head: true }).eq("photo_path", data.photo_path);
    if (!count) await supabase.storage.from(MESSAGE_PHOTO_BUCKET).remove([data.photo_path]);
  }
  refresh();
  return { error: null };
}

/** Share a message with the coaches, or make it private again (parents and admins always see it). */
export async function setMessageSharing(_prev: FormState, fd: FormData): Promise<FormState> {
  return runAction(async () => {
    const id = text(fd, "message_id");
    if (!isUuid(id)) return failed(STALE);
    const mentor = await getMentor();
    if (!mentor) return failed("Only mentors can do that.");
    const supabase = await createClient();
    must(await supabase.from("mentor_messages").update({ shared_with_coaches: fd.get("shared") === "1" }).eq("id", id).eq("sender_id", mentor.userId));
    refresh();
  });
}

// ---------------------------------------------------------------------------
// Training on her players' weeks: one player or a group
// ---------------------------------------------------------------------------

export async function addMentorTraining(_prev: FormState, fd: FormData): Promise<FormState> {
  return runAction(async () => {
    const players = [...new Set(fd.getAll("player_id").filter((v): v is string => typeof v === "string" && isUuid(v)))];
    if (players.length === 0) return invalid("player_id", "Pick at least one player.");
    for (const id of players) {
      const denied = (await mentorCheck(id)) ?? (await switchedOff("mentor.training", { playerId: id }));
      if (denied) return failed(denied);
    }
    const mentor = (await getMentor())!;
    const row = mentorTraining(
      { title: fd.get("title"), date: fd.get("date"), note: fd.get("note"), repeat: fd.get("repeat"), until: fd.get("until"), days: fd.getAll("days") },
      mentor.displayName,
    );
    if ("error" in row) return invalid(row.field, row.error);
    const supabase = await createClient();
    must(await supabase.from("player_activities").insert(players.map((player_id) => ({ player_id, ...row }))));
    refresh();
  });
}

/** Removes training she added: one player's date, or the same session for the whole group. */
export async function removeMentorTraining(_prev: FormState, fd: FormData): Promise<FormState> {
  return runAction(async () => {
    const ids = fd.getAll("activity_id").filter((v): v is string => typeof v === "string" && isUuid(v));
    if (ids.length === 0) return failed(STALE);
    const mentor = await getMentor();
    if (!mentor) return failed("Only mentors can do that.");
    const supabase = await createClient();
    must(await supabase.from("player_activities").delete().in("id", ids).eq("source", "mentor").eq("created_by", mentor.userId));
    refresh();
  });
}

// ---------------------------------------------------------------------------
// Working with the coaches: notes and focus areas (one player or the whole team)
// ---------------------------------------------------------------------------

/** The player or team a note or focus area is about, if it's hers; else an error. */
async function scopeOf(fd: FormData): Promise<{ player_id: string | null; team_id: string | null } | FormState> {
  const playerId = text(fd, "player_id");
  const teamId = text(fd, "team_id");
  if (playerId ? !isUuid(playerId) || teamId : !isUuid(teamId)) return failed(STALE);
  const denied =
    (await mentorCheck(playerId ?? undefined, teamId ?? undefined)) ??
    (await switchedOff("mentor.notes", playerId ? { playerId } : { teamId }));
  if (denied) return failed(denied);
  return { player_id: playerId, team_id: playerId ? null : teamId };
}

export async function addMentorNote(_prev: FormState, fd: FormData): Promise<FormState> {
  return runAction(async () => {
    const scope = await scopeOf(fd);
    if ("error" in scope) return scope;
    const note = cleanMentorNote({ kind: fd.get("kind"), body: fd.get("body"), discussedOn: fd.get("discussed_on") });
    if ("error" in note) return invalid(note.field, note.error);
    const mentor = (await getMentor())!;
    const supabase = await createClient();
    must(await supabase.from("mentor_notes").insert({ mentor_id: mentor.userId, ...scope, ...note }));
    refresh();
  });
}

export async function removeMentorNote(_prev: FormState, fd: FormData): Promise<FormState> {
  return runAction(async () => {
    const id = text(fd, "note_id");
    if (!isUuid(id)) return failed(STALE);
    const mentor = await getMentor();
    if (!mentor) return failed("Only mentors can do that.");
    const supabase = await createClient();
    must(await supabase.from("mentor_notes").delete().eq("id", id).eq("author_id", mentor.userId));
    refresh();
  });
}

export async function addMentorFocus(_prev: FormState, fd: FormData): Promise<FormState> {
  return runAction(async () => {
    const scope = await scopeOf(fd);
    if ("error" in scope) return scope;
    const focus = cleanFocus({ title: fd.get("title"), details: fd.get("details"), status: fd.get("status") });
    if ("error" in focus) return invalid(focus.field, focus.error);
    const supabase = await createClient();
    must(await supabase.from("mentor_focus").insert({ ...scope, ...focus }));
    refresh();
  });
}

/** Moves a focus area between "Working on" and "What's working". */
export async function setMentorFocus(_prev: FormState, fd: FormData): Promise<FormState> {
  return runAction(async () => {
    const id = text(fd, "focus_id");
    const status = fd.get("status");
    if (!isUuid(id) || !isFocusStatus(status)) return failed(STALE);
    const mentor = await getMentor();
    if (!mentor) return failed("Only mentors can do that.");
    const supabase = await createClient();
    must(await supabase.from("mentor_focus").update({ status, updated_at: new Date().toISOString() }).eq("id", id).eq("mentor_id", mentor.userId));
    refresh();
  });
}

export async function removeMentorFocus(_prev: FormState, fd: FormData): Promise<FormState> {
  return runAction(async () => {
    const id = text(fd, "focus_id");
    if (!isUuid(id)) return failed(STALE);
    const mentor = await getMentor();
    if (!mentor) return failed("Only mentors can do that.");
    const supabase = await createClient();
    must(await supabase.from("mentor_focus").delete().eq("id", id).eq("mentor_id", mentor.userId));
    refresh();
  });
}

// ---------------------------------------------------------------------------
// Her calendar: which teams' schedules show (user, 2026-11-23; none until she checks one)
// ---------------------------------------------------------------------------

/** Check or uncheck a team she mentors: its practices, events and games show on her calendar and Coming up. */
export async function setCalendarTeam(teamId: string, shown: boolean): Promise<Result> {
  if (!isUuid(teamId)) return { error: STALE };
  const mentor = await getMentor();
  if (!mentor) return { error: "Only mentors can do that." };
  const supabase = await createClient();
  if (shown) {
    const { error } = await supabase.from("mentor_calendar_teams").insert({ team_id: teamId });
    // already checked (another tab) is fine
    if (error && error.code !== "23505") return { error: error.code === "42501" ? "You don't mentor anyone on that team now." : friendlyDbError(error) };
  } else {
    const { error } = await supabase.from("mentor_calendar_teams").delete().eq("mentor_id", mentor.userId).eq("team_id", teamId);
    if (error) return { error: friendlyDbError(error) };
  }
  refresh();
  return { error: null };
}
