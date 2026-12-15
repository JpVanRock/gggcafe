// The mental-game tools on her Mental GP page (Standard, Phase 1): intensity checks against her zone, the monthly
// self-scan, guided sessions and the practice journal, with the Mental GP lessons first (`MentalLessons`; her own
// Mental GP page puts them at the top, above her plan). (My signals, green / yellow / red, was archived 2026-11-23,
// user: hidden, its answers kept in the database.) Server component; the forms are in mental-game-client.tsx.
import Link from "next/link";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { Disclosure, eyebrowClass, cardClass, buttonStyles } from "@/components/ui";
import { formatDay } from "@/lib/dates";
import {
  CONTEXT_LABEL, DEFAULT_ZONE, GUIDED_SESSIONS, SCAN_LABELS, SCAN_SKILLS, monthStart, scanAverage, scanChange, scanExtremes, zoneStatus,
} from "@/lib/mental";
import { removeIntensityCheck } from "./mental-actions";
import { IntensityForm, ScanForm, ZoneForm } from "./mental-game-client";
import type { IntensityCheck, MentalScan } from "./mental-data";
import type { MentalPlan } from "./shared";
import { DetailHeading } from "./menu";
import { ActionForm } from "@/components/action-form";
import { OutlineText } from "@/components/athletic";
import { MENTAL_LESSONS, lessonNumber, lessonsDone as countDone, nextLesson, twoDigits } from "@/lib/mental-lessons";
import type { fiveWinsScore } from "@/lib/five-wins";

const monthName = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short" });

/** A section of the Mental GP page: a rule above it (none on the page's first), a small heading and a note. */
export function Section({
  id,
  title,
  note,
  first = false,
  children,
}: {
  id?: string;
  title: string;
  note?: string;
  first?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className={`flex scroll-mt-24 flex-col gap-4 ${first ? "" : "border-t border-navy-700 pt-8"}`}>
      <div>
        <DetailHeading>{title}</DetailHeading>
        {note && <p className="-mt-1 text-sm text-muted">{note}</p>}
      </div>
      {children}
    </section>
  );
}

/** The Mental GP lessons: progress, "Up next" (a lesson for her weakest self-scan skills) and all of them. At the top of
 * her Mental GP page (user, 2026-12-15: "move the lessons to the top of the page"); first in MentalTools elsewhere. */
export function MentalLessons({
  playerId,
  scans,
  lessonsDone,
  first = false,
}: {
  playerId: string;
  scans: MentalScan[];
  lessonsDone: string[];
  /** the page's first section: no rule above it */
  first?: boolean;
}) {
  const latest = scans[0] ?? null;
  const base = `/players/${playerId}/mental`;
  const finished = new Set(lessonsDone);
  const doneCount = countDone(finished);
  // Up next: a lesson for her weakest self-scan skills (weakest first; her top scores and a flat scan don't count)
  const top = latest ? Math.max(...latest.scores) : 0;
  const weakSkills = latest
    ? SCAN_SKILLS.map((s, i) => ({ key: s.key, score: latest.scores[i] }))
        .filter((s) => s.score < top)
        .sort((a, b) => a.score - b.score)
        .map((s) => s.key)
    : [];
  const upNext = nextLesson(finished, weakSkills);
  const upNextSkill = upNext?.skill ? SCAN_SKILLS.find((s) => s.key === upNext.skill)?.name : null;

  return (
    <Section
      id="lessons"
      first={first}
      title="Lessons"
      note="Nine short lessons for the moments that test you. Read one, rep it at practice, answer its question to finish it."
    >
      <div className="flex items-center gap-3">
        <div
          className="h-2 max-w-64 flex-1 overflow-hidden rounded-full bg-navy-700"
          role="progressbar"
          aria-label="Lessons finished"
          aria-valuemin={0}
          aria-valuemax={MENTAL_LESSONS.length}
          aria-valuenow={doneCount}
        >
          <span className="block h-full bg-neon" style={{ width: `${(doneCount / MENTAL_LESSONS.length) * 100}%` }} />
        </div>
        <span className="font-display text-sm font-bold tabular-nums">
          {doneCount} of {MENTAL_LESSONS.length} done
        </span>
      </div>
      {upNext && (
        <Link
          href={`${base}/lessons/${upNext.lesson.slug}`}
          className="flex flex-col gap-2 rounded-2xl border border-neon-edge/40 bg-neon/5 p-4 transition hover:border-pink sm:flex-row sm:items-center sm:justify-between"
        >
          <span>
            <span className={`${eyebrowClass} block`}>Up next</span>
            <span className="mt-1 block font-display text-lg leading-tight font-bold tracking-wide text-highlight uppercase">
              Lesson {lessonNumber(upNext.lesson.slug)} · {upNext.lesson.title}
            </span>
            <span className="mt-1 block text-sm text-muted">
              {upNextSkill
                ? `It builds ${upNextSkill}, one of the lowest scores on the latest self-scan.`
                : latest
                  ? "Next in order."
                  : "Next in order. After a monthly self-scan, this points to the skill to work on most."}
            </span>
          </span>
          <span className="shrink-0 text-sm font-semibold text-link">
            {finished.size ? "Keep going" : "Start"} <span aria-hidden="true">→</span>
          </span>
        </Link>
      )}
      <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {MENTAL_LESSONS.map((l, i) => (
          <li key={l.slug}>
            <Link
              href={`${base}/lessons/${l.slug}`}
              className="relative flex h-full flex-col gap-1.5 overflow-hidden rounded-2xl border border-navy-600 bg-navy-900/70 p-4 transition hover:border-pink hover:bg-navy-800"
            >
              <OutlineText className="absolute -top-1 right-2 text-5xl">{twoDigits(i + 1)}</OutlineText>
              <span className={`${eyebrowClass} relative flex flex-wrap items-center gap-2 pr-12`}>
                <span>
                  Lesson {i + 1} · {l.minutes} min
                </span>
                {finished.has(l.slug) && <span className="rounded bg-neon px-1.5 py-px font-bold text-on-accent">Done</span>}
              </span>
              <span className="relative pr-10 font-display text-lg leading-tight font-bold tracking-wide text-highlight uppercase">{l.title}</span>
              <span className="text-sm text-muted">{l.summary}</span>
            </Link>
          </li>
        ))}
      </ol>
    </Section>
  );
}

export function MentalTools({
  playerId,
  plan,
  checks,
  scans,
  guides,
  lessonsDone,
  today,
  canEdit,
  lessons = true,
}: {
  playerId: string;
  plan: MentalPlan | null;
  checks: IntensityCheck[];
  scans: MentalScan[];
  guides: string[];
  lessonsDone: string[];
  today: string;
  canEdit: boolean;
  /** false where the page shows <MentalLessons> on its own (her Mental GP page: lessons at the top, user 2026-12-15) */
  lessons?: boolean;
}) {
  const zone = { low: plan?.zone_low ?? null, high: plan?.zone_high ?? null };
  const thisMonth = scans.find((s) => s.month === monthStart(today)) ?? null;
  const latest = scans[0] ?? null;
  const previous = scans[1] ?? null;
  const base = `/players/${playerId}/mental`;
  return (
    <div className="flex flex-col gap-10">
      {lessons && <MentalLessons playerId={playerId} scans={scans} lessonsDone={lessonsDone} />}

      {/* Intensity -------------------------------------------------------------- */}
      <Section id="intensity" title="Intensity check" note="Before games and practices: rate yourself 1 to 10 and compare it with your zone.">
        <p className="text-sm">
          <span className="text-muted">My zone: </span>
          <span className="font-display font-bold text-highlight tabular-nums">
            {zone.low && zone.high ? `${zone.low}–${zone.high}` : `not set (using ${DEFAULT_ZONE.low}–${DEFAULT_ZONE.high})`}
          </span>
        </p>
        {canEdit && (
          <Disclosure summary="Set my zone">
            <ZoneForm playerId={playerId} zone={zone} />
          </Disclosure>
        )}
        {canEdit && <IntensityForm playerId={playerId} zone={zone} />}
        {checks.length > 0 ? (
          <div className="flex flex-col gap-3">
            <div className={`${cardClass("inset")} relative flex h-28 items-end gap-1.5 px-3 pt-3 pb-2`} aria-hidden>
              {/* her zone as a band */}
              <span
                className="absolute inset-x-0 border-y border-dashed border-neon-edge/40 bg-neon/5"
                style={{ bottom: `${((zone.low ?? DEFAULT_ZONE.low) - 1) * 10 + 8}%`, height: `${((zone.high ?? DEFAULT_ZONE.high) - (zone.low ?? DEFAULT_ZONE.low) + 1) * 9}%` }}
              />
              {[...checks].reverse().map((c) => {
                const status = zoneStatus(c.level, zone);
                return (
                  <span
                    key={c.id}
                    className={`relative w-full max-w-8 rounded-t ${status === "in" ? "bg-neon" : status === "over" ? "bg-pink" : "bg-navy-600"}`}
                    style={{ height: `${c.level * 9}%` }}
                  />
                );
              })}
            </div>
            <ul className="divide-y divide-navy-800 text-sm">
              {checks.slice(0, 6).map((c) => {
                const status = zoneStatus(c.level, zone);
                return (
                  <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                    <span className="w-28 text-muted">{formatDay(c.checked_on)}</span>
                    <span className="font-display text-lg font-bold text-highlight tabular-nums">{c.level}</span>
                    <span className="text-xs text-muted">
                      {CONTEXT_LABEL[c.context]} · {status === "in" ? "in her zone" : status === "over" ? "over" : "under"}
                    </span>
                    {c.adjustment && <span className="text-ink/90">{c.adjustment}</span>}
                    {canEdit && (
                      <ActionForm action={removeIntensityCheck} className="ml-auto">
                        <input type="hidden" name="player_id" value={playerId} />
                        <input type="hidden" name="id" value={c.id} />
                        <ConfirmSubmit message="Remove this check?" className={buttonStyles("removeQuiet")}>
                          Remove
                        </ConfirmSubmit>
                      </ActionForm>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ) : (
          <p className="text-sm text-muted">No checks yet.</p>
        )}
      </Section>

      {/* Self-scan ---------------------------------------------------------------- */}
      <Section id="scan" title="Monthly self-scan" note="Once a month, one honest score per skill. Watch the trend, not one month.">
        {latest && (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_16rem]">
            <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
              {SCAN_SKILLS.map((skill, i) => {
                const change = scanChange(previous?.scores ?? null, latest.scores)[i];
                return (
                  <li key={skill.key} className="flex items-center justify-between gap-3 text-sm">
                    <span>{skill.name}</span>
                    <span className="flex items-center gap-2">
                      <span className="flex gap-0.5" aria-label={`${latest.scores[i]} of 5: ${SCAN_LABELS[latest.scores[i] - 1]}`}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <span key={n} className={`h-2 w-4 rounded-sm ${n <= latest.scores[i] ? "bg-neon" : "bg-navy-700"}`} />
                        ))}
                      </span>
                      <span className={`w-6 text-right font-sans text-xs ${change && change > 0 ? "text-highlight" : change && change < 0 ? "text-pink-soft" : "text-muted"}`}>
                        {change ? (change > 0 ? `+${change}` : change) : ""}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
            <div className="flex flex-col gap-3">
              <div className="flex h-24 items-end gap-2" aria-label="Average by month">
                {[...scans].reverse().map((s) => (
                  <span key={s.month} className="flex flex-1 flex-col items-center gap-1">
                    <span className="font-display text-2xs text-muted tabular-nums">{scanAverage(s.scores)}</span>
                    <span className="w-full rounded-t bg-linear-to-t from-pink to-neon" style={{ height: `${scanAverage(s.scores) * 12}px` }} />
                    <span className="font-sans text-2xs text-muted uppercase">{monthName.format(new Date(`${s.month}T00:00:00Z`))}</span>
                  </span>
                ))}
              </div>
              <p className="text-xs text-muted">
                <span className="text-highlight">Strongest:</span> {scanExtremes(latest.scores).strongest.map((s) => s.name).join(", ")}
                <br />
                <span className="text-pink-soft">Work on:</span> {scanExtremes(latest.scores).workOn.map((s) => s.name).join(", ")}
              </p>
            </div>
          </div>
        )}
        {latest?.note && <p className="text-sm text-ink/90">“{latest.note}”</p>}
        {canEdit && (
          <Disclosure summary={thisMonth ? "Update this month's scan" : "Take this month's scan"} open={!thisMonth}>
            <ScanForm playerId={playerId} current={thisMonth} />
          </Disclosure>
        )}
        {!latest && !canEdit && <p className="text-sm text-muted">No self-scans yet.</p>}
      </Section>

      {/* Guided sessions ------------------------------------------------------------ */}
      <Section id="sessions" title="Guided sessions" note="Breathing and imagery, a few minutes each. Make one a routine and it shows up in TWIS.">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {GUIDED_SESSIONS.map((s) => (
            <li key={s.slug}>
              <Link
                href={`${base}/session/${s.slug}`}
                className="flex h-full flex-col gap-1.5 rounded-2xl border border-navy-600 bg-navy-900/70 p-4 transition hover:border-pink hover:bg-navy-800"
              >
                <span className={`${eyebrowClass} flex items-center justify-between gap-2`}>
                  <span>
                    {s.kind === "breathing" ? "Breathing" : "Imagery"} · {s.minutes} min
                  </span>
                  {guides.includes(s.slug) && <span className="rounded bg-neon px-1.5 py-px font-bold text-on-accent">Routine</span>}
                </span>
                <span className="font-display text-xl font-bold tracking-wide text-highlight uppercase">{s.title}</span>
                <span className="text-sm text-muted">{s.summary}</span>
              </Link>
            </li>
          ))}
        </ul>
        {canEdit && (
          <p className="text-sm text-muted">
            To make one a routine, add a mental routine in{" "}
            <Link href={`/players/${playerId}/training`} className="text-link hover:underline">
              Performance Training
            </Link>
            .
          </p>
        )}
      </Section>

      {/* Journal ---------------------------------------------------------------------- */}
      <Section title="Practice journal" note="A purpose before practice; what worked and what to fix after; a look back at the week.">
        <Link href={`${base}/journal`} className="self-start rounded-full border border-pink px-4 py-1.5 text-sm font-semibold text-pink-soft transition hover:bg-pink hover:text-on-accent">
          Open this week&apos;s journal →
        </Link>
      </Section>
    </div>
  );
}

/** Her Five Wins score: the share of her last ten practices she logged (user, 2026-12-15: "for just this task"). */
export function FiveWinsScore({ score }: { score: ReturnType<typeof fiveWinsScore> }) {
  return (
    <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
      <p className="flex flex-col">
        <span className={eyebrowClass}>Five Wins score</span>
        <span className="font-display text-6xl leading-none font-bold text-highlight tabular-nums">{score ? score.score : "—"}</span>
      </p>
      <div className="flex min-w-48 flex-1 flex-col gap-1.5 pb-1">
        <div
          className="h-2 max-w-72 overflow-hidden rounded-full bg-navy-700"
          role="progressbar"
          aria-label="Five Wins score"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={score?.score ?? 0}
        >
          <span className="block h-full bg-neon" style={{ width: `${score?.score ?? 0}%` }} />
        </div>
        <span className="text-sm text-muted">
          {score ? `Logged ${score.logged} of the last ${score.total} practices.` : "Your score starts with your first practice."}
        </span>
      </div>
    </div>
  );
}
