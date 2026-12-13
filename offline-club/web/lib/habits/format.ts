import { HABIT_CATEGORY_LABELS } from './categories';
import type { Habit } from './detect';

const DAYS = ['luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă', 'duminică'];
const pad = (n: number) => String(n).padStart(2, '0');

/** "luni–joi", "zilnic", "sâmbătă și duminică", "luni, miercuri și vineri". */
export function formatDays(days: number[]): string {
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.length === 7) return 'zilnic';
  const contiguous = sorted.every((d, i) => i === 0 || d === sorted[i - 1] + 1);
  if (contiguous && sorted.length > 2) return `${DAYS[sorted[0]]}–${DAYS[sorted[sorted.length - 1]]}`;
  const names = sorted.map((d) => DAYS[d]);
  return names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} și ${names[names.length - 1]}`;
}

/** "18:00–20:00"; 24 is shown as 00:00. */
export const formatWindow = (h: Pick<Habit, 'fromHour' | 'toHour'>): string => `${pad(h.fromHour)}:00–${pad(h.toHour % 24)}:00`;

export function formatMinutes(total: number): string {
  const rounded = Math.max(0, Math.round(total));
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** "Jocuri, luni–joi, 18:00–20:00" (as on the profile). With `withAverage`: "…, în medie 1 h 40 min". */
export function formatHabit(habit: Habit, withAverage = false): string {
  const base = `${HABIT_CATEGORY_LABELS[habit.category]}, ${formatDays(habit.days)}, ${formatWindow(habit)}`;
  return withAverage && habit.avgMinutes > 0 ? `${base}, în medie ${formatMinutes(habit.avgMinutes)}` : base;
}
