/** Questionnaire answers (onboarding_answers) as habits for lib/habits buildHabitProfile. */
import { HABIT_CATEGORIES, type HabitCategory, type QuestionnaireHabit } from "@/lib/habits";

export interface OnboardingAnswers {
  categories: string[] | null;
  /** [{"category": "games", "from_hour": 18, "to_hour": 20, "days": [1, 2, 3, 4]}], days 1 = Monday. */
  time_windows: unknown;
}

const isCategory = (v: unknown): v is HabitCategory => HABIT_CATEGORIES.includes(v as HabitCategory);
const isHour = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;

/** Resolves a questionnaire hour range; overnight ranges like 22–02 normalize to 22–26. */
function resolveToHour(from: number, to: number): number | null {
  if (from < to) return to;
  if (to === 0 && from > 0) return 24;
  if (from >= 18 && to >= 1 && to <= 6) return to + 24;
  return null;
}

/** Valid time windows only; a window without days means every day. */
export function questionnaireHabits(answers: OnboardingAnswers | null): QuestionnaireHabit[] {
  if (!answers || !Array.isArray(answers.time_windows)) return [];
  const habits: QuestionnaireHabit[] = [];
  for (const w of answers.time_windows as unknown[]) {
    if (!w || typeof w !== "object") continue;
    const { category, from_hour, to_hour, days } = w as Record<string, unknown>;
    if (!isCategory(category) || !isHour(from_hour, 0, 23) || !isHour(to_hour, 0, 24)) continue;
    const toHour = resolveToHour(from_hour, to_hour);
    if (toHour === null) continue;
    const valid = Array.isArray(days) ? days.filter((d): d is number => Number.isInteger(d) && d >= 1 && d <= 7) : [];
    const weekdays = valid.length > 0 ? [...new Set(valid.map((d) => d - 1))].sort((a, b) => a - b) : [0, 1, 2, 3, 4, 5, 6];
    habits.push({ category, fromHour: from_hour, toHour, days: weekdays });
  }
  return habits;
}
