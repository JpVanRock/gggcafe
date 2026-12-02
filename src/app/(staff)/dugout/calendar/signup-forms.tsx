"use client";

// Parent sign-ups (user, 2026-12-02), the coaches' forms: a new sign-up (title, day, start, end and slot length,
// with a live line saying what it makes), the link to copy or email, and the title / place / notes change.
import { useActionState, useState } from "react";
import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/submit-button";
import { Field, fieldClass, inputClass, secondaryButtonClass } from "@/components/ui";
import { LOCATION_MAX, NOTES_MAX, PROMPT_MAX, SLOT_MINUTES, TITLE_MAX, blockProblem, blockSummary } from "@/lib/signups";
import { createSignup, emailSignup, updateSignup, type EmailSignupState } from "./signup-actions";

export function SignupForm({ teamId, today }: { teamId: string; today: string }) {
  const [starts, setStarts] = useState("18:00");
  const [ends, setEnds] = useState("20:00");
  const [minutes, setMinutes] = useState(15);
  const summary = blockSummary(starts, ends, minutes);
  const problem = starts && ends ? blockProblem(starts, ends, minutes) : null;
  return (
    <ActionForm action={createSignup} className="flex flex-col gap-4">
      <input type="hidden" name="team_id" value={teamId} />
      <Field label="Title" hint="What parents are signing up for, e.g. Parent meetings or Hitting evaluations." required>
        <input name="title" required maxLength={TITLE_MAX} className={inputClass} placeholder="Parent meetings" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Day" required>
          <input type="date" name="on_date" required min={today} defaultValue={today} className={inputClass} />
        </Field>
        <Field label="Start" required>
          <input type="time" name="starts" required value={starts} onChange={(e) => setStarts(e.target.value)} className={inputClass} />
        </Field>
        <Field label="End" required>
          <input type="time" name="ends" required value={ends} onChange={(e) => setEnds(e.target.value)} className={inputClass} />
        </Field>
        <Field label="Each slot" required>
          <select name="slot_minutes" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className={inputClass}>
            {SLOT_MINUTES.map((m) => (
              <option key={m} value={m}>
                {m} minutes
              </option>
            ))}
          </select>
        </Field>
      </div>
      <p aria-live="polite" className={`text-sm ${problem ? "text-danger" : "text-muted"}`}>
        {problem ? problem.message : summary ? `This makes ${summary}.` : ""}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Where" hint="Optional.">
          <input name="location" maxLength={LOCATION_MAX} className={inputClass} placeholder="Field house, or a video call" />
        </Field>
        <Field label="Notes for parents" hint="Optional: what to bring, what you'll cover.">
          <textarea name="notes" rows={2} maxLength={NOTES_MAX} className={inputClass} />
        </Field>
      </div>
      <Field label="Question for parents" hint="Optional. Parents who take a time see it above a note box; only coaches read their notes.">
        <input name="note_prompt" maxLength={PROMPT_MAX} className={inputClass} placeholder="What would you like to cover?" />
      </Field>
      <p className="text-xs text-muted">
        Parents of the team&apos;s players see it on their family page and calendar. Each family takes one time per player, first come, first served.
        The day and times can&apos;t change once it&apos;s saved, because parents book them.
      </p>
      <div>
        <SubmitButton pendingLabel="Adding…">Add sign-up</SubmitButton>
      </div>
    </ActionForm>
  );
}

/** The link to the sign-up, to copy, and the button that emails it to the team's parents. */
export function ShareSignup({ sheetId, url, emailedAt }: { sheetId: string; url: string; emailedAt: string | null }) {
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const [state, action] = useActionState<EmailSignupState, FormData>(emailSignup, { error: null });
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied("yes");
    } catch {
      setCopied("no");
    }
  }
  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">Link to this sign-up</span>
        <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} className={`${fieldClass} w-full text-xs`} />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={copy} className={secondaryButtonClass}>
          Copy link
        </button>
        <form action={action} className="flex flex-wrap items-center gap-3">
          <input type="hidden" name="id" value={sheetId} />
          <SubmitButton pendingLabel="Sending…">Email parents</SubmitButton>
        </form>
      </div>
      <p aria-live="polite" className="text-sm">
        {copied === "yes" && <span className="text-muted">Copied. Paste it in a text or your team chat.</span>}
        {copied === "no" && <span className="text-danger">Couldn&apos;t copy here: select the link above and copy it.</span>}
      </p>
      {state.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
      {state.sent !== undefined && !state.error && (
        <p role="status" className="text-sm">
          On its way to {state.sent} parent{state.sent === 1 ? "" : "s"}, one email each. Nobody sees anyone else&apos;s address.
        </p>
      )}
      <p className="text-xs text-muted">
        Email goes to the parents of the team&apos;s current players who&apos;ve joined GGG.Cafe, one email each.
        {emailedAt ? ` Last emailed ${emailedAt}.` : ""} A second click within 10 minutes doesn&apos;t send it again.
      </p>
    </div>
  );
}

/** The title, place, notes and question for parents (the day and times stay). */
export function SignupWordsForm({
  id,
  title,
  location,
  notes,
  notePrompt,
}: {
  id: string;
  title: string;
  location: string | null;
  notes: string | null;
  notePrompt: string | null;
}) {
  return (
    <ActionForm action={updateSignup} className="flex flex-col gap-4 pb-4">
      <input type="hidden" name="id" value={id} />
      <Field label="Title" required>
        <input name="title" required maxLength={TITLE_MAX} defaultValue={title} className={inputClass} />
      </Field>
      <Field label="Where" hint="Optional.">
        <input name="location" maxLength={LOCATION_MAX} defaultValue={location ?? ""} className={inputClass} />
      </Field>
      <Field label="Notes for parents" hint="Optional.">
        <textarea name="notes" rows={3} maxLength={NOTES_MAX} defaultValue={notes ?? ""} className={inputClass} />
      </Field>
      <Field label="Question for parents" hint="Optional. Shown above the note box parents get once they have a time.">
        <input name="note_prompt" maxLength={PROMPT_MAX} defaultValue={notePrompt ?? ""} className={inputClass} />
      </Field>
      <div>
        <SubmitButton>Save changes</SubmitButton>
      </div>
    </ActionForm>
  );
}
