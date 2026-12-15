import type { NextRequest } from "next/server";
import { checkPlayerPage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { POSITION_LABEL, isUuid, playerName } from "@/lib/softball";
import { lessonBySlug } from "@/lib/mental-lessons";
import { mentalCardFilename, renderMentalCardPdf } from "@/lib/pdf/mental-card-pdf";
import { MENTAL_FIELDS, loadMentalPlan } from "../../../../data";
import { loadResetWords } from "../../../../mental-data";

const ROUTINES = ["pre_game_routine", "pre_pitch_routine", "reset_routine", "pressure_plan"] as const;

/**
 * Her Mental Game Plan Card as a PDF (user, 2026-12-15), opened in the browser to print or save: her plan, her
 * team's Team Reset Words and her Lesson 9 T-chart. For whoever can open her Mental GP page.
 */
export async function GET(_request: NextRequest, ctx: RouteContext<"/players/[playerId]/mental/card/pdf">) {
  const { playerId } = await ctx.params;
  if (!isUuid(playerId)) return new Response("Not found", { status: 404 });
  const checked = await checkPlayerPage(playerId, "player.mental");
  if ("redirect" in checked) return new Response("Sign in as the player, her parent or a coach to open this card.", { status: 403 });

  const supabase = await createClient();
  const [{ data: player }, { data: rostered }, plan, reset] = await Promise.all([
    supabase.from("players").select("first_name, last_name, preferred_name, primary_position").eq("id", playerId).maybeSingle(),
    supabase.from("roster_entries").select("jersey_number, team:teams(name)").eq("player_id", playerId).eq("active", true).limit(1).maybeSingle(),
    loadMentalPlan(supabase, playerId),
    loadResetWords(supabase, playerId),
  ]);
  if (!player) return new Response("Not found", { status: 404 });

  const name = playerName(player);
  const pdf = await renderMentalCardPdf({
    name,
    number: rostered?.jersey_number ?? null,
    team: reset?.team || rostered?.team?.name || null,
    position: player.primary_position ? POSITION_LABEL[player.primary_position] : null,
    focusWords: plan?.focus_words ?? null,
    resetWords: reset?.words ?? [],
    routines: ROUTINES.map((f) => ({ label: MENTAL_FIELDS.find((m) => m.name === f)!.label, text: plan?.[f] ?? null })),
    poison: plan?.poison_words ?? null,
    superpower: plan?.superpower_words ?? null,
    confidence: plan?.confidence_statements ?? null,
    lockIn: lessonBySlug("confidence-sources")?.lockIn ?? "",
  });
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${mentalCardFilename(name)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
