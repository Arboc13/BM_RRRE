"use client";
import { SparkleIcon } from "@/app/_ui/icons";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useSession } from "@/lib/auth/useSession";
import { cn } from "@/lib/utils";
import { Card } from "../_ui/ui";
import { alertError, inputClass, primaryButton, secondaryButton } from "../_ui/styles";
import { loadOnboarding, saveOnboarding, type Hobby } from "./data";
import {
  approximate,
  hasErrors,
  maxBirthDate,
  MAX_CITY,
  MAX_DISPLAY_NAME,
  toIsoDate,
  validateOnboarding,
  type OnboardingErrors,
  type OnboardingInput,
  type SocialStyle,
} from "./validate";

const SOCIAL_STYLES: { value: SocialStyle; label: string; hint: string }[] = [
  { value: "introvert", label: "Introvertit", hint: "3 activități 1 la 1 și 2 în grupuri mici (maximum 4 oameni)." },
  { value: "middle", label: "La mijloc", hint: "2 activități 1 la 1 și 3 în grup." },
  { value: "extrovert", label: "Extrovertit", hint: "1 activitate 1 la 1 și 4 în grup." },
];

/** Form sections, in order, with what "complete" means for the progress sidebar. */
const SECTIONS: { id: string; title: string; done: (f: OnboardingInput) => boolean }[] = [
  { id: "despre", title: "Despre tine", done: (f) => Boolean(f.displayName.trim() && f.birthDate && f.gender) },
  { id: "unde", title: "Unde ești", done: (f) => Boolean(f.city.trim()) },
  { id: "stil", title: "Stil social", done: (f) => Boolean(f.socialStyle) },
  { id: "hobby", title: "Hobby-uri", done: (f) => f.hobbyIds.length > 0 },
  { id: "pref", title: "Preferințe", done: () => true },
  { id: "gdpr", title: "Confidențialitate", done: (f) => f.gdprConsent },
];

type Phase = "loading" | "error" | "complete" | "form";
type GeoState = "idle" | "locating" | "denied" | "unavailable";

export function OnboardingForm() {
  const router = useRouter();
  const { user } = useSession();
  const [phase, setPhase] = useState<Phase>("loading");
  const [hobbies, setHobbies] = useState<Hobby[]>([]);
  const [form, setForm] = useState<OnboardingInput | null>(null);
  const [errors, setErrors] = useState<OnboardingErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [geo, setGeo] = useState<GeoState>("idle");
  const [reloadKey, setReloadKey] = useState(0);

  const userId = user?.id;
  const fallbackName =
    (user?.user_metadata?.full_name as string | undefined) ?? (user?.user_metadata?.name as string | undefined) ?? "";

  useEffect(() => {
    if (!userId) return;
    let active = true;
    loadOnboarding(getSupabaseBrowserClient(), userId, fallbackName.slice(0, MAX_DISPLAY_NAME))
      .then((data) => {
        if (!active) return;
        setHobbies(data.hobbies);
        setForm(data.initial);
        setPhase(data.complete ? "complete" : "form");
      })
      .catch(() => {
        if (active) setPhase("error");
      });
    return () => {
      active = false;
    };
  }, [userId, fallbackName, reloadKey]);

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

  if (phase === "complete") {
    return (
      <Card className="oc-pop relative mx-auto flex max-w-lg flex-col gap-6 overflow-hidden p-8 text-center">
        <span className="text-6xl" aria-hidden>
          <SparkleIcon />
        </span>
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold tracking-tight">Profilul tău e gata</h1>
          <p className="text-stone-600">Poți merge la panou sau îți poți actualiza profilul.</p>
        </div>
        <Link href="/panou" className={primaryButton}>
          Mergi la panou
        </Link>
        <button type="button" className={secondaryButton} onClick={() => setPhase("form")}>
          Editează profilul
        </button>
      </Card>
    );
  }

  const today = toIsoDate(new Date());

  function update<K extends keyof OnboardingInput>(key: K, value: OnboardingInput[K]) {
    setForm((f) => (f ? { ...f, [key]: value } : f));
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
    setErrors(found);
    if (hasErrors(found)) {
      const first = Object.keys(found)[0];
      document.getElementById(`field-${first}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setSaving(true);
    try {
      await saveOnboarding(getSupabaseBrowserClient(), userId, form);
      router.push("/panou");
    } catch {
      setSaveError("Nu am putut salva profilul. Verifică datele și încearcă din nou.");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-8 lg:grid-cols-[16rem_1fr]">
      <ProgressNav form={form} />
      <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">Profilul tău</p>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Spune-ne despre tine</h1>
        <p className="text-stone-600">Ne ajută să-ți propunem activități potrivite, cu oameni din orașul tău.</p>
      </div>

      <Section id="despre" title="Despre tine">
        <Field id="displayName" label="Cum să te vadă ceilalți" error={errors.displayName}>
          <input
            id="input-displayName"
            className={inputClass}
            value={form.displayName}
            maxLength={MAX_DISPLAY_NAME}
            autoComplete="given-name"
            onChange={(e) => update("displayName", e.target.value)}
          />
        </Field>
        <Field id="birthDate" label="Data nașterii" hint="Trebuie să ai cel puțin 18 ani. Ceilalți văd doar vârsta." error={errors.birthDate}>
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
        <Field id="gender" label="Gen" error={errors.gender}>
          <div className="grid grid-cols-2 gap-3">
            {(
              [
                ["F", "Femeie"],
                ["M", "Bărbat"],
              ] as const
            ).map(([value, label]) => (
              <ChoiceButton key={value} selected={form.gender === value} onClick={() => update("gender", value)}>
                {label}
              </ChoiceButton>
            ))}
          </div>
        </Field>
      </Section>

      <Section id="unde" title="Unde ești">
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
      </Section>

      <Section
        id="stil"
        title="Stil social"
        description="Din cele 5 activități pe zi, decide câte sunt 1 la 1 și câte în grup. Vei vedea mereu din ambele."
      >
        <Field id="socialStyle" label="Cum îți place să cunoști oameni" error={errors.socialStyle}>
          <div className="flex flex-col gap-3" role="radiogroup">
            {SOCIAL_STYLES.map((s) => (
              <label
                key={s.value}
                className={cn(
                  "flex cursor-pointer gap-3 rounded-xl border px-4 py-3 transition hover:-translate-y-0.5",
                  form.socialStyle === s.value ? "border-emerald-500 bg-emerald-50 shadow-sm" : "border-stone-200 bg-white/70 hover:bg-white",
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
      </Section>

      <Section id="hobby" title="Hobby-uri" description="Alege cel puțin unul. Cu cât alegi mai multe, cu atât găsim potriviri mai bune.">
        <Field id="hobbyIds" label="Ce îți place să faci" error={errors.hobbyIds}>
          {hobbies.length === 0 ? (
            <p className="text-sm text-stone-600">Lista de hobby-uri e goală momentan. Revino puțin mai târziu.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {hobbies.map((h) => {
                const selected = form.hobbyIds.includes(h.id);
                return (
                  <button
                    key={h.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleHobby(h.id)}
                    className={cn(
                      "rounded-full border px-4 py-2 text-sm font-medium transition hover:-translate-y-0.5",
                      selected
                        ? "oc-pop border-emerald-600 bg-gradient-to-r from-green-600 to-emerald-700 text-white shadow-md"
                        : "border-stone-200 bg-white/80 hover:bg-white hover:shadow-sm",
                    )}
                  >
                    {h.name_ro}
                  </button>
                );
              })}
            </div>
          )}
        </Field>
      </Section>

      <Section id="pref" title="Preferințe">
        <Toggle
          checked={form.sameGenderOnly}
          onChange={(v) => update("sameGenderOnly", v)}
          label="Doar persoane de același gen"
          hint="Îți propunem doar persoane de același gen și grupuri potrivite pentru tine."
        />
        <Toggle
          checked={form.shareHabits}
          onChange={(v) => update("shareHabits", v)}
          label="Arată obiceiurile comune de pe telefon"
          hint="Pe cardurile de potrivire poate apărea, de exemplu, „amândoi deschideți TikTok seara”. Apare doar dacă și celălalt e de acord. Nu arătăm niciodată câte minute stai pe telefon."
        />
      </Section>

      <Section id="gdpr" title="Confidențialitate">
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
                De pe telefon primim doar aplicația, categoria ei, ziua, ora și minutele: numele doar pentru primele 10
                aplicații, restul adunate pe categorii. Niciodată mesaje, conținut sau locație. Datele le vezi doar tu și
                poți deconecta telefonul sau cere ștergerea contului oricând.
              </span>
            </span>
          </label>
          {errors.gdprConsent && (
            <p role="alert" className="text-sm text-red-700">
              {errors.gdprConsent}
            </p>
          )}
        </div>
      </Section>

      {hasErrors(errors) && (
        <p role="alert" className={alertError}>
          Mai sunt câteva câmpuri de completat. Le-am marcat mai sus.
        </p>
      )}
      {saveError && (
        <p role="alert" className={alertError}>
          {saveError}
        </p>
      )}

      <button type="submit" disabled={saving} className={primaryButton}>
        {saving ? "Se salvează…" : "Salvează și mergi mai departe"}
      </button>
      </div>
    </form>
  );
}

function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <Card id={`sec-${id}`} className="flex scroll-mt-24 flex-col gap-4 p-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">{title}</h2>
        {description && <p className="text-sm text-stone-600">{description}</p>}
      </div>
      {children}
    </Card>
  );
}

/** Sticky list of sections with a progress bar; each item jumps to its section. */
function ProgressNav({ form }: { form: OnboardingInput }) {
  const done = SECTIONS.map((sec) => sec.done(form));
  const count = done.filter(Boolean).length;
  const pct = Math.round((count / SECTIONS.length) * 100);
  return (
    <aside className="lg:sticky lg:top-24 lg:self-start">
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
            className="h-full rounded-full bg-gradient-to-r from-green-500 to-emerald-600 transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
        <ol className="mt-4 hidden flex-col gap-1 lg:flex">
          {SECTIONS.map((sec, i) => (
            <li key={sec.id}>
              <a
                href={`#sec-${sec.id}`}
                className="flex items-center gap-3 rounded-xl px-2 py-2 text-sm transition hover:bg-stone-100"
              >
                <span
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold transition",
                    done[i] ? "bg-emerald-600 text-white" : "bg-stone-200 text-stone-500",
                  )}
                  aria-hidden
                >
                  {done[i] ? "✓" : i + 1}
                </span>
                <span className={done[i] ? "font-medium text-stone-900" : "text-stone-600"}>{sec.title}</span>
              </a>
            </li>
          ))}
        </ol>
      </Card>
    </aside>
  );
}

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div id={`field-${id}`} className="flex flex-col gap-2">
      <label htmlFor={`input-${id}`} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-stone-500">{hint}</p>}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

function ChoiceButton({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "rounded-full border px-4 py-3 text-base font-medium transition hover:-translate-y-0.5",
        selected ? "border-emerald-600 bg-gradient-to-r from-green-600 to-emerald-700 text-white shadow-md" : "border-stone-200 bg-white/80 hover:bg-white",
      )}
    >
      {children}
    </button>
  );
}

function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  hint: string;
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-stone-200 bg-white/70 px-4 py-3 transition hover:bg-white">
      <span className="flex flex-col gap-1">
        <span className="font-medium">{label}</span>
        <span className="text-sm text-stone-600">{hint}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-5 w-5 shrink-0 accent-emerald-600"
      />
    </label>
  );
}
