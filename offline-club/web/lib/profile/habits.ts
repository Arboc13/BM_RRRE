/** Questionnaire answers (onboarding_answers) as habits for lib/habits buildHabitProfile. */
import { HABIT_CATEGORIES, type HabitCategory, type QuestionnaireHabit } from "@/lib/habits";

export interface OnboardingAnswers {
  categories: string[] | null;
  /** [{"category": "games", "from_hour": 18, "to_hour": 20, "days": [1, 2, 3, 4]}], days 1 = Monday. */
  time_windows: unknown;
}

const isCategory = (v: unknown): v is HabitCategory => HABIT_CATEGORIES.includes(v as HabitCategory);
const isHour = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 24;

/** Valid time windows only; a window without days means every day. */
export function questionnaireHabits(answers: OnboardingAnswers | null): QuestionnaireHabit[] {
  if (!answers || !Array.isArray(answers.time_windows)) return [];
  const habits: QuestionnaireHabit[] = [];
  for (const w of answers.time_windows as unknown[]) {
    if (!w || typeof w !== "object") continue;
    const { category, from_hour, to_hour, days } = w as Record<string, unknown>;
    if (!isCategory(category) || !isHour(from_hour) || !isHour(to_hour) || from_hour >= to_hour) continue;
    const valid = Array.isArray(days) ? days.filter((d): d is number => Number.isInteger(d) && d >= 1 && d <= 7) : [];
    const weekdays = valid.length > 0 ? [...new Set(valid.map((d) => d - 1))].sort((a, b) => a - b) : [0, 1, 2, 3, 4, 5, 6];
    habits.push({ category, fromHour: from_hour, toHour: to_hour, days: weekdays });
  }
  return habits;
}
