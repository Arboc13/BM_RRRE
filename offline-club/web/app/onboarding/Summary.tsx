"use client";

import Link from "next/link";
import { SparkleIcon } from "@/app/_ui/icons";
import { HABIT_CATEGORY_LABELS } from "@/lib/habits";
import { Card, CardTitle, Confetti } from "../_ui/ui";
import { primaryButton, secondaryButton } from "../_ui/styles";
import { suggestionSummary } from "./questionnaire";
import { CATEGORY_ICONS, HOUR_LABELS } from "./QuestionnaireSteps";
import type { OnboardingInput, SocialStyle } from "./validate";
import { GetAppCta } from "@/app/conectare/GetAppCta";

export const STYLE_LABELS: Record<SocialStyle, string> = {
  introvert: "Introvertit",
  middle: "La mijloc",
  extrovert: "Extrovertit",
};

/** Live summary of what we will do with the answers. */
export function SummaryCard({ form, className = "" }: { form: OnboardingInput; className?: string }) {
  const sentence = suggestionSummary(form, form.maxActivityHour);
  return (
    <Card className={`p-5 ${className}`} labelledBy="summary-title">
      <CardTitle id="summary-title">Rezumat</CardTitle>
      <p aria-live="polite" className={sentence ? "font-semibold text-stone-900" : "text-sm text-stone-500"}>
        {sentence ?? "Spune-ne pe ce stai pe telefon și când, iar aici apare ce îți propunem."}
      </p>
      {form.categories.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Categorii alese">
          {form.categories.map((c) => (
            <li
              key={c}
              className="oc-pop rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-900"
            >
              <span aria-hidden>{CATEGORY_ICONS[c]}</span> {HABIT_CATEGORY_LABELS[c]}
              {form.wantLess.includes(c) && <span className="text-emerald-700"> · mai puțin</span>}
            </li>
          ))}
        </ul>
      )}
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-xs text-stone-500">Ieși până la</dt>
          <dd className="font-medium">{HOUR_LABELS[form.maxActivityHour]}</dd>
        </div>
        <div>
          <dt className="text-xs text-stone-500">Stil social</dt>
          <dd className="font-medium">{STYLE_LABELS[form.socialStyle]}</dd>
        </div>
      </dl>
    </Card>
  );
}

/** Shown after saving (with confetti) and when a complete profile opens the page. */
export function SuccessScreen({
  form,
  celebrate,
  onEdit,
}: {
  form: OnboardingInput;
  celebrate: boolean;
  onEdit: () => void;
}) {
  const sentence = suggestionSummary(form, form.maxActivityHour);
  return (
    <Card className="oc-pop relative mx-auto flex max-w-lg flex-col gap-6 overflow-hidden p-8 text-center" labelledBy="done-title">
      {celebrate && <Confetti pieces={36} />}
      <span className="oc-bob text-6xl" aria-hidden>
        <SparkleIcon />
      </span>
      <div className="flex flex-col gap-2">
        <h1 id="done-title" tabIndex={-1} className="text-3xl font-bold tracking-tight outline-none">
          {celebrate ? "Gata, ești în club!" : "Profilul tău e gata"}
        </h1>
        <p className="text-stone-600">
          {sentence ?? "Îți propunem activități la orele la care stai de obicei pe telefon."}
        </p>
        <p className="text-sm text-stone-500">
          Instalează aplicația pe telefon ca să le potrivim după obiceiurile tale reale, nu doar după chestionar.
        </p>
      </div>
      <div className="flex flex-col gap-3">
        <Link href="/feed" className={primaryButton}>
          Vezi activitățile de azi
        </Link>
        <GetAppCta className={secondaryButton} />
        <button
          type="button"
          className="text-sm font-semibold text-stone-600 underline-offset-4 hover:underline"
          onClick={onEdit}
        >
          Editează răspunsurile
        </button>
      </div>
    </Card>
  );
}
