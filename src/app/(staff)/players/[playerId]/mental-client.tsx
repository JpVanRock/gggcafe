"use client";

import { useActionState } from "react";
import { Field, FormMessage, inputClass } from "@/components/ui";
import { initialFormState } from "@/lib/form";
import { saveMentalPlan } from "./mental-actions";
import { MENTAL_FIELDS, type MentalPlan } from "./shared";
import { SubmitButton } from "@/components/submit-button";
import { T_CHART_MAX } from "@/lib/mental-lessons";

const WIDE = new Set<string>(["focus_words", "pressure_plan", "notes"]);
const T_CHART = new Set<string>(["poison_words", "superpower_words"]);

export function MentalForm({ playerId, plan }: { playerId: string; plan: MentalPlan | null }) {
  const [state, action] = useActionState(saveMentalPlan, initialFormState);
  return (
    <form action={action} className="grid gap-4 md:grid-cols-2">
      <input type="hidden" name="player_id" value={playerId} />
      {MENTAL_FIELDS.map((f) => (
        // the T-chart's two sides (Lesson 9) sit side by side on their own row
        <div key={f.name} className={WIDE.has(f.name) ? "md:col-span-2" : ""}>
          <Field label={f.label} hint={f.hint}>
            {f.name === "focus_words" ? (
              <input name={f.name} defaultValue={plan?.[f.name] ?? ""} placeholder="Breathe. See it. Drive it." className={inputClass} />
            ) : (
              <textarea
                name={f.name}
                rows={3}
                maxLength={T_CHART.has(f.name) ? T_CHART_MAX : undefined}
                defaultValue={plan?.[f.name] ?? ""}
                className={inputClass}
              />
            )}
          </Field>
        </div>
      ))}
      <div className="flex items-center gap-4 md:col-span-2">
        <SubmitButton>Save Mental GP</SubmitButton>
        <FormMessage error={state.error} saved={state.saved} fields={state.fields} />
      </div>
    </form>
  );
}
