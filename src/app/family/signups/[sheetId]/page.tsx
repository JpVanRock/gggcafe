import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Card, EmptyState, Loading, PageHeader } from "@/components/ui";
import { Live } from "@/components/live";
import { formatLongDate, todayISO } from "@/lib/dates";
import { isUuid } from "@/lib/softball";
import { loadSignup, loadSignupNotes } from "@/lib/signup-data";
import { clockLabel, rangeLabel, sheetState } from "@/lib/signups";
import { FamilyHeader } from "../../header";
import { firstOf, loadFamily } from "../../family-data";
import { SlotPicker, type PickerSlot } from "../picker";
import { SignupNoteForm } from "../note-form";

export const metadata: Metadata = { title: "Sign-up · GGG.Cafe" };

// The parents' scheduling assistant for one sign-up (user, 2026-12-02): the link a coach copies or emails lands here.
// Each daughter on the team's current roster gets one time, first come, first served; taken times update live.
export default function FamilySignupPage({ params }: PageProps<"/family/signups/[sheetId]">) {
  return (
    <div className="flex flex-1 flex-col">
      <FamilyHeader />
      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <Suspense fallback={<Loading />}>
          <FamilySignup params={params} />
        </Suspense>
      </main>
    </div>
  );
}

async function FamilySignup({ params }: Pick<PageProps<"/family/signups/[sheetId]">, "params">) {
  const { sheetId } = await params;
  const { supabase, daughters, teams } = await loadFamily();
  const signup = isUuid(sheetId) ? await loadSignup(supabase, sheetId) : null;
  const back = { href: "/family", label: "Family page" };
  if (!signup) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Sign-up" back={back} />
        <EmptyState title="This sign-up isn't here">
          The coach may have removed it, or it&apos;s for a team you haven&apos;t joined. Sign-ups show for parents of a team&apos;s current players
          once the coach approves you.
        </EmptyState>
      </div>
    );
  }
  const team = teams.find((t) => t.id === signup.team_id);
  // her parents' notes to the coaches (user, 2026-12-02): only her own daughters' come back (RLS)
  const notes = await loadSignupNotes(supabase, signup.id);
  // her daughters on this team (the family's links name the team; the roster says she's on it now)
  const hers = daughters.filter((d) => d.on_roster && team && d.team_name === team.name);
  const firstName = new Map(hers.map((d) => [d.player_id, firstOf(d.player_name)]));
  const today = todayISO();
  const state = sheetState(signup.on_date, signup.open, today);
  const closed = state === "past";

  const slotsFor = (playerId: string): PickerSlot[] =>
    signup.slots.map((s) => ({
      id: s.id,
      label: clockLabel(s.starts),
      state: !s.player_id ? "open" : s.player_id === playerId ? "hers" : firstName.has(s.player_id) ? "sister" : "taken",
      sister: s.player_id ? firstName.get(s.player_id) : undefined,
    }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={signup.title}
        back={back}
        description={
          <>
            {team?.name ?? "Your team"} · {formatLongDate(signup.on_date)} · {rangeLabel(signup.starts, signup.ends)}
            <br />
            {signup.slot_minutes} minutes each · one time per player, first come, first served
            {signup.location && (
              <>
                <br />
                Where: {signup.location}
              </>
            )}
          </>
        }
      />
      {signup.notes && <p className="max-w-prose text-sm whitespace-pre-line">{signup.notes}</p>}
      {closed && <p className="rounded-xl border border-navy-700 px-4 py-3 text-sm text-muted">This sign-up is over. Times can&apos;t change now.</p>}

      {hers.length === 0 ? (
        <EmptyState>None of your daughters is on {team?.name ?? "this team"}&apos;s current roster, so there&apos;s no time to pick here.</EmptyState>
      ) : (
        hers.map((d) => (
          <Card key={d.player_id} title={hers.length > 1 ? `${firstOf(d.player_name)}'s time` : "Pick your time"}>
            <div className="flex flex-col gap-4">
              <SlotPicker playerId={d.player_id} first={firstOf(d.player_name)} slots={slotsFor(d.player_id)} closed={closed} />
              {signup.slots.some((x) => x.player_id === d.player_id) &&
                (closed ? (
                  notes.get(d.player_id) && (
                    <p className="border-t border-navy-700 pt-4 text-sm whitespace-pre-line">
                      <span className="text-muted">Your note: </span>
                      {notes.get(d.player_id)}
                    </p>
                  )
                ) : (
                  <SignupNoteForm
                    sheetId={signup.id}
                    playerId={d.player_id}
                    first={firstOf(d.player_name)}
                    prompt={signup.note_prompt}
                    body={notes.get(d.player_id) ?? null}
                  />
                ))}
            </div>
          </Card>
        ))
      )}
      <p className="text-xs text-muted">
        Times others take update here as it happens. Need a different day? Ask your coach. It&apos;s on your{" "}
        <Link href={`/family/calendar?team=${signup.team_id}&month=${signup.on_date.slice(0, 7)}`} className="text-link hover:underline">
          team calendar
        </Link>{" "}
        too.
      </p>
      <Live table="signup_slots" column="sheet_id" value={signup.id} />
    </div>
  );
}
