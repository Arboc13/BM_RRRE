"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/* Small form controls for the onboarding flow, in the /demo3 look. */

/** A labelled field. With `group`, renders a fieldset + legend (for chips, radios, buttons). */
export function Field({
  id,
  label,
  hint,
  error,
  group = false,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  group?: boolean;
  children: ReactNode;
}) {
  const hintId = hint ? `hint-${id}` : undefined;
  const body = (
    <>
      {children}
      {hint && (
        <p id={hintId} className="text-xs text-stone-500">
          {hint}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </>
  );
  if (group) {
    return (
      <fieldset id={`field-${id}`} aria-describedby={hintId} className="flex min-w-0 flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">{label}</legend>
        {body}
      </fieldset>
    );
  }
  return (
    <div id={`field-${id}`} className="flex flex-col gap-2">
      <label htmlFor={`input-${id}`} className="text-sm font-medium">
        {label}
      </label>
      {body}
    </div>
  );
}

const selectedPill =
  "oc-pop border-emerald-600 bg-gradient-to-r from-green-600 to-emerald-700 text-white shadow-md shadow-emerald-900/15";
const idlePill = "border-stone-200 bg-white/80 text-stone-800 hover:bg-white hover:shadow-sm";
const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700";

/** Toggle chip (aria-pressed). */
export function Chip({
  selected,
  onClick,
  children,
  label,
  size = "md",
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
  /** Accessible name when the visible text is abbreviated. */
  label?: string;
  size?: "sm" | "md" | "lg";
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={label}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border font-medium transition hover:-translate-y-0.5 motion-reduce:hover:translate-y-0",
        focusRing,
        size === "sm" && "min-w-11 px-3 py-1.5 text-sm",
        size === "md" && "px-4 py-2 text-sm",
        size === "lg" && "px-5 py-3 text-base",
        selected ? selectedPill : idlePill,
      )}
    >
      {children}
    </button>
  );
}

/** Segmented control built on native radios (arrow keys work out of the box). */
export function Segmented<T extends string | number>({
  name,
  value,
  options,
  onChange,
}: {
  name: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="grid rounded-full bg-stone-100 p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <label key={String(o.value)} className="relative cursor-pointer">
          <input
            type="radio"
            name={name}
            value={String(o.value)}
            checked={value === o.value}
            onChange={() => onChange(o.value)}
            className="peer sr-only"
          />
          <span className="block rounded-full px-3 py-2.5 text-center text-sm font-semibold text-stone-600 transition peer-checked:bg-white peer-checked:text-emerald-800 peer-checked:shadow-md peer-focus-visible:ring-2 peer-focus-visible:ring-green-700">
            {o.label}
          </span>
        </label>
      ))}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  hint,
  disabled = false,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  hint: string;
  disabled?: boolean;
}) {
  return (
    <label
      className={cn(
        "flex items-start justify-between gap-4 rounded-xl border border-stone-200 bg-white/70 px-4 py-3 transition",
        disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:bg-white",
      )}
    >
      <span className="flex flex-col gap-1">
        <span className="font-medium">{label}</span>
        <span className="text-sm text-stone-600">{hint}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-5 w-5 shrink-0 accent-emerald-600"
      />
    </label>
  );
}
