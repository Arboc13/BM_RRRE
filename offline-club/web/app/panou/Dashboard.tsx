"use client";

import { useEffect, useMemo, useState } from "react";
import { PencilIcon, PhoneIcon, PhoneOffIcon, SparkleIcon } from "@/app/_ui/icons";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  buildHabitProfile,
  formatHabit,
  formatMinutes,
  HABIT_CATEGORY_LABELS,
  MIN_PHONE_DAYS,
  phoneDays,
  WINDOW_DAYS,
  type HabitCategory,
} from "@/lib/habits";
import {
  addDays,
  averageDailyMinutes,
  categoryTotals,
  compareToAverage,
  dayGrid,
  dayLabel,
  formatHour,
  lastDays,
  localDay,
  questionnaireHabits,
  sum,
  topApps,
  type OnboardingAnswers,
  type UsageRow,
} from "@/lib/usage";
import { Card, CardTitle, Confetti } from "../_ui/ui";
import { alertError, alertInfo, primaryButton } from "../_ui/styles";
import { appItems, categoryItems, HourBars, RankBars, WeekHeatmap } from "./charts";
import { GetAppCta } from "@/app/conectare/GetAppCta";

const PAGE = 1000;

interface Loaded {
  rows: UsageRow[];
  devices: number;
  answers: OnboardingAnswers | null;
  today: string;
  hour: number;
}

async function loadDashboard(): Promise<Loaded> {
  const supabase = getSupabaseBrowserClient();
  const now = new Date();
  const today = localDay(now);
  const from = addDays(today, -(WINDOW_DAYS - 1));
  // RLS returns only the signed-in user's rows. PostgREST caps a response, so page through.
  const rows: UsageRow[] = [];
  for (let start = 0; ; start += PAGE) {
    const { data, error } = await supabase
      .from("screen_time_hourly")
      .select("app_package, app_category, day, hour, minutes")
      .gte("day", from)
      .lte("day", today)
      .order("day")
      .order("hour")
      .order("app_package")
      .range(start, start + PAGE - 1);
    if (error) throw error;
    rows.push(...((data ?? []) as UsageRow[]));
    if (!data || data.length < PAGE) break;
  }
  const [devices, answers] = await Promise.all([
    supabase.from("device_tokens").select("id", { count: "exact", head: true }),
    supabase.from("onboarding_answers").select("categories, time_windows, want_less").maybeSingle(),
  ]);
  const error = devices.error ?? answers.error;
  if (error) throw error;
  return { rows, devices: devices.count ?? 0, answers: (answers.data as OnboardingAnswers | null) ?? null, today, hour: now.getHours() };
}

export function Dashboard() {
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [range, setRange] = useState<"day" | "week">("day");

  useEffect(() => {
    let alive = true;
    loadDashboard()
      .then((d) => alive && setData(d))
      .catch((err) => {
        console.error("panou: loading usage failed", err);
        if (alive) setError("Nu am putut încărca datele. Verifică conexiunea și reîncarcă pagina.");
      });
    return () => {
      alive = false;
    };
  }, []);

  const view = useMemo(() => {
    if (!data) return null;
    const { rows, today } = data;
    const week = lastDays(today, 7);
    const grid = dayGrid(rows, week);
    const todayTotal = sum(grid[6]);
    const average = averageDailyMinutes(rows, today);
    const habits = buildHabitProfile(rows, questionnaireHabits(data.answers), today);
    return {
      week,
      labels: week.map((d) => dayLabel(d, today)),
      grid,
      todayTotal,
      average,
      delta: compareToAverage(todayTotal, average),
      peak: grid[6].indexOf(Math.max(...grid[6])),
      habits,
      enoughPhone: phoneDays(rows, today) >= MIN_PHONE_DAYS,
      categories: { day: categoryTotals(rows, [today]), week: categoryTotals(rows, week) },
      apps: { day: topApps(rows, [today], 6), week: topApps(rows, week, 6) },
    };
  }, [data]);

  if (error) return <p className={alertError} role="alert">{error}</p>;
  if (!data || !view) return <p className="text-stone-500" aria-live="polite">Se încarcă…</p>;

  const wantLess = (data.answers?.want_less ?? []).filter((c): c is HabitCategory => c in HABIT_CATEGORY_LABELS);
  const habitsCard = (
    <Card lift labelledBy="obiceiuri-titlu" className="oc-fade-up" style={{ animationDelay: "240ms" }}>
      <CardTitle id="obiceiuri-titlu">Obiceiuri găsite</CardTitle>
      {view.habits.length === 0 ? (
        <p className="text-sm text-stone-500">Încă nu am găsit un obicei. Revino după câteva zile cu telefonul conectat.</p>
      ) : (
        <ul className="space-y-2">
          {view.habits.map((h) => (
            <li key={`${h.category}-${h.fromHour}`} className="rounded-xl bg-stone-100/80 px-3 py-2.5 text-sm">
              <span className="font-medium">{formatHabit(h, true)}</span>
              <span className="mt-0.5 block text-xs text-stone-500">{h.source === "phone" ? <><PhoneIcon /> din telefon</> : <><PencilIcon /> din chestionar</>}</span>
            </li>
          ))}
        </ul>
      )}
      {!view.enoughPhone && (
        <p className="mt-3 text-xs text-stone-500">
          Avem date de la telefon pentru mai puțin de {MIN_PHONE_DAYS} zile, așa că ne bazăm și pe răspunsurile din chestionar.
        </p>
      )}
      {wantLess.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-stone-500">Vrei mai puțin:</span>
          {wantLess.map((c) => (
            <span key={c} className="rounded-full bg-amber-50 px-2.5 py-0.5 font-medium text-amber-800">{HABIT_CATEGORY_LABELS[c]}</span>
          ))}
        </div>
      )}
    </Card>
  );

  if (data.devices === 0 && data.rows.length === 0) {
    return (
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="oc-fade-up flex flex-col items-center gap-3 py-10 text-center lg:col-span-2">
          <span className="oc-bob text-6xl" aria-hidden><PhoneOffIcon /></span>
          <h2 className="text-xl font-bold">Niciun telefon conectat</h2>
          <p className="max-w-md text-stone-600">
            Instalează aplicația pe telefon și intră în cont ca să vezi aici cât timp stai pe el, pe ore și pe aplicații. Datele le vezi doar tu.
          </p>
          <GetAppCta className={`${primaryButton} mt-2 sm:w-auto`} />
        </Card>
        {habitsCard}
      </div>
    );
  }

  const day = selected ?? data.today;
  const dayIndex = Math.max(0, view.week.indexOf(day));
  const isToday = day === data.today;
  const below = view.delta !== null && view.delta <= -15;

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {data.rows.length === 0 && (
        <p className={`${alertInfo} lg:col-span-3`}>Telefonul e conectat. Primele date apar în cel mult o oră.</p>
      )}

      {/* Today in numbers */}
      <section
        aria-labelledby="azi-titlu"
        className="oc-gradient relative overflow-hidden rounded-3xl bg-gradient-to-br from-green-600 via-emerald-600 to-teal-700 p-6 text-white shadow-lg shadow-emerald-900/20"
      >
        {below && <Confetti />}
        <p id="azi-titlu" className="text-sm font-semibold uppercase tracking-wide text-white/75">Azi pe telefon</p>
        <p className="oc-pop mt-1 text-5xl font-bold tracking-tight">{formatMinutes(view.todayTotal)}</p>
        <p className="mt-3 text-sm text-white/90">
          {view.delta === null
            ? "Încă nu avem o medie pe 7 zile."
            : view.delta === 0
              ? `Exact cât media ta pe 7 zile (${formatMinutes(view.average ?? 0)}).`
              : `${view.delta < 0 ? "↓" : "↑"} ${Math.abs(view.delta)}% ${view.delta < 0 ? "mai puțin" : "mai mult"} decât media pe 7 zile (${formatMinutes(view.average ?? 0)}).`}
        </p>
        {view.average !== null && (
          <div className="mt-4" aria-hidden>
            <div className="h-2 rounded-full bg-white/20">
              <div
                className="oc-grow-x h-2 rounded-full bg-white"
                style={{ width: `${Math.min(100, (view.todayTotal / Math.max(view.average, view.todayTotal, 1)) * 100)}%` }}
              />
            </div>
            <p className="mt-1 text-xs text-white/70">azi față de o zi obișnuită</p>
          </div>
        )}
        {view.todayTotal > 0 && (
          <p className="mt-4 rounded-xl bg-white/15 px-3 py-2 text-sm">
            Ora cu cel mai mult telefon azi: <strong>{formatHour(view.peak)}</strong>
          </p>
        )}
        {below && <p className="mt-3 text-sm font-semibold">Bravo, azi ești mai mult offline! <SparkleIcon /></p>}
      </section>

      {/* Hours of the selected day */}
      <Card labelledBy="ore-titlu" className="oc-fade-up lg:col-span-2" style={{ animationDelay: "80ms" }}>
        <CardTitle id="ore-titlu" aside={<span className="text-sm font-semibold text-stone-700">{formatMinutes(sum(view.grid[dayIndex]))}</span>}>
          Pe ore · {isToday ? "azi" : view.labels[dayIndex]}
        </CardTitle>
        <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="Alege ziua">
          {view.week.map((d, i) => (
            <button
              key={d}
              type="button"
              onClick={() => setSelected(d)}
              aria-pressed={d === day}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                d === day ? "bg-emerald-700 text-white shadow" : "bg-stone-100 text-stone-600 hover:bg-stone-200"
              }`}
            >
              {view.labels[i]}
            </button>
          ))}
        </div>
        <HourBars key={day} hours={view.grid[dayIndex]} currentHour={isToday ? data.hour : null} dayName={view.labels[dayIndex]} />
      </Card>

      {/* Week heatmap */}
      <Card labelledBy="saptamana-titlu" className="oc-fade-up lg:col-span-2" style={{ animationDelay: "160ms" }}>
        <CardTitle id="saptamana-titlu">Ultimele 7 zile</CardTitle>
        <WeekHeatmap days={view.week} labels={view.labels} grid={view.grid} selected={day} onSelect={setSelected} />
      </Card>

      {habitsCard}

      {/* Categories and apps */}
      <div className="flex flex-wrap items-center justify-between gap-3 lg:col-span-3">
        <h2 className="text-lg font-bold tracking-tight">Unde se duce timpul</h2>
        <div className="flex rounded-full bg-stone-200/70 p-1" role="group" aria-label="Perioada">
          {(["day", "week"] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              aria-pressed={range === r}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${range === r ? "bg-white text-stone-900 shadow" : "text-stone-600"}`}
            >
              {r === "day" ? "Azi" : "Ultimele 7 zile"}
            </button>
          ))}
        </div>
      </div>
      <Card lift labelledBy="categorii-titlu" key={`c-${range}`}>
        <CardTitle id="categorii-titlu">Pe categorii</CardTitle>
        {view.categories[range].length ? (
          <RankBars items={categoryItems(view.categories[range])} />
        ) : (
          <p className="text-sm text-stone-500">Nimic încă.</p>
        )}
      </Card>
      <Card lift labelledBy="aplicatii-titlu" className="lg:col-span-2" key={`a-${range}`}>
        <CardTitle id="aplicatii-titlu">Aplicațiile tale de top</CardTitle>
        {view.apps[range].length ? (
          <RankBars items={appItems(view.apps[range])} />
        ) : (
          <p className="text-sm text-stone-500">Nimic încă.</p>
        )}
      </Card>
    </div>
  );
}
