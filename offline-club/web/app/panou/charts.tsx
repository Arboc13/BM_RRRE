"use client";

import { useState } from "react";
import { formatMinutes } from "@/lib/habits";
import { formatHour, type AppTotal, type CategoryTotal } from "@/lib/usage";

/* Hand-made charts for /panou. One hue (emerald) for every mark: the bars show magnitude, never identity.
   Text stays in stone inks; values are in tooltips, aria labels and the table views. */

const tipClass =
  "pointer-events-none absolute z-10 -translate-x-1/2 whitespace-nowrap rounded-lg bg-stone-900 px-2.5 py-1.5 text-xs font-medium text-white shadow-lg";

/** Minutes per hour of one day, 0–23, on a fixed 0–60 min scale. */
export function HourBars({
  hours,
  currentHour,
  dayName,
}: {
  hours: number[];
  /** Highlighted hour, or null when the day shown is not today. */
  currentHour: number | null;
  dayName: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const total = hours.reduce((s, m) => s + m, 0);
  const valueOf = (h: number) =>
    `${formatHour(h)}–${formatHour((h + 1) % 24)} · ${currentHour !== null && h > currentHour ? "încă nu" : formatMinutes(hours[h])}`;
  return (
    <figure className="m-0">
      <div className="relative h-48 pl-8" onMouseLeave={() => setHover(null)}>
        {[60, 30].map((g) => (
          <div key={g} className="absolute inset-x-0 border-t border-stone-200" style={{ bottom: `${(g / 60) * 100}%` }}>
            <span className="absolute -top-2 left-0 text-[10px] text-stone-400">{g}m</span>
          </div>
        ))}
        <div className="absolute inset-x-0 bottom-0 border-t border-stone-300" />
        <ul className="relative flex h-full items-end gap-[2px]" aria-label={`Minute pe telefon pe ore, ${dayName}`}>
          {hours.map((m, h) => {
            const now = h === currentHour;
            const future = currentHour !== null && h > currentHour;
            return (
              <li key={h} className="relative flex h-full flex-1 items-end justify-center">
                <button
                  type="button"
                  aria-label={`${formatHour(h)}–${formatHour((h + 1) % 24)}: ${future ? "încă nu" : formatMinutes(m)}${now ? " (acum)" : ""}`}
                  onMouseEnter={() => setHover(h)}
                  onClick={() => setHover(h)}
                  onFocus={() => setHover(h)}
                  onBlur={() => setHover(null)}
                  className="group flex h-full w-full items-end justify-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                >
                  <span
                    className={`oc-grow-y block w-[70%] max-w-6 rounded-t transition-colors ${
                      now ? "bg-emerald-700" : hover === h ? "bg-emerald-600" : "bg-emerald-400"
                    }`}
                    style={{ height: `${Math.max(m > 0 ? 3 : 0, (m / 60) * 100)}%`, animationDelay: `${h * 18}ms` }}
                  />
                </button>
                {now && (
                  <span className="pointer-events-none absolute -top-5 text-[10px] font-bold uppercase text-emerald-800">acum</span>
                )}
                {hover === h && (
                  <span
                    className={`${tipClass} max-sm:hidden`}
                    style={{ left: "50%", bottom: `calc(${(m / 60) * 100}% + 8px)` }}
                    role="tooltip"
                  >
                    {valueOf(h)}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      <div className="mt-1 flex pl-8 text-[10px] text-stone-400" aria-hidden>
        {hours.map((_, h) => (
          <span key={h} className="flex-1 text-center">
            {h % 3 === 0 ? h : ""}
          </span>
        ))}
      </div>
      <p className="mt-2 min-h-5 text-sm text-stone-600 sm:hidden" aria-hidden>
        {hover === null ? "Atinge o bară ca să vezi minutele." : valueOf(hover)}
      </p>
      <figcaption className="sr-only">
        {dayName}: {formatMinutes(total)} în total.
      </figcaption>
    </figure>
  );
}

/** Sequential emerald steps: 0 min is the near-surface gray, 60 min the darkest step. */
const STEPS = [
  { max: 0, cls: "bg-stone-100", label: "0" },
  { max: 10, cls: "bg-emerald-100", label: "1–10" },
  { max: 20, cls: "bg-emerald-200", label: "11–20" },
  { max: 35, cls: "bg-emerald-400", label: "21–35" },
  { max: 50, cls: "bg-emerald-600", label: "36–50" },
  { max: 60, cls: "bg-emerald-800", label: "51–60" },
];
const stepOf = (m: number) => STEPS.find((s) => m <= s.max) ?? STEPS[STEPS.length - 1];

/** Day × hour heatmap of the last 7 days. Clicking a day shows it in the hour chart. */
export function WeekHeatmap({
  days,
  labels,
  grid,
  selected,
  onSelect,
}: {
  days: string[];
  labels: string[];
  grid: number[][];
  selected: string;
  onSelect: (day: string) => void;
}) {
  const [hover, setHover] = useState<{ d: number; h: number } | null>(null);
  return (
    <div>
      <div className="overflow-x-auto pb-1">
        <div className="pt-6 sm:min-w-[34rem]" onMouseLeave={() => setHover(null)}>
          <div className="flex pl-16 text-[10px] text-stone-400" aria-hidden>
            {Array.from({ length: 24 }, (_, h) => (
              <span key={h} className="flex-1 text-center">
                {h % 3 === 0 ? h : ""}
              </span>
            ))}
          </div>
          {grid.map((row, d) => {
            const total = row.reduce((s, m) => s + m, 0);
            return (
              <div key={days[d]} className="relative mt-[2px] flex items-center">
                <button
                  type="button"
                  onClick={() => onSelect(days[d])}
                  aria-pressed={days[d] === selected}
                  aria-label={`${labels[d]}: ${formatMinutes(total)}. Arată pe ore`}
                  className={`w-16 shrink-0 rounded-md px-1.5 py-3 text-left sm:py-0.5 text-xs font-medium transition ${
                    days[d] === selected ? "bg-emerald-700 text-white" : "text-stone-600 hover:bg-stone-100"
                  }`}
                >
                  {labels[d]}
                </button>
                <div className="flex flex-1 gap-[2px]" aria-hidden>
                  {row.map((m, h) => (
                    <span
                      key={h}
                      onMouseEnter={() => setHover({ d, h })}
                      onClick={() => {
                        setHover({ d, h });
                        onSelect(days[d]);
                      }}
                      className={`oc-pop h-8 sm:h-5 flex-1 cursor-pointer rounded-[4px] ${stepOf(m).cls} ${
                        hover?.d === d && hover.h === h ? "ring-2 ring-stone-900" : ""
                      }`}
                      style={{ animationDelay: `${d * 40 + h * 6}ms` }}
                    />
                  ))}
                </div>
                {hover?.d === d && (
                  <span
                    className={`${tipClass} bottom-full mb-1 max-sm:hidden`}
                    style={{ left: `calc(4rem + (100% - 4rem) * ${(hover.h + 0.5) / 24})` }}
                    role="tooltip"
                  >
                    {labels[d]}, {formatHour(hover.h)} · {formatMinutes(row[hover.h])}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <p className="mt-2 min-h-5 text-sm text-stone-600 sm:hidden" aria-hidden>
        {hover ? `${labels[hover.d]}, ${formatHour(hover.h)} · ${formatMinutes(grid[hover.d][hover.h])}` : "Atinge un pătrat ca să vezi minutele."}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-stone-500" aria-hidden>
        <span>min/oră:</span>
        {STEPS.map((s) => (
          <span key={s.label} className="flex items-center gap-1">
            <span className={`h-3 w-3 rounded-[3px] ${s.cls}`} />
            {s.label}
          </span>
        ))}
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-stone-500 hover:text-stone-800">Vezi ca tabel</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <caption className="sr-only">Minute pe telefon pe zile, pe intervale de 3 ore</caption>
            <thead>
              <tr className="text-stone-500">
                <th scope="col" className="py-1 pr-2 font-medium">Zi</th>
                {Array.from({ length: 8 }, (_, i) => (
                  <th key={i} scope="col" className="px-1 py-1 font-medium">
                    {formatHour(i * 3)}
                  </th>
                ))}
                <th scope="col" className="px-1 py-1 font-medium">Total</th>
              </tr>
            </thead>
            <tbody>
              {grid.map((row, d) => (
                <tr key={days[d]} className="border-t border-stone-100">
                  <th scope="row" className="py-1 pr-2 font-medium">{labels[d]}</th>
                  {Array.from({ length: 8 }, (_, i) => (
                    <td key={i} className="px-1 py-1 tabular-nums">
                      {row.slice(i * 3, i * 3 + 3).reduce((s, m) => s + m, 0)}
                    </td>
                  ))}
                  <td className="px-1 py-1 font-semibold">{formatMinutes(row.reduce((s, m) => s + m, 0))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

/** Horizontal bars, one per row, value at the tip. */
export function RankBars({ items }: { items: { key: string; label: string; minutes: number; note?: string }[] }) {
  const max = Math.max(1, ...items.map((i) => i.minutes));
  return (
    <ul className="space-y-2.5">
      {items.map((it, i) => (
        <li key={it.key} className="group" title={`${it.label}: ${formatMinutes(it.minutes)}`}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate font-medium text-stone-800">
              {it.label}
              {it.note && <span className="ml-1.5 text-xs font-normal text-stone-400">{it.note}</span>}
            </span>
            <span className="shrink-0 tabular-nums text-stone-600">{formatMinutes(it.minutes)}</span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-emerald-50">
            <div
              className="oc-grow-x h-2 rounded-full bg-emerald-500 transition-colors group-hover:bg-emerald-700"
              style={{ width: `${(it.minutes / max) * 100}%`, animationDelay: `${i * 70}ms` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export const categoryItems = (c: CategoryTotal[]) => c.map((x) => ({ key: x.key, label: x.label, minutes: x.minutes }));
export const appItems = (a: AppTotal[]) =>
  a.map((x) => ({ key: x.key, label: x.name, minutes: x.minutes, note: x.aggregated ? "mai multe aplicații" : x.category }));
