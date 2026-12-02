import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { canEdit, requireStaffPage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isUuid, playerName } from "@/lib/softball";
import { formatLongDate, formatLongDateAt, todayISO } from "@/lib/dates";
import { requestOrigin } from "@/lib/request-origin";
import { loadSignup, loadSignupNotes } from "@/lib/signup-data";
import { SHEET_STATE_LABEL, clockLabel, rangeLabel, sheetState, signupPath } from "@/lib/signups";
import { ActionForm } from "@/components/action-form";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { Badge, Card, Disclosure, TableScroll, tableClass, tdClass, thClass } from "@/components/ui";
import { deleteSignup, freeSignupSlot } from "../../signup-actions";
import { ShareSignup, SignupWordsForm } from "../../signup-forms";

export const metadata: Metadata = { title: "Sign-up · Calendar · Coaches Dugout · GGG.Cafe" };

// One parent sign-up (user, 2026-12-02), for coaches: the link to copy or email, every slot with the family that took
// it, freeing a slot, and changing the title, place and notes or removing it. Every coach reads it; coaches,
// assistants and admins change it.
export default async function SignupPage({ params, searchParams }: PageProps<"/dugout/calendar/signups/[sheetId]">) {
  const user = await requireStaffPage();
  const editor = canEdit(user.staff.role);
  const { sheetId } = await params;
  const { added } = await searchParams;
  if (!isUuid(sheetId)) notFound();
  const supabase = await createClient();
  const signup = await loadSignup(supabase, sheetId);
  if (!signup) notFound();
  const playerIds = [...new Set(signup.slots.flatMap((s) => (s.player_id ? [s.player_id] : [])))];
  const [{ data: team }, { data: players }, origin, notes] = await Promise.all([
    supabase.from("teams").select("id, name").eq("id", signup.team_id).maybeSingle(),
    playerIds.length
      ? supabase.from("players").select("id, first_name, last_name, preferred_name").in("id", playerIds)
      : Promise.resolve({ data: [] as { id: string; first_name: string; last_name: string; preferred_name: string | null }[] }),
    requestOrigin(),
    // the parents' notes (user, 2026-12-02): coaches read every one
    loadSignupNotes(supabase, signup.id),
  ]);
  const nameOf = new Map((players ?? []).map((p) => [p.id, playerName(p)]));
  const state = sheetState(signup.on_date, signup.open, todayISO());
  const taken = signup.slots.length - signup.open;

  return (
    <div className="flex flex-col gap-6">
      <Link href={`/dugout/calendar?team=${signup.team_id}&month=${signup.on_date.slice(0, 7)}`} className="text-sm text-muted hover:text-ink">
        ← Calendar{team ? ` · ${team.name}` : ""}
      </Link>
      {added && (
        <p role="status" className="rounded-xl border border-neon-edge/60 bg-neon/10 px-4 py-3 text-sm font-semibold">
          Added. It&apos;s on the team calendar and parents&apos; family pages. Copy the link or email it to the parents below.
        </p>
      )}
      <header className="flex flex-col gap-3 rounded-2xl border border-navy-700 bg-navy-900/70 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-sans text-xs tracking-[0.25em] text-pink-soft uppercase">{team?.name ?? "Team"} · Parent sign-up</p>
            <h2 className="mt-1 text-3xl leading-tight font-bold tracking-tight break-words text-highlight uppercase">{signup.title}</h2>
            <p className="mt-1 text-sm text-muted">
              {formatLongDate(signup.on_date)} · {rangeLabel(signup.starts, signup.ends)} · {signup.slot_minutes}-minute slots
              {signup.location && ` · ${signup.location}`}
            </p>
          </div>
          <Badge tone={state === "open" ? "neon" : state === "full" ? "pink" : "neutral"}>{SHEET_STATE_LABEL[state]}</Badge>
        </div>
        {signup.notes && <p className="text-sm whitespace-pre-line">{signup.notes}</p>}
        {signup.note_prompt && (
          <p className="text-sm text-muted">
            Your question for parents: <span className="text-ink">{signup.note_prompt}</span>
          </p>
        )}
        <p className="font-display text-sm tabular-nums">
          <span className="text-2xl font-bold text-highlight">{taken}</span> of {signup.slots.length} times taken
        </p>
      </header>

      {state !== "past" && (
        <Card title="Send it to parents">
          <ShareSignup
            sheetId={signup.id}
            url={`${origin}${signupPath(signup.id)}`}
            emailedAt={signup.emailed_at ? formatLongDateAt(signup.emailed_at) : null}
          />
        </Card>
      )}

      <Card title="Times">
        <TableScroll label="Times and who took them">
          <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>Time</th>
                <th className={thClass}>Taken by</th>
                <th className={thClass}>
                  <span className="sr-only">Free it</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {signup.slots.map((s) => {
                const who = s.player_id ? (nameOf.get(s.player_id) ?? "A player") : null;
                return (
                  <tr key={s.id}>
                    <td className={`${tdClass} font-display whitespace-nowrap tabular-nums`}>{rangeLabel(s.starts, s.ends)}</td>
                    <td className={tdClass}>
                      {who ? `${who}'s family` : <span className="text-muted">Open</span>}
                      {s.player_id && notes.get(s.player_id) && (
                        <p className="mt-1 border-l-2 border-pink/70 pl-2 text-sm whitespace-pre-line text-muted">{notes.get(s.player_id)}</p>
                      )}
                    </td>
                    <td className={`${tdClass} text-right`}>
                      {who && editor && (
                        <ActionForm action={freeSignupSlot} className="flex justify-end">
                          <input type="hidden" name="slot_id" value={s.id} />
                          <ConfirmSubmit
                            message={`Free ${clockLabel(s.starts)}? ${who}'s family loses this time and can pick again while times are open.`}
                            confirmLabel="Free it"
                            label={`Free it: ${clockLabel(s.starts)}`}
                            className="text-sm font-semibold text-link hover:underline"
                          >
                            Free it
                          </ConfirmSubmit>
                        </ActionForm>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableScroll>
      </Card>

      {editor && (
        <section aria-label="Change or remove" className="flex flex-col">
          <Disclosure summary="Change the title, place, notes or question">
            <SignupWordsForm id={signup.id} title={signup.title} location={signup.location} notes={signup.notes} notePrompt={signup.note_prompt} />
          </Disclosure>
          <div className="border-t border-navy-700 pt-4">
            <ActionForm action={deleteSignup} className="flex flex-wrap items-center gap-3">
              <input type="hidden" name="id" value={signup.id} />
              <input type="hidden" name="team_id" value={signup.team_id} />
              <ConfirmSubmit
                message={`Remove "${signup.title}"? It comes off the calendars${taken ? `, and the ${taken} famil${taken === 1 ? "y" : "ies"} with a time lose it` : ""}. This can't be undone.`}
                confirmLabel="Remove"
                tone="danger"
                className="text-sm font-semibold text-danger hover:underline"
              >
                Remove this sign-up
              </ConfirmSubmit>
              <span className="text-xs text-muted">To change the day or times, remove it and add a new one.</span>
            </ActionForm>
          </div>
        </section>
      )}
    </div>
  );
}
