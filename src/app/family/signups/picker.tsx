"use client";

// The parents' scheduling assistant (user, 2026-12-02): every time on a sign-up as a button. An open one takes it for
// her; hers is marked; a sister's says whose; another family's says Taken. Taking another open time moves her there.
import { useActionState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { giveBackSignupSlot, pickSignupSlot, type PickState } from "./actions";

export type PickerSlot = {
  id: string;
  label: string;
  /** open; hers; a sister's (named); another family's */
  state: "open" | "hers" | "sister" | "taken";
  sister?: string;
};

export function SlotPicker({ playerId, first, slots, closed }: { playerId: string; first: string; slots: PickerSlot[]; closed: boolean }) {
  const [state, pick] = useActionState<PickState, FormData>(pickSignupSlot, { error: null });
  const [backState, giveBack] = useActionState<PickState, FormData>(giveBackSignupSlot, { error: null });
  const hers = slots.find((s) => s.state === "hers");
  const anyOpen = slots.some((s) => s.state === "open");
  return (
    <div className="flex flex-col gap-3">
      {hers ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neon-edge/70 bg-neon/10 px-4 py-3">
          <p className="text-sm">
            <span className="font-semibold">{first}&apos;s time:</span>{" "}
            <span className="font-display text-lg font-bold text-highlight tabular-nums">{hers.label}</span>
          </p>
          {!closed && (
            <form action={giveBack}>
              <input type="hidden" name="slot_id" value={hers.id} />
              <ConfirmSubmit
                message={`Give back ${hers.label}? Another family can take it, and you can pick again while times are open.`}
                confirmLabel="Give it back"
                className="text-sm font-semibold text-ink underline underline-offset-2 hover:text-link"
              >
                Give it back
              </ConfirmSubmit>
            </form>
          )}
        </div>
      ) : (
        !closed && <p className="text-sm text-muted">{anyOpen ? `Tap an open time to take it for ${first}.` : "Every time is taken. Ask your coach about another time."}</p>
      )}
      {hers && !closed && anyOpen && <p className="text-sm text-muted">To switch, tap another open time.</p>}

      <form action={pick} aria-label={`Times for ${first}`} className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        <input type="hidden" name="player_id" value={playerId} />
        {slots.map((s) =>
          s.state === "open" && !closed ? (
            <SubmitButton
              key={s.id}
              name="slot_id"
              value={s.id}
              variant="secondary"
              pendingLabel="Taking…"
              className="min-h-14 w-full justify-center tabular-nums"
            >
              <span className="flex flex-col items-center leading-tight">
                <span className="font-semibold">{s.label}</span>{" "}
                <span className="text-2xs tracking-wider text-muted uppercase">Open</span>
              </span>
              <span className="sr-only">: take it for {first}</span>
            </SubmitButton>
          ) : (
            <div
              key={s.id}
              aria-current={s.state === "hers" ? "true" : undefined}
              className={`flex min-h-14 flex-col items-center justify-center rounded-md border px-3 py-1.5 text-center text-sm leading-tight tabular-nums ${
                s.state === "hers" ? "border-neon-edge bg-neon font-bold text-on-accent" : "border-navy-700 text-muted"
              }`}
            >
              <span>{s.label}</span>
              <span className="text-2xs tracking-wider uppercase">
                {s.state === "hers" ? first : s.state === "sister" ? s.sister : s.state === "open" ? "Open" : "Taken"}
              </span>
            </div>
          ),
        )}
      </form>
      {(state.error || backState.error) && (
        <p role="alert" className="text-sm text-danger">
          {state.error ?? backState.error}
        </p>
      )}
      {state.picked && !state.error && hers?.id === state.picked && (
        <p role="status" className="text-sm font-semibold">
          You&apos;re set: {first} has {hers.label}.
        </p>
      )}
    </div>
  );
}
