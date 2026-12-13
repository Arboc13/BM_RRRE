"use client";

import { useState, type ReactNode } from "react";
import { ChatIcon, GamepadIcon, HeadphonesIcon, PhoneIcon, TvIcon } from "@/app/_ui/icons";
import { HABIT_CATEGORIES, HABIT_CATEGORY_LABELS, type HabitCategory } from "@/lib/habits";
import { alertInfo, inputClass } from "../_ui/styles";
import { Chip, Field, Segmented } from "./controls";
import {
  DAY_PRESETS,
  formatCurfew,
  formatDbDays,
  formatHour,
  HOUR_PRESETS,
  MAX_ACTIVITY_HOURS,
  toggleDay,
  WEEKDAY_NAMES,
  WEEKDAY_SHORT,
  WEEKDAYS,
  type MaxActivityHour,
  type TimeWindow,
} from "./questionnaire";
import type { OnboardingErrors, OnboardingInput } from "./validate";

export const CATEGORY_ICONS: Record<HabitCategory, ReactNode> = {
  games: <GamepadIcon />,
  social: <ChatIcon />,
  "short-video": <PhoneIcon />,
  streaming: <TvIcon />,
  music: <HeadphonesIcon />,
};

const sameDays = (a: number[], b: number[]) => a.length === b.length && a.every((d, i) => d === b[i]);

/** "Pe ce stai cel mai mult pe telefon?" */
export function PhoneStep({
  form,
  errors,
  onToggle,
}: {
  form: OnboardingInput;
  errors: OnboardingErrors;
  onToggle: (c: HabitCategory) => void;
}) {
  return (
    <>
      <p className={alertInfo}>
        Până strânge aplicația de pe telefon cel puțin 3 zile de date, ne folosim de răspunsurile tale ca să știm când
        să-ți propunem activități. Apoi le completează datele de pe telefon.
      </p>
      <Field id="categories" group label="Pe ce stai cel mai mult pe telefon?" hint="Alege oricâte." error={errors.categories}>
        <div className="flex flex-wrap gap-2">
          {HABIT_CATEGORIES.map((c) => (
            <Chip key={c} size="lg" selected={form.categories.includes(c)} onClick={() => onToggle(c)}>
              <span aria-hidden>{CATEGORY_ICONS[c]}</span>
              {HABIT_CATEGORY_LABELS[c]}
            </Chip>
          ))}
        </div>
      </Field>
    </>
  );
}

/** "Când?" for each chosen category: hour window (presets or custom) and days. */
export function WhenStep({
  form,
  errors,
  onChange,
}: {
  form: OnboardingInput;
  errors: OnboardingErrors;
  onChange: (w: TimeWindow) => void;
}) {
  const [custom, setCustom] = useState<HabitCategory[]>([]);
  if (form.categories.length === 0) {
    return <p className="text-sm text-stone-600">Alege mai întâi, la pasul anterior, pe ce stai pe telefon.</p>;
  }
  return (
    <div id="field-timeWindows" className="flex flex-col gap-4">
      {form.categories.map((category) => {
        const w = form.timeWindows.find((x) => x.category === category);
        if (!w) return null;
        const preset = HOUR_PRESETS.find((p) => p.fromHour === w.fromHour && p.toHour === w.toHour);
        const isCustom = custom.includes(category) || !preset;
        const label = HABIT_CATEGORY_LABELS[category];
        return (
          <fieldset key={category} className="oc-fade-up flex min-w-0 flex-col gap-4 rounded-2xl border border-stone-200 bg-white/70 p-4">
            <legend className="sr-only">Când stai pe {label}?</legend>
            <p className="flex items-center justify-between gap-2 font-semibold" aria-hidden>
              <span>
                {CATEGORY_ICONS[category]} {label}: când?
              </span>
              <span className="text-xs font-medium text-emerald-700">
                {formatHour(w.fromHour)}–{formatHour(w.toHour)}
                {w.days.length > 0 && `, ${formatDbDays(w.days)}`}
              </span>
            </p>

            <div role="group" aria-label={`Ora pentru ${label}`} className="flex flex-wrap gap-2">
              {HOUR_PRESETS.map((p) => (
                <Chip
                  key={p.id}
                  selected={!isCustom && preset?.id === p.id}
                  onClick={() => {
                    setCustom((c) => c.filter((x) => x !== category));
                    onChange({ ...w, fromHour: p.fromHour, toHour: p.toHour });
                  }}
                >
                  {p.label}
                </Chip>
              ))}
              <Chip selected={isCustom} onClick={() => setCustom((c) => (c.includes(category) ? c : [...c, category]))}>
                Alt interval
              </Chip>
            </div>

            {isCustom && (
              <div className="oc-fade-up grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-sm">
                  <span className="font-medium">De la</span>
                  <select
                    className={inputClass}
                    value={w.fromHour}
                    onChange={(e) => {
                      const from = Number(e.target.value);
                      onChange({ ...w, fromHour: from, toHour: Math.max(w.toHour, from + 1) });
                    }}
                  >
                    {Array.from({ length: 24 }, (_, h) => (
                      <option key={h} value={h}>
                        {formatHour(h)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  <span className="font-medium">Până la</span>
                  <select
                    className={inputClass}
                    value={w.toHour}
                    onChange={(e) => onChange({ ...w, toHour: Number(e.target.value) })}
                  >
                    {Array.from({ length: 24 - w.fromHour }, (_, i) => w.fromHour + 1 + i).map((h) => (
                      <option key={h} value={h}>
                        {h === 24 ? "00:00 (miezul nopții)" : formatHour(h)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}

            <div className="flex flex-col gap-2">
              <div role="group" aria-label={`Zilele pentru ${label}`} className="flex flex-wrap gap-1.5">
                {WEEKDAYS.map((d) => (
                  <Chip
                    key={d}
                    size="sm"
                    label={WEEKDAY_NAMES[d - 1]}
                    selected={w.days.includes(d)}
                    onClick={() => onChange({ ...w, days: toggleDay(w.days, d) })}
                  >
                    {WEEKDAY_SHORT[d - 1]}
                  </Chip>
                ))}
              </div>
              <div className="flex flex-wrap gap-3 text-sm">
                {DAY_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={sameDays(w.days, p.days)}
                    onClick={() => onChange({ ...w, days: [...p.days] })}
                    className="rounded font-medium text-emerald-800 underline-offset-4 hover:underline aria-pressed:underline focus-visible:outline-2 focus-visible:outline-green-700"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </fieldset>
        );
      })}
      {errors.timeWindows && (
        <p role="alert" className="text-sm text-red-700">
          {errors.timeWindows}
        </p>
      )}
    </div>
  );
}

/** "Din ce ai vrea să faci mai puțin?" (optional, among the chosen categories). */
export function LessStep({
  form,
  errors,
  onToggle,
}: {
  form: OnboardingInput;
  errors: OnboardingErrors;
  onToggle: (c: HabitCategory) => void;
}) {
  if (form.categories.length === 0) {
    return <p className="text-sm text-stone-600">Alege mai întâi pe ce stai pe telefon.</p>;
  }
  return (
    <Field
      id="wantLess"
      group
      label="Din ce ai vrea să faci mai puțin?"
      hint="Opțional. Pe acestea le punem pe primul loc când alegem orele activităților."
      error={errors.wantLess}
    >
      <div className="flex flex-wrap gap-2">
        {form.categories.map((c) => (
          <Chip key={c} size="lg" selected={form.wantLess.includes(c)} onClick={() => onToggle(c)}>
            <span aria-hidden>{CATEGORY_ICONS[c]}</span>
            {HABIT_CATEGORY_LABELS[c]}
          </Chip>
        ))}
      </div>
    </Field>
  );
}

export const HOUR_LABELS = Object.fromEntries(MAX_ACTIVITY_HOURS.map((h) => [h, formatCurfew(h)])) as Record<
  MaxActivityHour,
  string
>;

/** "Până la ce oră poți ieși?" */
export function HourStep({
  form,
  errors,
  onChange,
}: {
  form: OnboardingInput;
  errors: OnboardingErrors;
  onChange: (h: MaxActivityHour) => void;
}) {
  return (
    <Field
      id="maxActivityHour"
      group
      label="Până la ce oră poți ieși?"
      hint="Activitățile pe care ți le propunem se termină cel târziu la ora aleasă."
      error={errors.maxActivityHour}
    >
      <Segmented
        name="maxActivityHour"
        value={form.maxActivityHour}
        options={MAX_ACTIVITY_HOURS.map((h) => ({ value: h, label: HOUR_LABELS[h] }))}
        onChange={onChange}
      />
    </Field>
  );
}
