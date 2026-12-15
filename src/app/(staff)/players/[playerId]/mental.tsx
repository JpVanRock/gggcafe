import { Disclosure } from "@/components/ui";
import { TChart } from "@/components/lesson-parts";
import { lessonBySlug } from "@/lib/mental-lessons";
import { MENTAL_FIELDS, type MentalPlan } from "./shared";
import { MentalForm } from "./mental-client";
import { DetailHeading, MenuItem } from "./menu";

const SUMMARY_FIELDS = ["pre_game_routine", "pre_pitch_routine", "reset_routine", "pressure_plan"] as const;

function firstLine(value: string | null) {
  return value?.split("\n").find((l) => l.trim())?.trim() ?? null;
}

export function MentalSummary({ plan }: { plan: MentalPlan | null }) {
  const filled = plan ? MENTAL_FIELDS.filter((f) => plan[f.name]).length : 0;
  if (!plan || filled === 0) {
    return (
      <div className="flex flex-col gap-4">
        <MenuItem name="Not set up yet" note="Focus words, routines, and a reset for tough moments." />
        <MenuItem name="Mental game" note="Lessons · intensity checks · self-scan · guided sessions · practice journal" />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {plan.focus_words && <p className="text-xl leading-snug font-semibold text-highlight">“{plan.focus_words}”</p>}
      {SUMMARY_FIELDS.map((name) => {
        const field = MENTAL_FIELDS.find((f) => f.name === name)!;
        return <MenuItem key={name} name={field.label} value={plan[name] ? "✓" : "—"} note={firstLine(plan[name])} />;
      })}
      <MenuItem name="Mental game" value={plan.zone_low && plan.zone_high ? "✓" : "—"} note="Lessons · intensity checks · self-scan · guided sessions · practice journal" />
    </div>
  );
}

/** Lesson 9's T-chart, from her plan: her poison words and her superpower words (user, 2026-12-15). */
export function PlanTChart({ plan }: { plan: MentalPlan | null }) {
  const chart = lessonBySlug("confidence-sources")?.tChart;
  if (!chart || !(plan?.poison_words || plan?.superpower_words)) return null;
  const words = (value: string | null | undefined) =>
    value ? <p className="text-sm whitespace-pre-wrap text-ink/90 [overflow-wrap:anywhere]">{value}</p> : <p className="text-sm text-muted">Not yet.</p>;
  return <TChart left={{ label: chart.left.label, body: words(plan.poison_words) }} right={{ label: chart.right.label, body: words(plan.superpower_words) }} />;
}

const IN_T_CHART = new Set<string>(["poison_words", "superpower_words"]);

export function MentalDetail({ playerId, plan, canEdit }: { playerId: string; plan: MentalPlan | null; canEdit: boolean }) {
  const filled = plan ? MENTAL_FIELDS.filter((f) => plan[f.name]) : [];
  // the T-chart's two fields show as a T-chart, under the rest
  const grid = filled.filter((f) => !IN_T_CHART.has(f.name));
  return (
    <div className="flex flex-col gap-8">
      {filled.length === 0 ? (
        <p className="text-sm text-muted">No Mental GP yet.{canEdit && " Fill in what you have below; every part is optional."}</p>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {grid.map((f) => (
            <section key={f.name} className={f.name === "focus_words" ? "md:col-span-2" : ""}>
              <DetailHeading>{f.label}</DetailHeading>
              <p className={`whitespace-pre-wrap ${f.name === "focus_words" ? "text-2xl font-semibold text-highlight" : "text-ink/90"}`}>
                {plan![f.name]}
              </p>
            </section>
          ))}
        </div>
      )}
      <PlanTChart plan={plan} />
      {canEdit && (
        <Disclosure summary="Edit Mental GP" open={filled.length === 0}>
          <MentalForm playerId={playerId} plan={plan} />
        </Disclosure>
      )}
    </div>
  );
}
