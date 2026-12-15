import type { Metadata } from "next";
import Link from "next/link";
import { getPlayerFeaturesOff, requirePlayerPage } from "@/lib/auth";
import { buttonStyles, pillOutlineClass } from "@/components/ui";
import { fiveWinsScore, openPractices } from "@/lib/five-wins";
import { ResetWords } from "../../../../dugout/culture-team";
import { createClient } from "@/lib/supabase/server";

import { todayISO } from "@/lib/dates";
import { loadMentalPlan } from "../../data";
import { MentalDetail } from "../../mental";
import { FiveWinsScore, MentalLessons, MentalTools, Section } from "../../mental-game";
import { loadMentalTools, loadResetWords } from "../../mental-data";
import { loadPlayer } from "../../section-data";
import { SectionShell } from "../section-shell";

export const metadata: Metadata = { title: "Mental GP · GGG.Cafe" };

export default async function MentalPage({ params }: PageProps<"/players/[playerId]/mental">) {
  const { playerId } = await params;
  const supabase = await createClient();
  const access = await requirePlayerPage(playerId, "player.mental");
  const player = await loadPlayer(supabase, playerId);
  const today = todayISO();
  const [plan, tools, off, reset, wins] = await Promise.all([
    loadMentalPlan(supabase, player.id),
    loadMentalTools(supabase, player.id, today),
    access.user.staff ? Promise.resolve(new Set<string>()) : getPlayerFeaturesOff(player.id),
    loadResetWords(supabase, player.id),
    supabase.rpc("five_wins", { p_player_id: player.id }),
  ]);
  const practices = wins.data ?? [];
  const toLog = access.isSelf ? openPractices(practices)[0] : undefined;
  // My Journal (user, 2026-11-12): a pill here, for her and her parents (coaches don't read it)
  const journal = (access.isSelf || access.isParent) && !off.has("player.journal");
  return (
    <SectionShell title="Mental GP" subtitle="Mental Game Plan">
      <div className="flex flex-col gap-10">
        {journal && (
          <nav aria-label="Mental GP" className="-mb-4 flex flex-wrap gap-2">
            <Link href={`/players/${player.id}/mental/my-journal`} className={pillOutlineClass}>
              My Journal
            </Link>
          </nav>
        )}
        {/* the lessons at the top (user, 2026-12-15), then her plan, then the tools */}
        <MentalLessons playerId={player.id} scans={tools.scans} lessonsDone={tools.lessonsDone} first />
        <Section
          id="plan"
          title="Mental Game Plan"
          note="Your focus words, routines and a reset for tough moments. Finishing lessons 1, 2, 4, 8 and 9 fills in parts of it."
        >
          {reset && (
            <div className="flex flex-col gap-2">
              <p className="text-sm text-muted">Team Reset Words{reset.team ? ` · ${reset.team}` : ""}</p>
              <ResetWords words={reset.words} />
            </div>
          )}
          <MentalDetail playerId={player.id} plan={plan} canEdit={access.canAct} />
          {/* her plan, the team's reset words and her T-chart on one printable card (user, 2026-12-15) */}
          <a href={`/players/${player.id}/mental/card/pdf`} target="_blank" rel="noopener" className={buttonStyles("secondary", "self-start")}>
            {access.isSelf ? "Print my Mental Game Plan Card" : "Print her Mental Game Plan Card"} (PDF)
          </a>
        </Section>
        {/* Five wins after practice (user, 2026-12-15) */}
        <Section id="wins" title="Five wins after practice" note="After every practice, five things you did well. Log more practices, raise your score.">
          <FiveWinsScore score={fiveWinsScore(practices)} />
          <Link href={`/players/${player.id}/mental/five-wins`} className={buttonStyles(toLog ? "primary" : "secondary", "self-start")}>
            {toLog ? "Log today's five wins" : "Open Five Wins"}
          </Link>
        </Section>
        <MentalTools playerId={player.id} plan={plan} {...tools} today={today} canEdit={access.canAct} lessons={false} />
      </div>
    </SectionShell>
  );
}
