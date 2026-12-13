"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useSession } from "@/lib/auth/useSession";
import { cn } from "@/lib/utils";
import { Card } from "../_ui/ui";
import { alertError, inputClass, primaryButton, secondaryButton } from "../_ui/styles";
import { Chip, Field, Toggle } from "./controls";
import { loadOnboarding, saveOnboarding, UsernameTakenError, type Hobby } from "./data";
import { toggleApp } from "./questionnaire";
import { AppsStep, DEFAULT_FREE_WINDOW, FreeStep, GoalStep, HourStep, WhenStep } from "./QuestionnaireSteps";
import { SuccessScreen, SummaryCard } from "./Summary";
import {
  approximate,
  hasErrors,
  maxBirthDate,
  MAX_CITY,
  MAX_FIRST_NAME,
  MAX_LAST_NAME,
  toIsoDate,
  validateOnboarding,
  type Gender,
  type OnboardingErrors,
  type OnboardingField,
  type OnboardingInput,
  type SocialStyle,
} from "./validate";

const SOCIAL_STYLES: { value: SocialStyle; label: string; hint: string }[] = [
  { value: "introvert", label: "Introvertit", hint: "3 activități 1 la 1 și 2 în grupuri mici (maximum 4 oameni)." },
  { value: "middle", label: "La mijloc", hint: "2 activități 1 la 1 și 3 în grup." },
  { value: "extrovert", label: "Extrovertit", hint: "1 activitate 1 la 1 și 4 în grup." },
];

const GENDERS: { value: Gender; label: string }[] = [
  { value: "F", label: "Femeie" },
  { value: "M", label: "Bărbat" },
  { value: "X", label: "Prefer să nu spun" },
];

interface Step {
  id: string;
  title: string;
  description?: string;
  /** Fields validated before leaving the step. */
  fields: OnboardingField[];
  /** Whether the step counts as done in the progress sidebar; optional steps count once visited. */
  done: (f: OnboardingInput, visited: boolean) => boolean;
}

const hasAllWindows = (f: OnboardingInput) =>
  f.categories.length > 0 &&
  f.categories.every((c) => f.timeWindows.some((w) => w.category === c && w.days.length > 0));

const STEPS: Step[] = [
  {
    id: "despre",
    title: "Despre tine",
    fields: ["firstName", "lastName", "username", "phone", "birthDate", "gender"],
    done: (f) =>
      Boolean(f.firstName.trim() && f.lastName.trim() && f.username.trim() && f.phone.trim() && f.birthDate && f.gender),
  },
  { id: "unde", title: "Unde ești", fields: ["city", "location"], done: (f) => Boolean(f.city.trim()) },
  {
    id: "aplicatii",
    title: "Aplicații",
    description: "Câteva întrebări scurte despre telefon, ca să-ți propunem ceva mai bun de făcut în timpul ăsta.",
    // categories and wantLess are derived from the apps (toggleApp); their errors show on this step.
    fields: ["targetApps", "categories", "wantLess"],
    done: (f) => f.targetApps.length > 0,
  },
  { id: "obiectiv", title: "Obiectiv", fields: ["dailyGoalMinutes"], done: (f) => f.dailyGoalMinutes !== null },
  {
    id: "timp-liber",
    title: "Timp liber",
    fields: ["freeWindows"],
    done: (f, v) => v && f.freeWindows.length > 0 && f.freeWindows.every((w) => w.days.length > 0),
  },
  {
    id: "cand",
    title: "Când stai pe telefon",
    description:
      "Când stai de obicei pe aplicațiile alese? Nu trebuie să fie exact, ne ajustăm după datele de pe telefon.",
    fields: ["timeWindows"],
    done: hasAllWindows,
  },
  { id: "ora", title: "Ora limită", fields: ["maxActivityHour"], done: (_f, v) => v },
  {
    id: "stil",
    title: "Stil social",
    description: "Din cele 5 activități pe zi, decide câte sunt 1 la 1 și câte în grup. Vei vedea mereu din ambele.",
    fields: ["socialStyle"],
    done: (_f, v) => v,
  },
  {
    id: "hobby",
    title: "Hobby-uri",
    description: "Alege cel puțin unul. Cu cât alegi mai multe, cu atât găsim potriviri mai bune.",
    fields: ["hobbyIds"],
    done: (f) => f.hobbyIds.length > 0,
  },
  { id: "pref", title: "Preferințe", fields: [], done: (_f, v) => v },
  { id: "gdpr", title: "Confidențialitate", fields: ["gdprConsent"], done: (f) => f.gdprConsent },
];

const LAST = STEPS.length - 1;

type Phase = "loading" | "error" | "complete" | "saved" | "form";
type GeoState = "idle" | "locating" | "denied" | "unavailable";

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function pick(errors: OnboardingErrors, fields: OnboardingField[]): OnboardingErrors {
  return Object.fromEntries(Object.entries(errors).filter(([k]) => fields.includes(k as OnboardingField)));
}

export function OnboardingForm() {
  const { user } = useSession();
  const [phase, setPhase] = useState<Phase>("loading");
  const [hobbies, setHobbies] = useState<Hobby[]>([]);
  const [form, setForm] = useState<OnboardingInput | null>(null);
  // The gender saved on the profile, if any: the database does not let it change (OC53).
  const [savedGender, setSavedGender] = useState<OnboardingInput["gender"]>("");
  const [errors, setErrors] = useState<OnboardingErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [geo, setGeo] = useState<GeoState>("idle");
  const [reloadKey, setReloadKey] = useState(0);
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<"next" | "prev">("next");
  const [visited, setVisited] = useState<Set<number>>(() => new Set([0]));
  const headingRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  const userId = user?.id;
  const fallbackName =
    (user?.user_metadata?.full_name as string | undefined) ?? (user?.user_metadata?.name as string | undefined) ?? "";

  useEffect(() => {
    if (!userId) return;
    let active = true;
    loadOnboarding(getSupabaseBrowserClient(), userId, fallbackName.slice(0, MAX_FIRST_NAME))
      .then((data) => {
        if (!active) return;
        setHobbies(data.hobbies);
        const initial = data.initial;
        setForm(initial.freeWindows.length > 0 ? initial : { ...initial, freeWindows: [DEFAULT_FREE_WINDOW] });
        setSavedGender(data.initial.gender);
        setPhase(data.complete ? "complete" : "form");
      })
      .catch(() => {
        if (active) setPhase("error");
      });
    return () => {
      active = false;
    };
  }, [userId, fallbackName, reloadKey]);

  // After a step change, move focus to the new heading and bring it into view.
  useEffect(() => {
    if (!moved.current) return;
    const el = headingRef.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "center" });
  }, [step]);

  useEffect(() => {
    if (phase === "saved") document.getElementById("done-title")?.focus();
  }, [phase]);

  if (phase === "loading") {
    return <p className="py-10 text-center text-sm text-stone-500">Se încarcă profilul…</p>;
  }

  if (phase === "error" || !form) {
    return (
      <Card className="mx-auto flex max-w-md flex-col gap-4 py-8 text-center">
        <p role="alert">Nu am putut încărca profilul. Verifică internetul și încearcă din nou.</p>
        <button
          type="button"
          className={primaryButton}
          onClick={() => {
            setPhase("loading");
            setReloadKey((k) => k + 1);
          }}
        >
          Încearcă din nou
        </button>
      </Card>
    );
  }

  if (phase === "complete" || phase === "saved") {
    return (
      <SuccessScreen
        form={form}
        celebrate={phase === "saved"}
        onEdit={() => {
          moved.current = false;
          setStep(0);
          setPhase("form");
        }}
      />
    );
  }

  const today = toIsoDate(new Date());
  const current = STEPS[step];

  function update<K extends keyof OnboardingInput>(key: K, value: OnboardingInput[K]) {
    setForm((f) => (f ? { ...f, [key]: value } : f));
  }

  function goTo(index: number) {
    if (index === step) return;
    moved.current = true;
    setDirection(index > step ? "next" : "prev");
    setStep(index);
    setVisited((v) => new Set(v).add(index));
    setErrors({});
    setSaveError(null);
  }

  function toggleHobby(id: string) {
    setForm((f) =>
      f ? { ...f, hobbyIds: f.hobbyIds.includes(id) ? f.hobbyIds.filter((h) => h !== id) : [...f.hobbyIds, id] } : f,
    );
  }

  function locateMe() {
    if (!("geolocation" in navigator)) {
      setGeo("unavailable");
      return;
    }
    setGeo("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((f) =>
          f ? { ...f, lat: approximate(pos.coords.latitude), lng: approximate(pos.coords.longitude) } : f,
        );
        setGeo("idle");
      },
      (err) => setGeo(err.code === err.PERMISSION_DENIED ? "denied" : "unavailable"),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
    );
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!form || !userId) return;
    setSaveError(null);
    const found = validateOnboarding(form, today);

    // Not on the last step yet: check this step only, then move on.
    if (step < LAST) {
      const mine = pick(found, current.fields);
      setErrors(mine);
      if (!hasErrors(mine)) goTo(step + 1);
      return;
    }

    if (hasErrors(found)) {
      const first = STEPS.findIndex((s) => hasErrors(pick(found, s.fields)));
      const target = first >= 0 ? first : step;
      goTo(target);
      setErrors(pick(found, STEPS[target].fields));
      return;
    }
    setSaving(true);
    try {
      await saveOnboarding(getSupabaseBrowserClient(), userId, form);
      setPhase("saved");
    } catch (err) {
      if (err instanceof UsernameTakenError) {
        goTo(0);
        setErrors({ username: err.message });
      } else {
        setSaveError("Nu am putut salva profilul. Verifică datele și încearcă din nou.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-8 lg:grid-cols-[16rem_1fr]">
      <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
        <ProgressNav form={form} step={step} visited={visited} onGo={goTo} />
        <SummaryCard form={form} className="hidden lg:block" />
      </aside>

      <div className="flex min-w-0 flex-col gap-6">
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">Profilul tău</p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Spune-ne despre tine</h1>
          <p className="text-stone-600">
            Ne ajută să-ți propunem activități potrivite, la orele la care stai de obicei pe telefon, cu oameni din orașul
            tău.
          </p>
        </div>

        <Card
          key={current.id}
          id={`sec-${current.id}`}
          labelledBy="step-heading"
          className={cn("flex scroll-mt-24 flex-col gap-5 p-6", direction === "next" ? "oc-slide-next" : "oc-slide-prev")}
        >
          <div className="flex flex-col gap-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
              Pasul {step + 1} din {STEPS.length}
            </p>
            <h2 id="step-heading" ref={headingRef} tabIndex={-1} className="text-xl font-semibold outline-none">
              {current.title}
            </h2>
            {current.description && <p className="text-sm text-stone-600">{current.description}</p>}
          </div>

          {current.id === "despre" && (
            <>
              <Field id="firstName" label="Prenume" error={errors.firstName}>
                <input
                  id="input-firstName"
                  className={inputClass}
                  value={form.firstName}
                  maxLength={MAX_FIRST_NAME}
                  autoComplete="given-name"
                  onChange={(e) => update("firstName", e.target.value)}
                />
              </Field>
              <Field id="lastName" label="Nume" hint="Ceilalți văd doar prenumele." error={errors.lastName}>
                <input
                  id="input-lastName"
                  className={inputClass}
                  value={form.lastName}
                  maxLength={MAX_LAST_NAME}
                  autoComplete="family-name"
                  onChange={(e) => update("lastName", e.target.value)}
                />
              </Field>
              <Field
                id="username"
                label="Nume de utilizator"
                hint="Doar litere mici, cifre, punct și _, 3–20 de caractere."
                error={errors.username}
              >
                <input
                  id="input-username"
                  className={inputClass}
                  value={form.username}
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  onChange={(e) => update("username", e.target.value)}
                />
              </Field>
              <Field id="phone" label="Telefon" hint="Nu îl arătăm nimănui." error={errors.phone}>
                <input
                  id="input-phone"
                  type="tel"
                  inputMode="tel"
                  className={inputClass}
                  value={form.phone}
                  autoComplete="tel"
                  placeholder="07xx xxx xxx"
                  onChange={(e) => update("phone", e.target.value)}
                />
              </Field>
              <Field
                id="birthDate"
                label="Data nașterii"
                hint="Trebuie să ai cel puțin 18 ani. Ceilalți văd doar vârsta."
                error={errors.birthDate}
              >
                <input
                  id="input-birthDate"
                  type="date"
                  className={inputClass}
                  value={form.birthDate}
                  max={maxBirthDate(today)}
                  min="1900-01-01"
                  onChange={(e) => update("birthDate", e.target.value)}
                />
              </Field>
              <Field id="gender" group label="Gen" error={errors.gender}>
                <div className="grid gap-2 sm:grid-cols-3">
                  {GENDERS.filter((g) => !savedGender || g.value === savedGender).map((g) => (
                    <Chip
                      key={g.value}
                      size="lg"
                      selected={form.gender === g.value}
                      onClick={() =>
                        setForm((f) =>
                          f
                            ? { ...f, gender: g.value, sameGenderOnly: g.value === "X" ? false : f.sameGenderOnly }
                            : f,
                        )
                      }
                    >
                      {g.label}
                    </Chip>
                  ))}
                </div>
                {savedGender && (
                  <p className="text-sm text-stone-600">Genul nu se mai poate schimba după ce l-ai ales.</p>
                )}
              </Field>
            </>
          )}

          {current.id === "unde" && (
            <>
              <Field id="city" label="Oraș" error={errors.city}>
                <input
                  id="input-city"
                  className={inputClass}
                  value={form.city}
                  maxLength={MAX_CITY}
                  autoComplete="address-level2"
                  placeholder="de ex. Cluj-Napoca"
                  onChange={(e) => update("city", e.target.value)}
                />
              </Field>
              <Field
                id="location"
                group
                label="Locație aproximativă (opțional)"
                hint="O folosim doar ca să calculăm distanța, rotunjită la circa 1 km. Nu o arătăm nimănui."
                error={errors.location}
              >
                {form.lat !== null && form.lng !== null ? (
                  <div className="flex items-center justify-between gap-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
                    <span>Locația a fost salvată.</span>
                    <button
                      type="button"
                      className="font-semibold underline underline-offset-4"
                      onClick={() => setForm((f) => (f ? { ...f, lat: null, lng: null } : f))}
                    >
                      Șterge
                    </button>
                  </div>
                ) : (
                  <button type="button" className={secondaryButton} disabled={geo === "locating"} onClick={locateMe}>
                    {geo === "locating" ? "Se caută locația…" : "Folosește locația mea"}
                  </button>
                )}
                {geo === "denied" && (
                  <p className="text-sm text-stone-600">Nu ai dat acces la locație. Poți continua și fără ea.</p>
                )}
                {geo === "unavailable" && (
                  <p className="text-sm text-stone-600">Nu am putut afla locația. Poți continua și fără ea.</p>
                )}
              </Field>
            </>
          )}

          {current.id === "aplicatii" && (
            <AppsStep form={form} errors={errors} onToggle={(a) => setForm((f) => (f ? toggleApp(f, a) : f))} />
          )}

          {current.id === "obiectiv" && (
            <GoalStep form={form} errors={errors} onChange={(m) => update("dailyGoalMinutes", m)} />
          )}

          {current.id === "timp-liber" && (
            <FreeStep form={form} errors={errors} onChange={(w) => update("freeWindows", w)} />
          )}

          {current.id === "cand" && (
            <WhenStep
              form={form}
              errors={errors}
              onChange={(w) =>
                setForm((f) =>
                  f ? { ...f, timeWindows: f.timeWindows.map((x) => (x.category === w.category ? w : x)) } : f,
                )
              }
            />
          )}

          {current.id === "ora" && (
            <HourStep form={form} errors={errors} onChange={(h) => update("maxActivityHour", h)} />
          )}

          {current.id === "stil" && (
            <Field id="socialStyle" group label="Cum îți place să cunoști oameni" error={errors.socialStyle}>
              <div className="flex flex-col gap-3">
                {SOCIAL_STYLES.map((s) => (
                  <label
                    key={s.value}
                    className={cn(
                      "flex cursor-pointer gap-3 rounded-xl border px-4 py-3 transition hover:-translate-y-0.5 motion-reduce:hover:translate-y-0",
                      form.socialStyle === s.value
                        ? "border-emerald-500 bg-emerald-50 shadow-sm"
                        : "border-stone-200 bg-white/70 hover:bg-white",
                    )}
                  >
                    <input
                      type="radio"
                      name="socialStyle"
                      value={s.value}
                      checked={form.socialStyle === s.value}
                      onChange={() => update("socialStyle", s.value)}
                      className="mt-1 accent-emerald-600"
                    />
                    <span className="flex flex-col">
                      <span className="font-semibold">{s.label}</span>
                      <span className="text-sm text-stone-600">{s.hint}</span>
                    </span>
                  </label>
                ))}
              </div>
            </Field>
          )}

          {current.id === "hobby" && (
            <Field id="hobbyIds" group label="Ce îți place să faci" error={errors.hobbyIds}>
              {hobbies.length === 0 ? (
                <p className="text-sm text-stone-600">Lista de hobby-uri e goală momentan. Revino puțin mai târziu.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {hobbies.map((h) => (
                    <Chip key={h.id} selected={form.hobbyIds.includes(h.id)} onClick={() => toggleHobby(h.id)}>
                      {h.name_ro}
                    </Chip>
                  ))}
                </div>
              )}
            </Field>
          )}

          {current.id === "pref" && (
            <>
              <Toggle
                checked={form.gender !== "X" && form.sameGenderOnly}
                disabled={form.gender === "X"}
                onChange={(v) => update("sameGenderOnly", v)}
                label="Doar persoane de același gen"
                hint={
                  form.gender === "X"
                    ? "Nu e disponibilă pentru că ai ales „Prefer să nu spun”: fără gen nu știm cu cine să te potrivim. O poți activa dacă alegi genul la primul pas."
                    : "Îți propunem doar persoane de același gen și grupuri potrivite pentru tine."
                }
              />
              <Toggle
                checked={form.shareHabits}
                onChange={(v) => update("shareHabits", v)}
                label="Arată obiceiurile comune de pe telefon"
                hint="Pe cardurile de potrivire poate apărea, de exemplu, „amândoi deschideți TikTok seara”. Apare doar dacă și celălalt e de acord. Nu arătăm niciodată câte minute stai pe telefon."
              />
            </>
          )}

          {current.id === "gdpr" && (
            <div id="field-gdprConsent" className="flex flex-col gap-2">
              <label className="flex cursor-pointer gap-3 rounded-xl border border-stone-200 bg-white/70 px-4 py-3 text-sm">
                <input
                  type="checkbox"
                  checked={form.gdprConsent}
                  onChange={(e) => update("gdprConsent", e.target.checked)}
                  className="mt-1 h-4 w-4 shrink-0 accent-emerald-600"
                  aria-invalid={Boolean(errors.gdprConsent)}
                />
                <span className="flex flex-col gap-2">
                  <span className="font-semibold">Sunt de acord cu prelucrarea datelor mele (GDPR).</span>
                  <span className="text-stone-600">
                    De pe telefon primim doar aplicația, categoria ei, ziua, ora și minutele: numele doar pentru primele
                    10 aplicații, restul adunate pe categorii. Niciodată mesaje, conținut sau locație. Răspunsurile la
                    chestionar și datele de pe telefon le vezi doar tu și poți deconecta telefonul sau cere ștergerea
                    contului oricând. Păstrăm și numele complet și numărul de telefon: le vezi doar tu și nu le arătăm
                    niciodată altor oameni.
                  </span>
                </span>
              </label>
              {errors.gdprConsent && (
                <p role="alert" className="text-sm text-red-700">
                  {errors.gdprConsent}
                </p>
              )}
            </div>
          )}

          {saveError && (
            <p role="alert" className={alertError}>
              {saveError}
            </p>
          )}

          <div className="mt-2 flex flex-col-reverse gap-3 sm:flex-row">
            {step > 0 && (
              <button type="button" className={cn(secondaryButton, "sm:w-auto")} onClick={() => goTo(step - 1)}>
                Înapoi
              </button>
            )}
            <button type="submit" disabled={saving} className={cn(primaryButton, "sm:flex-1")}>
              {step < LAST ? "Continuă" : saving ? "Se salvează…" : "Salvează și gata"}
            </button>
          </div>
        </Card>

        <SummaryCard form={form} className="lg:hidden" />
      </div>
    </form>
  );
}

/** Progress bar plus the list of steps; each item jumps to its step. */
function ProgressNav({
  form,
  step,
  visited,
  onGo,
}: {
  form: OnboardingInput;
  step: number;
  visited: Set<number>;
  onGo: (index: number) => void;
}) {
  const done = STEPS.map((s, i) => s.done(form, visited.has(i) && i !== step));
  const count = done.filter(Boolean).length;
  const pct = Math.round((count / STEPS.length) * 100);
  return (
    <Card className="p-5">
      <div className="flex items-baseline justify-between">
        <p className="text-sm font-semibold uppercase tracking-wide text-stone-500">Completat</p>
        <p className="text-2xl font-bold text-emerald-700">{pct}%</p>
      </div>
      <div
        className="mt-3 h-2 overflow-hidden rounded-full bg-stone-200"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Cât din profil ai completat"
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-green-500 to-emerald-600 transition-all duration-500 motion-reduce:transition-none"
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="mt-3 text-sm text-stone-600 lg:hidden">
        Pasul {step + 1} din {STEPS.length}: <span className="font-medium text-stone-900">{STEPS[step].title}</span>
      </p>
      <nav aria-label="Pașii profilului" className="mt-4 hidden lg:block">
        <ol className="flex flex-col gap-1">
          {STEPS.map((s, i) => (
            <li key={s.id}>
              <button
                type="button"
                aria-current={i === step ? "step" : undefined}
                onClick={() => onGo(i)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-sm transition focus-visible:outline-2 focus-visible:outline-green-700",
                  i === step ? "bg-emerald-50" : "hover:bg-stone-100",
                )}
              >
                <span
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold transition",
                    done[i]
                      ? "bg-emerald-600 text-white"
                      : i === step
                        ? "bg-emerald-100 text-emerald-800 ring-2 ring-emerald-500"
                        : "bg-stone-200 text-stone-500",
                  )}
                  aria-hidden
                >
                  {done[i] ? "✓" : i + 1}
                </span>
                <span className={i === step || done[i] ? "font-medium text-stone-900" : "text-stone-600"}>
                  {s.title}
                  {done[i] && <span className="sr-only"> (completat)</span>}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </nav>
    </Card>
  );
}
