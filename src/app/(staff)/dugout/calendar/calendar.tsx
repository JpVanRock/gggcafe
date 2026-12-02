"use client";

// The Coaches Dugout calendar: a month of team events (practices, workouts,
// lessons, meetings) plus games, Monday to Sunday like TWIS. Coaches and admins
// add events ("+ Event" by the month arrows, or + on a day), one time or repeating
// (components/repeat-fields.tsx), and change or remove them; everyone else sees
// them read-only. Every event shows in each player's TWIS for that week.
import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { Field, FormMessage, inputClass, pillButtonClass, pillQuietClass, badgeClass, cardClass, EmptyState, groupLabelClass } from "@/components/ui";
import { EVENT_KINDS, EVENT_KIND_LABEL, clockLabel, parseClock, type EventKind } from "@/lib/dugout";
import { initialFormState, type FormState } from "@/lib/form";
import { deleteCalendarEvent, saveCalendarEvent } from "./actions";
import { SubmitButton } from "@/components/submit-button";
import { RepeatFields } from "@/components/repeat-fields";
import { useBackdropClose } from "@/components/backdrop-close";

export type CalEvent = {
  id: string;
  kind: EventKind;
  title: string | null;
  date: string;
  start: string | null;
  end: string | null;
  location: string | null;
  notes: string | null;
  seriesId: string | null;
  /** "Added by JP" / "Changed by JP" */
  byline: string | null;
  planId: string | null;
  /** a video call (user, 2026-11-14) or a parent sign-up (2026-12-02): its page, and it isn't edited here */
  href?: string | null;
  /** what the link to that page says ("Open the call" by default) */
  hrefLabel?: string;
};
export type CalGame = { id: string; date: string; start: string | null; label: string; place: string | null };

type Mode =
  | { type: "add"; date: string }
  | { type: "event"; event: CalEvent }
  | { type: "game"; game: CalGame }
  | null;

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const longDay = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric" });
const dayLabel = (iso: string) => longDay.format(new Date(`${iso}T00:00:00Z`));

const time = (t: string | null) => {
  const m = parseClock(t);
  return m === null ? null : clockLabel(m).replace(":00 ", " ");
};
const eventTitle = (e: CalEvent) => e.title || EVENT_KIND_LABEL[e.kind];
const KIND_ACCENT: Record<EventKind, string> = {
  practice: "border-l-neon-edge",
  workout: "border-l-pink",
  lesson: "border-l-pink-soft",
  meeting: "border-l-muted",
  other: "border-l-muted",
};

function EventChip({ event, onOpen }: { event: CalEvent; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`block w-full truncate rounded border-l-[3px] bg-navy-800 px-1.5 py-0.5 text-left text-xs leading-5 hover:bg-navy-700 ${KIND_ACCENT[event.kind]}`}
      title={eventTitle(event)}
      // time, title and day, so a weekly event isn't "4 PMSpeed and agility" three times over (design audit A7)
      aria-label={[time(event.start), eventTitle(event), dayLabel(event.date)].filter(Boolean).join(", ")}
    >
      {/* a real space after the time, so screen readers don't hear "4 PMSpeed and agility" (design audit A7) */}
      {time(event.start) && <span className="font-display tabular-nums text-muted">{time(event.start)} </span>}
      <span className="font-semibold">{eventTitle(event)}</span>
    </button>
  );
}

function GameChip({ game, onOpen }: { game: CalGame; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="block w-full truncate rounded bg-pink px-1.5 py-0.5 text-left text-xs leading-5 font-semibold text-on-accent hover:opacity-90"
      title={`Game ${game.label}`}
    >
      {time(game.start) && <span className="font-display tabular-nums">{time(game.start)} </span>}
      {game.label}
    </button>
  );
}

function EventForm({ mode, teamId, onDone }: { mode: { type: "add"; date: string } | { type: "event"; event: CalEvent }; teamId: string; onDone: () => void }) {
  const event = mode.type === "event" ? mode.event : null;
  const [date, setDate] = useState(event?.date ?? (mode.type === "add" ? mode.date : ""));
  const [state, action] = useActionState(async (prev: FormState, fd: FormData) => {
    const result = await saveCalendarEvent(prev, fd);
    if (result.saved) onDone();
    return result;
  }, initialFormState);
  const [delState, deleteAction, deleting] = useActionState(async (prev: FormState, fd: FormData) => {
    const result = await deleteCalendarEvent(prev, fd);
    if (result.saved) onDone();
    return result;
  }, initialFormState);

  return (
    <div className="flex flex-col gap-6">
      <form action={action} className="grid gap-4 sm:grid-cols-2">
        {event ? <input type="hidden" name="id" value={event.id} /> : <input type="hidden" name="team_id" value={teamId} />}
        <Field label="Type">
          <select name="kind" defaultValue={event?.kind ?? "practice"} className={inputClass}>
            {EVENT_KINDS.map((k) => (
              <option key={k} value={k}>
                {EVENT_KIND_LABEL[k]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Title" hint="Optional, e.g. “Hitting practice”">
          <input name="title" maxLength={120} defaultValue={event?.title ?? ""} className={inputClass} />
        </Field>
        <Field label="Date">
          <input type="date" name="event_date" required value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Starts">
            <input type="time" name="start_time" step={300} defaultValue={event?.start ?? ""} className={inputClass} />
          </Field>
          <Field label="Ends">
            <input type="time" name="end_time" step={300} defaultValue={event?.end ?? ""} className={inputClass} />
          </Field>
        </div>
        {!event && <RepeatFields first={date} className="sm:col-span-2" />}
        <Field label="Location">
          <input name="location" defaultValue={event?.location ?? ""} className={inputClass} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Notes">
            <textarea name="notes" rows={2} defaultValue={event?.notes ?? ""} className={inputClass} />
          </Field>
        </div>
        {event?.seriesId && (
          <fieldset className="sm:col-span-2">
            <legend className="mb-1.5 text-sm font-medium">Save changes to</legend>
            <div className="flex flex-wrap gap-4 text-sm">
              <label className="flex items-center gap-1.5">
                <input type="radio" name="scope" value="one" defaultChecked className="accent-pink" /> Only this one
              </label>
              <label className="flex items-center gap-1.5">
                <input type="radio" name="scope" value="following" className="accent-pink" /> This and later ones in the series
              </label>
            </div>
            <p className="mt-1.5 text-xs text-muted">Later ones keep their own dates.</p>
          </fieldset>
        )}
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <SubmitButton variant="pill">{event ? "Save changes" : "Add to calendar"}</SubmitButton>
          <FormMessage error={state.error} fields={state.fields} />
        </div>
      </form>

      {event && (
        <form action={deleteAction} className="flex flex-wrap items-center gap-3 border-t border-navy-700 pt-4">
          <input type="hidden" name="id" value={event.id} />
          {event.seriesId && (
            <fieldset className="flex flex-wrap gap-4 text-sm">
              <legend className="sr-only">Which events to remove</legend>
              <label className="flex items-center gap-1.5">
                <input type="radio" name="scope" value="one" defaultChecked className="accent-pink" /> Only this one
              </label>
              <label className="flex items-center gap-1.5">
                <input type="radio" name="scope" value="following" className="accent-pink" /> This and later ones
              </label>
            </fieldset>
          )}
          <button type="submit" disabled={deleting} className="rounded-full border border-danger/60 px-4 py-1.5 text-sm text-danger hover:bg-danger/10">
            {deleting ? "Removing…" : "Remove from calendar"}
          </button>
          <FormMessage error={delState.error} fields={delState.fields} />
        </form>
      )}
    </div>
  );
}

function Details({ rows }: { rows: [string, string | null][] }) {
  return (
    <dl className="grid gap-3 sm:grid-cols-[8rem_1fr]">
      {rows
        .filter(([, v]) => v)
        .map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="font-sans text-2xs leading-5 font-bold tracking-[0.15em] text-pink-soft uppercase">{label}</dt>
            <dd className="text-sm whitespace-pre-line">{value}</dd>
          </div>
        ))}
    </dl>
  );
}

export function CalendarView({
  teamId,
  month,
  days,
  today,
  events,
  games,
  canEdit,
  offseason = null,
  phases = [],
  heading,
  monthNav,
  children,
}: {
  /** the month's title block, left of the buttons */
  heading: React.ReactNode;
  /** the previous / today / next month links; "+ Event" sits just left of them */
  monthNav: React.ReactNode;
  /** shown between the header and the month (the offseason panel) */
  children?: React.ReactNode;
  teamId: string;
  month: string;
  days: string[];
  today: string;
  events: CalEvent[];
  games: CalGame[];
  canEdit: boolean;
  /** the team's Offseason Training window: its days get a neon edge, the first and last a label */
  offseason?: { startsOn: string; endsOn: string | null } | null;
  /** training phases: the first day of each is labeled, testing weeks get a pink edge */
  phases?: { name: string; testing: boolean; startsOn: string; endsOn: string }[];
}) {
  const [mode, setMode] = useState<Mode>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  // a form (a new event, or one a coach can change) closes only with ✕, Esc or saving: a stray tap on the backdrop
  // shouldn't throw away what they typed (user, 2026-12-02); details close on a real backdrop tap
  const editing = mode?.type === "add" || (mode?.type === "event" && canEdit && !mode.event.href);
  const backdrop = useBackdropClose(dialog, () => {
    if (!editing) setMode(null);
  });
  useEffect(() => {
    if (mode && !dialog.current?.open) dialog.current?.showModal();
    if (!mode && dialog.current?.open) dialog.current.close();
  }, [mode]);

  const byDay = (date: string) => ({
    games: games.filter((g) => g.date === date),
    events: events.filter((e) => e.date === date).sort((a, b) => (a.start ?? "99").localeCompare(b.start ?? "99")),
  });
  const inMonth = (d: string) => d.slice(0, 7) === month;

  let title = "";
  let body: React.ReactNode = null;
  if (mode?.type === "add") {
    title = "New event";
    body = <EventForm key={`add-${mode.date}`} mode={mode} teamId={teamId} onDone={() => setMode(null)} />;
  } else if (mode?.type === "event") {
    const e = mode.event;
    title = eventTitle(e);
    const when = [dayLabel(e.date), [time(e.start), time(e.end)].filter(Boolean).join("–")].filter(Boolean).join(" · ");
    body = e.href ? (
      <div className="flex flex-col gap-4">
        <Details
          rows={[
            ["When", when],
            ["Where", e.location],
            ["About", e.notes],
          ]}
        />
        <Link href={e.href} className="self-start text-sm font-semibold text-link hover:underline">
          {e.hrefLabel ?? "Open the call"} →
        </Link>
      </div>
    ) : canEdit ? (
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted">
          {when}
          {e.byline && ` · ${e.byline}`}
        </p>
        {e.planId && (
          <Link href={`/dugout/plans/${e.planId}`} className="self-start text-sm font-semibold text-link hover:underline">
            Open this day&apos;s practice plan →
          </Link>
        )}
        <EventForm key={`edit-${e.id}`} mode={mode} teamId={teamId} onDone={() => setMode(null)} />
      </div>
    ) : (
      <Details
        rows={[
          ["Type", EVENT_KIND_LABEL[e.kind]],
          ["When", when],
          ["Location", e.location],
          ["Notes", e.notes],
          ["Entered", e.byline],
        ]}
      />
    );
  } else if (mode?.type === "game") {
    const g = mode.game;
    title = `Game ${g.label}`;
    body = (
      <div className="flex flex-col gap-4">
        <Details rows={[["When", [dayLabel(g.date), time(g.start)].filter(Boolean).join(" · ")], ["Where", g.place]]} />
        {/* for the people who can change it (the family and mentor calendars are view only) */}
        {canEdit && (
          <p className="text-xs text-muted">
            Games are added and changed on the{" "}
            <Link href={`/teams/${teamId}`} className="text-link hover:underline">
              team page
            </Link>
            .
          </p>
        )}
      </div>
    );
  }

  const monthDays = days.filter(inMonth);
  const agenda = monthDays.filter((d) => {
    const { games: g, events: e } = byDay(d);
    return g.length + e.length > 0;
  });

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {heading}
        <div className="flex items-center gap-2">
          {canEdit && (
            <button
              type="button"
              onClick={() => setMode({ type: "add", date: today.slice(0, 7) === month ? today : `${month}-01` })}
              className={pillButtonClass}
            >
              + Event
            </button>
          )}
          {monthNav}
        </div>
      </div>
      {children}

      {/* Month grid (tablet and up) */}
      <div className="hidden overflow-hidden rounded-xl border border-navy-700 sm:block">
        <div className="grid grid-cols-7 border-b border-navy-700 bg-navy-900">
          {WEEKDAYS.map((d) => (
            <div key={d} className={`px-2 py-2 text-muted ${groupLabelClass}`}>
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map((date, i) => {
            const { games: g, events: e } = byDay(date);
            const isToday = date === today;
            const off = offseason && date >= offseason.startsOn && (!offseason.endsOn || date <= offseason.endsOn);
            const offLabel = offseason && date === offseason.startsOn ? "Offseason starts" : offseason && date === offseason.endsOn ? "Offseason ends" : null;
            const phaseStart = phases.find((p) => p.startsOn === date);
            const testing = phases.some((p) => p.testing && p.startsOn <= date && date <= p.endsOn);
            return (
              <div
                key={date}
                className={`group relative min-h-28 border-navy-700 p-1.5 ${i % 7 ? "border-l" : ""} ${i >= 7 ? "border-t" : ""} ${
                  inMonth(date) ? "bg-navy-950" : "bg-navy-900/40"
                } ${off ? "shadow-[inset_0_-3px_0_rgb(231_251_6/0.55)]" : ""} ${testing ? "outline outline-1 -outline-offset-1 outline-pink/60" : ""}`}
              >
                <div className="mb-1 flex items-center justify-between">
                  <span
                    className={`grid size-6 place-items-center rounded-full font-display text-xs tabular-nums ${
                      isToday ? "bg-pink font-bold text-on-accent" : inMonth(date) ? "text-ink" : "text-muted"
                    }`}
                  >
                    {Number(date.slice(8))}
                  </span>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => setMode({ type: "add", date })}
                      aria-label={`Add an event on ${dayLabel(date)}`}
                      className="rounded px-1.5 text-sm leading-5 text-muted transition hover:bg-navy-800 hover:text-highlight"
                    >
                      +
                    </button>
                  )}
                </div>
                <div className="flex flex-col gap-1">
                  {/* chips shorten with "…" like event titles instead of running past the cell (design audit P7) */}
                  {offLabel && (
                    <span className={`${badgeClass("neon")} max-w-full`} title={offLabel}>
                      <span className="truncate">{offLabel}</span>
                    </span>
                  )}
                  {phaseStart && (
                    <span className={`${badgeClass("pink")} max-w-full`} title={`${phaseStart.name} begins`}>
                      <span className="truncate">{phaseStart.name} begins</span>
                    </span>
                  )}
                  {g.map((game) => (
                    <GameChip key={game.id} game={game} onOpen={() => setMode({ type: "game", game })} />
                  ))}
                  {e.map((event) => (
                    <EventChip key={event.id} event={event} onOpen={() => setMode({ type: "event", event })} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Day-by-day list (phones) */}
      <div className="flex flex-col gap-3 sm:hidden">
        {agenda.length === 0 ? (
          <EmptyState>Nothing on the calendar this month.</EmptyState>
        ) : (
          agenda.map((date) => {
            const { games: g, events: e } = byDay(date);
            return (
              <section key={date} className={`${cardClass("raised")} p-3`}>
                <h3 className={`mb-2 ${date === today ? "text-highlight" : "text-pink-soft"} ${groupLabelClass}`}>
                  {dayLabel(date)}
                  {date === today && " · Today"}
                  {phases.find((p) => p.startsOn === date) && ` · ${phases.find((p) => p.startsOn === date)!.name} begins`}
                </h3>
                <div className="flex flex-col gap-1.5">
                  {g.map((game) => (
                    <GameChip key={game.id} game={game} onOpen={() => setMode({ type: "game", game })} />
                  ))}
                  {e.map((event) => (
                    <EventChip key={event.id} event={event} onOpen={() => setMode({ type: "event", event })} />
                  ))}
                </div>
              </section>
            );
          })
        )}
      </div>

      <dialog
        ref={dialog}
        aria-label={title || "Calendar event"}
        onClose={() => setMode(null)}
        {...backdrop}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[min(40rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-navy-600 bg-navy-900 p-0 text-ink shadow-2xl backdrop:bg-navy-950/80 backdrop:backdrop-blur-sm"
      >
        <div className="flex max-h-[calc(100dvh-2rem)] flex-col">
          <header className="flex items-start justify-between gap-4 border-b border-navy-700 px-5 py-4">
            <h2 className="text-xl font-semibold tracking-[0.08em] text-highlight uppercase">{title}</h2>
            <button type="button" onClick={() => setMode(null)} className={pillQuietClass} aria-label="Close">
              ✕
            </button>
          </header>
          <div className="overflow-y-auto px-5 py-5">{body}</div>
        </div>
      </dialog>
    </>
  );
}
