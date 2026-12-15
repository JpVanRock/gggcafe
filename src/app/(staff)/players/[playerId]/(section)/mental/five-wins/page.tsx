import type { Metadata } from "next";
import Link from "next/link";
import { requirePlayerPage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatLongDate } from "@/lib/dates";
import { ALERT_HOURS, LOG_WINDOW_HOURS, fiveWinsScore, openPractices } from "@/lib/five-wins";
import { EmptyState, cardClass, eyebrowClass } from "@/components/ui";
import { FiveWinsForm } from "../../../mental-game-client";
import { FiveWinsScore } from "../../../mental-game";
import { loadPlayer } from "../../../section-data";
import { SectionShell } from "../../section-shell";

export const metadata: Metadata = { title: "Five Wins · Mental GP · GGG.Cafe" };

// Five wins after practice (user, 2026-12-15): after every practice she lists five things she did well. The bell
// tells her for three hours after practice; she can log a practice until a day after it ends. Her Five Wins score is
// the share of her last ten practices she logged. Her parents and coaches read it; only she writes it.
export default async function FiveWinsPage({ params, searchParams }: PageProps<"/players/[playerId]/mental/five-wins">) {
  const { playerId } = await params;
  const { practice: wanted } = await searchParams;
  const supabase = await createClient();
  const access = await requirePlayerPage(playerId, "player.mental");
  const player = await loadPlayer(supabase, playerId);
  const { data } = await supabase.rpc("five_wins", { p_player_id: player.id });
  const practices = data ?? [];
  const score = fiveWinsScore(practices);
  const open = openPractices(practices);
  const now = access.isSelf ? (open.find((p) => p.event_id === wanted) ?? open[0] ?? null) : null;
  const base = `/players/${player.id}/mental`;

  return (
    <SectionShell title="Five Wins" subtitle="Mental GP · After practice">
      <div className="flex flex-col gap-8">
        <Link href={`${base}#wins`} className="self-start text-sm text-link hover:underline">
          ← Mental GP
        </Link>

        <p className="max-w-3xl text-lg font-semibold">
          After every practice, list five things you did well. Confidence is built on evidence, and this is yours.
        </p>

        <FiveWinsScore score={score} />

        {now && (
          <section className={`${cardClass()} flex flex-col gap-4 border-neon-edge/50 p-4 sm:p-5`} aria-labelledby="log-heading">
            <div>
              <p className={eyebrowClass}>Practice · {formatLongDate(now.practice_on)}</p>
              <h2 id="log-heading" className="mt-1 font-display text-xl font-bold tracking-wide text-highlight uppercase">
                What did you do well today?
              </h2>
            </div>
            <FiveWinsForm key={now.event_id} playerId={player.id} eventId={now.event_id} />
          </section>
        )}

        <section className="flex flex-col gap-3" aria-labelledby="history-heading">
          <h2 id="history-heading" className={eyebrowClass}>
            {access.isSelf ? "Your last practices" : "Her last practices"}
          </h2>
          {practices.length === 0 ? (
            <EmptyState>
              No practices yet. When a team practice on the calendar ends, the bell asks for five wins for {ALERT_HOURS} hours, and the practice
              shows up here.
            </EmptyState>
          ) : (
            <ul className="flex flex-col gap-3">
              {practices.map((p) => (
                <li key={p.event_id} className={`${cardClass()} flex flex-col gap-2 p-4`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-display font-bold tracking-wide uppercase">{formatLongDate(p.practice_on)}</span>
                    {p.wins?.length ? (
                      <span className="rounded bg-neon px-1.5 py-px text-2xs font-bold text-on-accent uppercase">Logged</span>
                    ) : (
                      <span className="text-xs text-muted">{open.some((o) => o.event_id === p.event_id) ? "Still open" : "Not logged"}</span>
                    )}
                  </div>
                  {p.wins?.length ? (
                    <ol className="flex flex-col gap-1 text-sm text-ink/90">
                      {p.wins.map((w, i) => (
                        <li key={i} className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-1 [overflow-wrap:anywhere]">
                          <span aria-hidden className="font-display font-bold text-highlight tabular-nums">
                            {String(i + 1).padStart(2, "0")}
                          </span>
                          {w}
                        </li>
                      ))}
                    </ol>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-muted">
            The bell shows the alert for {ALERT_HOURS} hours after a practice ends. A practice stays open to log for {LOG_WINDOW_HOURS} hours.
          </p>
        </section>
      </div>
    </SectionShell>
  );
}
