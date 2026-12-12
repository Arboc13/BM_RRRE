import type { Metadata } from "next";
import Image from "next/image";
import { EventPhotoBackdrop } from "@/app/_ui/EventPhoto";
import { CloseIcon } from "@/app/_ui/icons";
import "../_ui/motion.css";
import { HamsterNote } from "../_ui/HamsterNote";
import { SiteHeader } from "../_ui/SiteHeader";
import { Card, CardTitle, PageTitle } from "../_ui/ui";
import { primaryButton } from "../_ui/styles";

export const metadata: Metadata = { title: "Tema · OutThere" };

/* OC39: how a signed-in page looks in the OutThere brand, with sample data, no Supabase reads. */

const PEOPLE = [
  { initials: "AM", className: "bg-ink text-cream" },
  { initials: "BC", className: "bg-butter" },
  { initials: "DI", className: "bg-blush" },
  { initials: "+1", className: "bg-white" },
];

function FeedCard() {
  return (
    <div className="relative pb-6">
      <div aria-hidden className="absolute inset-x-6 bottom-0 h-10 rounded-[28px] bg-butter" />
      <div aria-hidden className="absolute inset-x-3 bottom-3 h-10 rounded-[28px] bg-blush" />
      <article className="relative flex flex-col gap-4 rounded-[28px] bg-mint p-6 sm:p-8">
        <div className="group relative -mx-6 -mt-6 h-52 overflow-hidden rounded-t-[28px] bg-green-950 sm:-mx-8 sm:-mt-8 sm:h-60">
          <EventPhotoBackdrop card={{ template_key: "board-games-night", category: "games" }} priority />
        </div>
        <div className="absolute -top-5 right-5 z-10 flex h-24 w-24 rotate-[10deg] flex-col items-center justify-center rounded-full bg-fur text-center leading-none">
          <span className="font-[family-name:var(--font-display)] text-2xl font-bold">−2 h</span>
          <span className="mt-1 text-xs font-extrabold">de jocuri pe telefon</span>
        </div>
        <p className="text-sm font-extrabold uppercase tracking-wider text-stone-600">Activitatea 2 din 5</p>
        <h2 className="max-w-[16rem] text-4xl font-bold leading-none sm:text-5xl">Seară de Catan</h2>
        <ul className="flex flex-wrap gap-2 text-sm font-extrabold">
          <li className="rounded-full bg-white px-3.5 py-2">Azi, 18:00</li>
          <li className="rounded-full bg-white px-3.5 py-2">1,2 km</li>
          <li className="rounded-full bg-white px-3.5 py-2">4 din 6 locuri</li>
          <li className="rounded-full bg-white px-3.5 py-2">+30 semințe</li>
        </ul>
        <p>[Loc partener], Piața Muzeului</p>
        <div className="flex items-center gap-3">
          <div className="flex shrink-0">
            {PEOPLE.map((p, i) => (
              <span
                key={p.initials}
                className={`flex h-9 w-9 items-center justify-center rounded-full border-2 border-mint text-xs font-extrabold ${p.className} ${i ? "-ml-2.5" : ""}`}
              >
                {p.initials}
              </span>
            ))}
          </div>
          <span className="text-sm font-extrabold">Toți au încredere de nivel 3+</span>
        </div>
        <p className="max-w-xl">
          <b>De ce tu:</b> joia, între 17 și 19, stai cel mai mult pe jocuri, iar strategia e hobby-ul tău.
        </p>
        <div className="flex gap-2.5 pt-2">
          <button
            type="button"
            aria-label="Sari peste"
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-white text-xl font-bold"
          >
            <CloseIcon />
          </button>
          <button type="button" className={`${primaryButton} sm:w-auto sm:px-10`}>Mă înscriu</button>
        </div>
      </article>
    </div>
  );
}

export default function ThemePage() {
  return (
    <div className="relative min-h-screen bg-stone-50 text-stone-900">
      <SiteHeader active="/feed" />
      <main className="oc-fade-up mx-auto flex max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <PageTitle eyebrow="Joi, 10 decembrie" title="Salut, Ana. Azi ai 5 ieșiri.">
            Fiecare e la ora la care stai de obicei pe telefon.
          </PageTitle>
          <div className="lg:w-[26rem]">
            <HamsterNote title="Ai deblocat fularul în dungi!">Ai ajuns la 10 ieșiri. Îl găsești în garderoba hamsterului.</HamsterNote>
          </div>
        </div>
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <FeedCard />
          <aside className="flex flex-col gap-4">
            <Card>
              <CardTitle>Timp câștigat</CardTitle>
              <p className="font-[family-name:var(--font-display)] text-5xl font-bold">6 h 40 min</p>
              <p className="mt-1 text-sm text-stone-600">în activități cu oameni, în loc de telefon</p>
            </Card>
            <Card>
              <CardTitle aside={<span className="rounded-full bg-fur px-3 py-1 text-sm font-extrabold">340 semințe</span>}>Hamsterul tău</CardTitle>
              <p className="text-sm"><b>Următoarea:</b> casca de bicicletă, la 3 activități de sport</p>
              <div className="mt-2 h-2.5 rounded-full bg-stone-200"><div className="h-2.5 w-2/3 rounded-full bg-fur" /></div>
              <p className="mt-1 text-xs text-stone-500">2 din 3</p>
            </Card>
            <Card>
              <CardTitle>Pictograma aplicației</CardTitle>
              <div className="flex items-center gap-4">
                <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-cream ring-1 ring-stone-200">
                  <Image src="/brand/icon.png" alt="Pictograma OutThere pe fundal crem" width={56} height={56} />
                </span>
                <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-ink">
                  <Image src="/brand/icon.png" alt="Pictograma OutThere pe fundal verde" width={56} height={56} />
                </span>
                <p className="text-sm text-stone-600">Apare și în tab-ul browserului.</p>
              </div>
            </Card>
          </aside>
        </div>
      </main>
      <HamsterNote toast title="Catanul de la 18:00 e confirmat!">S-a deschis chatul de grup. Ne vedem acolo.</HamsterNote>
    </div>
  );
}
