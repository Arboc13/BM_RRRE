"use client";

import { useRef, useState, type ReactNode } from "react";
import { ChatIcon, GamepadIcon, HeadphonesIcon, PhoneIcon, TvIcon } from "@/app/_ui/icons";
import { HABIT_CATEGORY_LABELS, type HabitCategory } from "@/lib/habits";
import { alertInfo, inputClass, secondaryButton } from "../_ui/styles";
import { Chip, Field } from "./controls";
import {
  DAILY_GOAL_MAX,
  DAILY_GOAL_MIN,
  DAILY_GOAL_STEP,
  DAY_PRESETS,
  formatCurfew,
  formatDbDays,
  formatHour,
  HOUR_PRESETS,
  MAX_ACTIVITY_HOURS,
  TARGET_APPS,
  toggleDay,
  WEEKDAY_NAMES,
  WEEKDAY_SHORT,
  WEEKDAYS,
  type FreeWindow,
  type MaxActivityHour,
  type TargetAppId,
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

/** First free window for a new form: weekday evenings. */
export const DEFAULT_FREE_WINDOW: FreeWindow = { fromHour: 18, toHour: 22, days: [1, 2, 3, 4, 5] };

const sameDays = (a: number[], b: number[]) => a.length === b.length && a.every((d, i) => d === b[i]);

/** "Aplicațiile pe care vrei să le folosești mai puțin": categories and want_less follow the apps (toggleApp). */
export function AppsStep({
  form,
  errors,
  onToggle,
}: {
  form: OnboardingInput;
  errors: OnboardingErrors;
  onToggle: (app: TargetAppId) => void;
}) {
  return (
    <>
      <p className={alertInfo}>
        Până strânge aplicația de pe telefon cel puțin 3 zile de date, ne folosim de răspunsurile tale ca să știm când
        să-ți propunem activități. Apoi le completează datele de pe telefon.
      </p>
      <Field
        id="targetApps"
        group
        label="Aplicațiile pe care vrei să le folosești mai puțin"
        hint="Alege oricâte. Shorts și Reels se numără împreună cu YouTube și Instagram."
        // categories and wantLess are derived from the apps, so their errors show here too.
        error={errors.targetApps ?? errors.categories ?? errors.wantLess}
      >
        <div className="flex flex-wrap gap-2">
          {TARGET_APPS.map((a) => (
            <Chip key={a.id} size="lg" selected={form.targetApps.includes(a.id)} onClick={() => onToggle(a.id)}>
              {a.label}
            </Chip>
          ))}
        </div>
      </Field>
    </>
  );
}

const GOAL_PRESETS = [30, 60, 120, 180, 240];

/** "1 h 30 min", "45 min", "2 h". */
const formatGoal = (minutes: number) =>
  [Math.floor(minutes / 60) && `${Math.floor(minutes / 60)} h`, minutes % 60 && `${minutes % 60} min`]
    .filter(Boolean)
    .join(" ");

/** Hours typed by the user to a valid goal in minutes (rounded to the step, clamped); null when empty. */
function hoursToGoal(raw: string): number | null {
  const hours = Number(raw.replace(",", "."));
  if (!raw.trim() || !Number.isFinite(hours)) return null;
  const minutes = Math.round((hours * 60) / DAILY_GOAL_STEP) * DAILY_GOAL_STEP;
  return Math.min(DAILY_GOAL_MAX, Math.max(DAILY_GOAL_MIN, minutes));
}

/** "Cât timp pe zi vrei să stai pe aplicațiile astea?" */
export function GoalStep({
  form,
  errors,
  onChange,
}: {
  form: OnboardingInput;
  errors: OnboardingErrors;
  onChange: (minutes: number | null) => void;
}) {
  const goal = form.dailyGoalMinutes;
  const [other, setOther] = useState(goal !== null && !GOAL_PRESETS.includes(goal));
  const [hours, setHours] = useState(goal === null ? "" : String(goal / 60));
  return (
    <Field
      id="dailyGoalMinutes"
      group
      label="Cât timp pe zi vrei să stai pe aplicațiile astea?"
      hint="Pornim de unde ești, nu de la zero. Îl poți schimba oricând."
      error={errors.dailyGoalMinutes}
    >
      <div className="flex flex-wrap gap-2">
        {GOAL_PRESETS.map((m) => (
          <Chip
            key={m}
            size="lg"
            selected={!other && goal === m}
            onClick={() => {
              setOther(false);
              onChange(m);
            }}
          >
            {formatGoal(m)}
          </Chip>
        ))}
        <Chip
          size="lg"
          selected={other}
          onClick={() => {
            setOther(true);
            setHours(goal === null ? "" : String(goal / 60));
          }}
        >
          Altceva
        </Chip>
      </div>
      {other && (
        <Field
          id="dailyGoalHours"
          label="Câte ore pe zi"
          hint={goal === null ? "De exemplu 1,5 pentru o oră și jumătate." : `Obiectivul tău: ${formatGoal(goal)} pe zi.`}
        >
          <input
            id="input-dailyGoalHours"
            type="number"
            inputMode="decimal"
            step={0.25}
            min={DAILY_GOAL_MIN / 60}
            max={DAILY_GOAL_MAX / 60}
            className={inputClass}
            value={hours}
            onChange={(e) => {
              setHours(e.target.value);
              onChange(hoursToGoal(e.target.value));
            }}
            onBlur={() => goal !== null && setHours(String(goal / 60))}
          />
        </Field>
      )}
    </Field>
  );
}

/** One hour window (presets or custom) plus its days, in a card. Shared by "Timp liber" and "Când". */
function WindowCard<T extends FreeWindow>({
  title,
  name,
  value: w,
  onChange,
  children,
}: {
  title: ReactNode;
  /** Used in the accessible names, e.g. "Social" or "intervalul 2". */
  name: string;
  value: T;
  onChange: (w: T) => void;
  children?: ReactNode;
}) {
  const [custom, setCustom] = useState(false);
  const preset = HOUR_PRESETS.find((p) => p.fromHour === w.fromHour && p.toHour === w.toHour);
  const isCustom = custom || !preset;
  return (
    <fieldset className="oc-fade-up flex min-w-0 flex-col gap-4 rounded-2xl border border-stone-200 bg-white/70 p-4">
      <legend className="sr-only">Când: {name}</legend>
      <p className="flex items-center justify-between gap-2 font-semibold" aria-hidden>
        <span>{title}</span>
        <span className="text-xs font-medium text-emerald-700">
          {formatHour(w.fromHour)}–{formatHour(w.toHour)}
          {w.days.length > 0 && `, ${formatDbDays(w.days)}`}
        </span>
      </p>

      <div role="group" aria-label={`Ora pentru ${name}`} className="flex flex-wrap gap-2">
        {HOUR_PRESETS.map((p) => (
          <Chip
            key={p.id}
            selected={!isCustom && preset?.id === p.id}
            onClick={() => {
              setCustom(false);
              onChange({ ...w, fromHour: p.fromHour, toHour: p.toHour });
            }}
          >
            {p.label}
          </Chip>
        ))}
        <Chip selected={isCustom} onClick={() => setCustom(true)}>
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
        <div role="group" aria-label={`Zilele pentru ${name}`} className="flex flex-wrap gap-1.5">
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
        <div className="flex flex-wrap gap-x-4 text-sm">
          {DAY_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={sameDays(w.days, p.days)}
              onClick={() => onChange({ ...w, days: [...p.days] })}
              className="min-h-11 rounded font-medium text-emerald-800 underline-offset-4 hover:underline aria-pressed:underline focus-visible:outline-2 focus-visible:outline-green-700"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
      {children}
    </fieldset>
  );
}

/** "Când ești liber să ieși?": one or more windows, at least one. */
export function FreeStep({
  form,
  errors,
  onChange,
}: {
  form: OnboardingInput;
  errors: OnboardingErrors;
  onChange: (windows: FreeWindow[]) => void;
}) {
  const windows = form.freeWindows;
  const addRef = useRef<HTMLButtonElement>(null);
  return (
    <Field
      id="freeWindows"
      group
      label="Când ești liber să ieși?"
      hint="Poți adăuga oricâte intervale. Nu trebuie să fie exact."
      error={errors.freeWindows}
    >
      <div className="flex flex-col gap-4">
        {windows.map((w, i) => (
          // ponytail: keyed by index, so after a removal the next card may keep "Alt interval" open; harmless.
          <WindowCard
            key={i}
            title={`Intervalul ${i + 1}`}
            name={`intervalul ${i + 1}`}
            value={w}
            onChange={(v) => onChange(windows.map((x, j) => (j === i ? v : x)))}
          >
            {windows.length > 1 && (
              <button
                type="button"
                className="min-h-11 self-start text-sm font-semibold text-stone-600 underline-offset-4 hover:underline"
                onClick={() => {
                  onChange(windows.filter((_, j) => j !== i));
                  // The clicked button unmounts: keep keyboard focus inside the step.
                  addRef.current?.focus();
                }}
              >
                Șterge intervalul {i + 1}
              </button>
            )}
          </WindowCard>
        ))}
        <button
          ref={addRef}
          type="button"
          className={secondaryButton}
          onClick={() => onChange([...windows, { ...DEFAULT_FREE_WINDOW, days: [...DEFAULT_FREE_WINDOW.days] }])}
        >
          Adaugă un interval
        </button>
      </div>
    </Field>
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
  if (form.categories.length === 0) {
    return <p className="text-sm text-stone-600">Alege mai întâi aplicațiile, la pasul „Aplicații”.</p>;
  }
  return (
    <div id="field-timeWindows" className="flex flex-col gap-4">
      {form.categories.map((category) => {
        const w = form.timeWindows.find((x) => x.category === category);
        if (!w) return null;
        const label = HABIT_CATEGORY_LABELS[category];
        return (
          <WindowCard
            key={category}
            title={
              <>
                {CATEGORY_ICONS[category]} {label}: când?
              </>
            }
            name={label}
            value={w}
            onChange={onChange}
          />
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
      hint="Activitățile se termină până atunci."
      error={errors.maxActivityHour}
    >
      <div className="flex flex-wrap gap-2">
        {MAX_ACTIVITY_HOURS.map((h) => (
          <Chip key={h} size="lg" selected={form.maxActivityHour === h} onClick={() => onChange(h)}>
            {HOUR_LABELS[h]}
          </Chip>
        ))}
      </div>
    </Field>
  );
}
