"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useSession } from "@/lib/auth/useSession";
import { cn } from "@/lib/utils";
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
  { value: "introvert", label: "Introvertit", hint: "7 persoane și 3 grupuri mici (maximum 4 oameni), activități liniștite." },
  { value: "middle", label: "La mijloc", hint: "5 persoane și 5 grupuri." },
  { value: "extrovert", label: "Extrovertit", hint: "3 persoane și 7 grupuri." },
];

const inputClass =
  "w-full rounded-xl border border-foreground/20 bg-background px-4 py-3 text-base outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/30";
const primaryButton =
  "w-full rounded-full bg-green-700 px-6 py-3 text-center text-base font-semibold text-white transition-colors hover:bg-green-800 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700";
const secondaryButton =
  "w-full rounded-full border border-foreground/20 px-6 py-3 text-center text-base font-semibold transition-colors hover:bg-foreground/5 disabled:opacity-60";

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
    return <p className="py-10 text-center text-sm text-foreground/60">Se încarcă profilul…</p>;
  }

  if (phase === "error" || !form) {
    return (
      <div className="flex flex-col gap-4 py-10 text-center">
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
      </div>
    );
  }

  if (phase === "complete") {
    return (
      <div className="flex flex-col gap-6 py-6 text-center">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold tracking-tight">Profilul tău e gata</h1>
          <p className="text-foreground/70">Poți merge la sugestiile de azi sau îți poți actualiza profilul.</p>
        </div>
        <Link href="/feed" className={primaryButton}>
          Mergi la sugestii
        </Link>
        <button type="button" className={secondaryButton} onClick={() => setPhase("form")}>
          Editează profilul
        </button>
      </div>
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
      router.push("/feed");
    } catch {
      setSaveError("Nu am putut salva profilul. Verifică datele și încearcă din nou.");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">Spune-ne despre tine</h1>
        <p className="text-foreground/70">Ne ajută să-ți propunem oameni și grupuri potrivite în orașul tău.</p>
      </div>

      <Section title="Despre tine">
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

      <Section title="Unde ești">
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
            <div className="flex items-center justify-between gap-3 rounded-xl bg-green-50 px-4 py-3 text-sm text-green-900">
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
            <p className="text-sm text-foreground/70">Nu ai dat acces la locație. Poți continua și fără ea.</p>
          )}
          {geo === "unavailable" && (
            <p className="text-sm text-foreground/70">Nu am putut afla locația. Poți continua și fără ea.</p>
          )}
        </Field>
      </Section>

      <Section
        title="Stil social"
        description="Din cele 10 sugestii pe zi, decide câte sunt persoane (1 la 1) și câte grupuri. Vei vedea mereu din ambele."
      >
        <Field id="socialStyle" label="Cum îți place să cunoști oameni" error={errors.socialStyle}>
          <div className="flex flex-col gap-3" role="radiogroup">
            {SOCIAL_STYLES.map((s) => (
              <label
                key={s.value}
                className={cn(
                  "flex cursor-pointer gap-3 rounded-xl border px-4 py-3",
                  form.socialStyle === s.value ? "border-green-700 bg-green-50" : "border-foreground/20",
                )}
              >
                <input
                  type="radio"
                  name="socialStyle"
                  value={s.value}
                  checked={form.socialStyle === s.value}
                  onChange={() => update("socialStyle", s.value)}
                  className="mt-1 accent-green-700"
                />
                <span className="flex flex-col">
                  <span className="font-semibold">{s.label}</span>
                  <span className="text-sm text-foreground/70">{s.hint}</span>
                </span>
              </label>
            ))}
          </div>
        </Field>
      </Section>

      <Section title="Hobby-uri" description="Alege cel puțin unul. Cu cât alegi mai multe, cu atât găsim potriviri mai bune.">
        <Field id="hobbyIds" label="Ce îți place să faci" error={errors.hobbyIds}>
          {hobbies.length === 0 ? (
            <p className="text-sm text-foreground/70">Lista de hobby-uri e goală momentan. Revino puțin mai târziu.</p>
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
                      "rounded-full border px-4 py-2 text-sm font-medium transition-colors",
                      selected
                        ? "border-green-700 bg-green-700 text-white"
                        : "border-foreground/20 hover:bg-foreground/5",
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

      <Section title="Preferințe">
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

      <Section title="Confidențialitate">
        <div id="field-gdprConsent" className="flex flex-col gap-2">
          <label className="flex cursor-pointer gap-3 rounded-xl border border-foreground/20 px-4 py-3 text-sm">
            <input
              type="checkbox"
              checked={form.gdprConsent}
              onChange={(e) => update("gdprConsent", e.target.checked)}
              className="mt-1 h-4 w-4 shrink-0 accent-green-700"
              aria-invalid={Boolean(errors.gdprConsent)}
            />
            <span className="flex flex-col gap-2">
              <span className="font-semibold">Sunt de acord cu prelucrarea datelor mele (GDPR).</span>
              <span className="text-foreground/70">
                Selfie-ul de la verificarea facială nu se păstrează niciodată: îl comparăm în browser și reținem doar că ai
                fost verificat. De pe telefon încărcăm doar profilul aplicație × oră pentru primele 10 aplicații folosite
                (ce aplicație și la ce oră), niciodată mesaje, conținut sau istoric. Poți cere oricând ștergerea contului.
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
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
          Mai sunt câteva câmpuri de completat. Le-am marcat mai sus.
        </p>
      )}
      {saveError && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
          {saveError}
        </p>
      )}

      <button type="submit" disabled={saving} className={primaryButton}>
        {saving ? "Se salvează…" : "Salvează și mergi mai departe"}
      </button>
    </form>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">{title}</h2>
        {description && <p className="text-sm text-foreground/70">{description}</p>}
      </div>
      {children}
    </section>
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
      {hint && <p className="text-xs text-foreground/60">{hint}</p>}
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
        "rounded-full border px-4 py-3 text-base font-medium transition-colors",
        selected ? "border-green-700 bg-green-700 text-white" : "border-foreground/20 hover:bg-foreground/5",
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
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-foreground/20 px-4 py-3">
      <span className="flex flex-col gap-1">
        <span className="font-medium">{label}</span>
        <span className="text-sm text-foreground/70">{hint}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-5 w-5 shrink-0 accent-green-700"
      />
    </label>
  );
}
