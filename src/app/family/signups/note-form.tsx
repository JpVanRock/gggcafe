"use client";

// A parent's note to the coaches on a sign-up (user, 2026-12-02: "a section for a parent to add a note once signed up"):
// once she has a time, until the day. Only coaches and her own parents read it; empty removes it.
import { useActionState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { Field, inputClass } from "@/components/ui";
import { NOTE_MAX } from "@/lib/signups";
import { saveSignupNote, type PickState } from "./actions";

export function SignupNoteForm({ sheetId, playerId, first, prompt, body }: { sheetId: string; playerId: string; first: string; prompt: string | null; body: string | null }) {
  const [state, action] = useActionState<PickState, FormData>(saveSignupNote, { error: null });
  return (
    <form action={action} className="flex flex-col gap-3 border-t border-navy-700 pt-4">
      <input type="hidden" name="sheet_id" value={sheetId} />
      <input type="hidden" name="player_id" value={playerId} />
      <Field label={prompt ?? `Note for the coaches about ${first}`} hint="Optional. Only her coaches and her parents see it. Change it any time before the day.">
        <textarea name="body" rows={3} maxLength={NOTE_MAX} defaultValue={body ?? ""} className={inputClass} />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton variant="secondary">{body ? "Save note" : "Add note"}</SubmitButton>
        {state.error && (
          <span role="alert" className="text-sm text-danger">
            {state.error}
          </span>
        )}
        {!state.error && state.picked && (
          <span role="status" className="text-sm text-muted">
            {state.picked === "saved" ? "Saved. Your coaches will see it." : "Note removed."}
          </span>
        )}
      </div>
    </form>
  );
}
