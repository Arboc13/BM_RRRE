import type { Metadata } from "next";
import "../_ui/motion.css";
import { Card, CardTitle, Logo, PageTitle } from "../_ui/ui";
import { alertError, alertInfo, inputClass, primaryButton, secondaryButton } from "../_ui/styles";

export const metadata: Metadata = { title: "Tema · Offline Club" };

/* OC39: every themed piece on one page, with sample data, no login or Supabase. */

const SWATCHES = [
  { name: "ink", className: "bg-ink text-white" },
  { name: "lilac", className: "bg-lilac" },
  { name: "mint", className: "bg-mint" },
  { name: "butter", className: "bg-butter" },
  { name: "coral", className: "bg-coral" },
  { name: "violet 700", className: "bg-green-700 text-white" },
];

const PEOPLE = [
  { initials: "AM", className: "bg-ink text-white" },
  { initials: "BC", className: "bg-butter" },
  { initials: "DI", className: "bg-mint" },
  { initials: "+1", className: "bg-white" },
];

function FeedCard() {
  return (
    <div className="relative pb-6">
      <div aria-hidden className="absolute inset-x-6 bottom-0 h-10 rounded-[28px] bg-butter" />
      <div aria-hidden className="absolute inset-x-3 bottom-3 h-10 rounded-[28px] bg-mint" />
      <article className="oc-pop relative flex flex-col gap-4 rounded-[28px] bg-lilac p-6 text-ink">
        <div className="absolute -top-5 right-4 flex h-24 w-24 rotate-[10deg] flex-col items-center justify-center rounded-full bg-coral text-center leading-none">
          <span className="text-2xl font-extrabold">−2 h</span>
          <span className="mt-1 text-xs font-semibold">de jocuri pe telefon</span>
        </div>
        <h3 className="max-w-[14rem] text-4xl font-extrabold leading-none">Seară de Catan</h3>
        <ul className="flex flex-wrap gap-2 text-sm font-semibold">
          <li className="rounded-full bg-white px-3.5 py-2">Azi, 18:00</li>
          <li className="rounded-full bg-white px-3.5 py-2">1,2 km</li>
          <li className="rounded-full bg-white px-3.5 py-2">4 din 6 locuri</li>
        </ul>
        <p>[Loc partener], Piața Muzeului</p>
        <div className="flex items-center gap-3">
          <div className="flex shrink-0">
            {PEOPLE.map((p, i) => (
              <span
                key={p.initials}
                className={`flex h-9 w-9 items-center justify-center rounded-full border-2 border-lilac text-xs font-semibold ${p.className} ${i ? "-ml-2.5" : ""}`}
              >
                {p.initials}
              </span>
            ))}
          </div>
          <span className="text-sm font-semibold">Toți au încredere de nivel 3+</span>
        </div>
        <p>
          <b>De ce tu:</b> joia, între 17 și 19, stai cel mai mult pe jocuri, iar strategia e hobby-ul tău.
        </p>
      </article>
    </div>
  );
}

export default function ThemePage() {
  return (
    <div className="min-h-screen bg-white text-stone-900">
      <header className="border-b border-stone-200">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <Logo />
          <span className="rounded-full bg-stone-100 px-3 py-1.5 text-sm font-semibold">6 h 40 min câștigate</span>
        </div>
      </header>
      <main className="oc-fade-up mx-auto grid max-w-6xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex flex-col gap-8">
          <PageTitle eyebrow="OC39 · tema Joacă" title="Salut, Ana. Azi ai 5 ieșiri.">
            Toate piesele temei pe o singură pagină, cu date de exemplu.
          </PageTitle>
          <Card>
            <CardTitle>Culori</CardTitle>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
              {SWATCHES.map((s) => (
                <div key={s.name} className={`flex h-20 items-end rounded-2xl p-2 text-xs font-semibold ${s.className}`}>
                  {s.name}
                </div>
              ))}
            </div>
          </Card>
          <Card>
            <CardTitle>Butoane și câmpuri</CardTitle>
            <div className="grid gap-3 sm:grid-cols-2">
              <button type="button" className={primaryButton}>Mă înscriu</button>
              <button type="button" className={secondaryButton}>Următoarea activitate</button>
              <label className="flex flex-col gap-1.5 text-sm font-semibold sm:col-span-2">
                Email
                <input className={inputClass} type="email" placeholder="ana@exemplu.ro" />
              </label>
              <p className={alertInfo}>Activitatea e confirmată. S-a deschis chatul de grup.</p>
              <p className={alertError}>Nu s-au adunat destui oameni, așa că am anulat-o.</p>
            </div>
          </Card>
          <Card lift>
            <CardTitle aside={<span className="text-sm text-green-700">vezi tot</span>}>Card obișnuit</CardTitle>
            <p className="text-stone-600">Fundal alb, colțuri mari, fără umbre și fără blur. Culoarea rămâne pentru activități.</p>
          </Card>
        </div>
        <section aria-label="Cardul din feed" className="flex flex-col gap-4">
          <div className="flex items-center gap-1.5" aria-hidden>
            <span className="h-2 w-2 rounded-full bg-ink" />
            <span className="h-2 w-6 rounded-full bg-ink" />
            <span className="h-2 w-2 rounded-full bg-stone-200" />
            <span className="h-2 w-2 rounded-full bg-stone-200" />
            <span className="h-2 w-2 rounded-full bg-stone-200" />
          </div>
          <FeedCard />
          <div className="flex gap-2.5">
            <button
              type="button"
              aria-label="Sari peste"
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-white text-xl font-bold"
            >
              ✕
            </button>
            <button type="button" className={primaryButton}>Mă înscriu</button>
          </div>
        </section>
      </main>
    </div>
  );
}
