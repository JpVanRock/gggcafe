// The job worker's pure parts (docs/architecture/jobs.md): which jobs exist, what they carry, and
// the emails they send. No imports, so the unit tests can check them.

// email.error_alert (user, 2026-11-14): a new error, or one back after it was resolved, emails the admins
// email.mentor_message (user, 2026-11-23): a message in a mentor's conversation with a player's parents
// email.signup_sheet (user, 2026-12-02): a coach emails the team's parents the link to a sign-up
export const JOB_KINDS = ["email.video_call", "zoom.delete_meeting", "email.error_alert", "email.mentor_message", "email.signup_sheet"] as const;
export type JobKind = (typeof JOB_KINDS)[number];

export function isJobKind(value: unknown): value is JobKind {
  return JOB_KINDS.some((k) => k === value);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A job's payload, checked: what the handler for its kind needs, or null when it's malformed. */
export function jobPayload(
  kind: JobKind,
  payload: unknown,
):
  | { callId: string; event: "booked" | "cancelled" }
  | { callId: string; meetingId: string }
  | { fingerprint: string }
  | { messageId: string }
  | { sheetId: string; sender: string }
  | null {
  if (!payload || typeof payload !== "object") return null;
  const p = payload as Record<string, unknown>;
  if (kind === "email.error_alert") return typeof p.fingerprint === "string" && /^[0-9a-f]{16}$/.test(p.fingerprint) ? { fingerprint: p.fingerprint } : null;
  if (kind === "email.mentor_message") return typeof p.message_id === "string" && UUID.test(p.message_id) ? { messageId: p.message_id } : null;
  if (kind === "email.signup_sheet") {
    if (typeof p.sheet_id !== "string" || !UUID.test(p.sheet_id)) return null;
    return { sheetId: p.sheet_id, sender: typeof p.sender === "string" && p.sender.trim() ? p.sender.trim().slice(0, 80) : "Your coach" };
  }
  if (typeof p.call_id !== "string" || !UUID.test(p.call_id)) return null;
  if (kind === "email.video_call") return p.event === "booked" || p.event === "cancelled" ? { callId: p.call_id, event: p.event } : null;
  return typeof p.meeting_id === "string" && /^[0-9]{9,12}$/.test(p.meeting_id) ? { callId: p.call_id, meetingId: p.meeting_id } : null;
}

const escape = (value: string) => value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/**
 * A sign-up's link, emailed to the team's parents by a coach (user, 2026-12-02). `when` is already written out
 * ("Tue, Dec 9 · 6:00–8:00 PM"); `url` is the sign-up page, where they pick a time. One email per parent.
 */
export function signupSheetEmail(s: {
  sender: string;
  team: string;
  title: string;
  when: string;
  slotMinutes: number;
  openSlots: number;
  location: string | null;
  notes: string | null;
  url: string;
}): { subject: string; text: string; html: string } {
  const subject = `Pick a time: ${s.title} (${s.team})`.slice(0, 120);
  const lines = [
    `${s.sender} opened a sign-up for ${s.team} on GGG.Cafe.`,
    `What: ${s.title}`,
    `When: ${s.when}, in ${s.slotMinutes}-minute slots`,
    ...(s.location ? [`Where: ${s.location}`] : []),
    `Each family picks one time per player, first come, first served. ${s.openSlots} time${s.openSlots === 1 ? " is" : "s are"} still open.`,
  ];
  const notes = s.notes ? `<p style="margin:16px 0;padding-left:12px;border-left:3px solid #FE1F7C">${escape(s.notes).replace(/\n/g, "<br>")}</p>` : "";
  const outro = "Replies to this email aren't read; ask your coach directly.";
  return {
    subject,
    text: [...lines, ...(s.notes ? [s.notes] : []), `Pick your time: ${s.url}`, outro].join("\n\n"),
    html: `${lines.map((l) => `<p>${escape(l)}</p>`).join("")}${notes}<p><a href="${escape(s.url)}">Pick your time</a></p><p>${escape(outro)}</p>`,
  };
}

/**
 * A message in a mentor's conversation with a player's parents (user, 2026-11-23): the mentor's goes to her parents,
 * a parent's to the mentor. The message itself is in the email; `url` is where they answer (the family page's mentors
 * page, or the mentor's Messages). Replies to the email aren't read (it comes from noreply).
 */
export function mentorMessageEmail(m: {
  /** the mentor wrote it, to her parents */
  toParents: boolean;
  authorName: string;
  mentorName: string;
  player: string;
  body: string;
  url: string;
}): { subject: string; text: string; html: string } {
  const intro = m.toParents
    ? [`${m.mentorName}, ${m.player}'s mentor, wrote to you on GGG.Cafe:`]
    : [`Hi ${m.mentorName},`, `${m.authorName}, ${m.player}'s parent, wrote to you on GGG.Cafe:`];
  const outro = m.toParents
    ? `Answer on your family page on GGG.Cafe. ${m.player} doesn't see your conversation with her mentor. Replies to this email aren't read.`
    : `Answer from Messages on GGG.Cafe. ${m.player} doesn't see your conversation with her parents. Replies to this email aren't read.`;
  const subject = (m.toParents ? `${m.mentorName} wrote to you about ${m.player}` : `${m.authorName} (${m.player}'s parent) wrote to you`).slice(0, 120);
  const quoted = `<blockquote style="margin:16px 0;padding-left:12px;border-left:3px solid #FE1F7C">${escape(m.body).replace(/\n/g, "<br>")}</blockquote>`;
  return {
    subject,
    text: [...intro, m.body, outro, m.url].join("\n\n"),
    html: `${intro.map((l) => `<p>${escape(l)}</p>`).join("")}${quoted}<p>${escape(outro)}</p><p><a href="${escape(m.url)}">${m.toParents ? "Open the family page" : "Open Messages"}</a></p>`,
  };
}

/**
 * The email a mentor gets when a head coach invites them to a video call, and when that call is cancelled (user,
 * 2026-11-22: "Also email invited mentors when a call is booked"). `callUrl` is the call page, `mentorUrl` their
 * mentor home. A mentor works with every player on the call, so it can name the first one.
 */
export function mentorCallEmail(call: {
  mentor: string;
  player: string;
  /** how many other players are on the call; 0 for one-on-one */
  others: number;
  hostName: string;
  topic: string;
  when: string;
  minutes: number;
  cancelled: boolean;
  callUrl: string;
  mentorUrl: string;
}): { subject: string; text: string; html: string } {
  const kind = call.others > 0 ? "group video call" : "video call";
  const withWho = call.others > 0 ? `${call.player} and ${call.others} other player${call.others === 1 ? "" : "s"}` : call.player;
  const host = `${call.hostName} (head coach)`;
  const details = [`What: ${call.topic}`, `When: ${call.when} (${call.minutes} minutes)`];
  if (call.cancelled) {
    const lines = [`Hi ${call.mentor},`, `The ${kind} with ${withWho} that ${host} invited you to is cancelled.`, ...details];
    return {
      subject: `Video call cancelled: ${call.when}`,
      text: [...lines, `Your mentor home on GGG.Cafe: ${call.mentorUrl}`].join("\n\n"),
      html: `${lines.map((l) => `<p>${escape(l)}</p>`).join("")}<p><a href="${escape(call.mentorUrl)}">Open your mentor home</a></p>`,
    };
  }
  const lines = [
    `Hi ${call.mentor},`,
    `${host} invited you to a ${kind} with ${withWho}.`,
    ...details,
    "It's on your mentor calendar on GGG.Cafe. Join from the call page: it opens 10 minutes before the start. Her parents are invited too, and calls aren't recorded.",
  ];
  return {
    subject: `Video call invite: ${withWho}, ${call.when}`,
    text: [...lines, call.callUrl].join("\n\n"),
    html: `${lines.map((l) => `<p>${escape(l)}</p>`).join("")}<p><a href="${escape(call.callUrl)}">Open the call page</a></p>`,
  };
}

/**
 * The email her parents get when a video call is booked or cancelled. `when` is already in the
 * team's time zone ("Tue, Nov 17 · 7:00 PM"); `familyUrl` is the family page on this site.
 */
export function videoCallEmail(call: {
  player: string;
  hostName: string;
  hostKind: string;
  topic: string;
  when: string;
  minutes: number;
  cancelled: boolean;
  familyUrl: string;
  /** how many other players are on a group call (user, 2026-11-14); 0 for one-on-one */
  others?: number;
}): { subject: string; text: string; html: string } {
  const host = `${call.hostName} (${call.hostKind === "mentor" ? "mentor" : "head coach"})`;
  const others = call.others ?? 0;
  const kind = others > 0 ? "group video call" : "video call";
  const withWho = others > 0 ? `${call.player} and ${others} other player${others === 1 ? "" : "s"}` : call.player;
  if (call.cancelled) {
    const subject = `Video call cancelled: ${call.player}, ${call.when}`;
    const lines = [
      `The ${kind} ${host} booked with ${withWho} is cancelled.`,
      `What: ${call.topic}`,
      `When: ${call.when} (${call.minutes} minutes)`,
      `Your family page on GGG.Cafe shows her calls: ${call.familyUrl}`,
    ];
    return { subject, text: lines.join("\n\n"), html: lines.map((l) => `<p>${escape(l)}</p>`).join("") };
  }
  const subject = `Video call booked: ${call.player}, ${call.when}`;
  const lines = [
    `${host} booked a ${kind} with ${withWho}.`,
    `What: ${call.topic}`,
    `When: ${call.when} (${call.minutes} minutes)`,
    "You're invited to every call. Join from your family page on GGG.Cafe: the call opens 10 minutes before it starts. Calls aren't recorded.",
  ];
  return {
    subject,
    text: [...lines, call.familyUrl].join("\n\n"),
    html: `${lines.map((l) => `<p>${escape(l)}</p>`).join("")}<p><a href="${escape(call.familyUrl)}">Open the family page</a></p>`,
  };
}

/**
 * The email the admins get about a new error (or one back after it was resolved), user 2026-11-14. The
 * message is the grouped one from the database: ids and emails already taken out. `healthUrl` is /health.
 */
export function errorAlertEmail(err: { source: string; name: string; message: string; route: string | null; count: number; healthUrl: string }): {
  subject: string;
  text: string;
  html: string;
} {
  const subject = `New error on GGG.Cafe: ${err.name}`.slice(0, 120);
  const lines = [
    "Something went wrong on GGG.Cafe that hasn't happened before, or came back after it was marked resolved.",
    `What: ${err.name}: ${err.message}`,
    `Where: ${err.route ?? "no page recorded"} (${err.source})`,
    `Seen ${err.count} time${err.count === 1 ? "" : "s"} so far.`,
    "See it, and mark it resolved, on Site health. You get at most one email a day per error, and 10 a day in all.",
  ];
  return {
    subject,
    text: [...lines, err.healthUrl].join("\n\n"),
    html: `${lines.map((l) => `<p>${escape(l)}</p>`).join("")}<p><a href="${escape(err.healthUrl)}">Open Site health</a></p>`,
  };
}
