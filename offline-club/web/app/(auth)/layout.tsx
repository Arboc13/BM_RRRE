import { ClockIcon, DiceIcon, PhoneIcon } from "@/app/_ui/icons";
import type { ReactNode } from "react";
import "../_ui/motion.css";
import { PHOTOS, PhotoBackdrop } from "../_ui/Photo";
import { Backdrop, Logo } from "../_ui/ui";

const PROMISES = [
  { icon: <PhoneIcon />, text: "Telefonul îți spune când stai degeaba pe el." },
  { icon: <DiceIcon />, text: "Primești 5 activități pe zi, exact la orele acelea." },
  { icon: <ClockIcon />, text: "Vezi cât timp ai câștigat cu oameni reali." },
];

/** Login and sign-up: photo story panel on the left (desktop), the form on a card on the right. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative grid min-h-screen bg-stone-50 text-stone-900 lg:grid-cols-[1fr_1.1fr]">
      <aside className="sticky top-0 hidden h-screen overflow-hidden bg-ink p-10 text-white lg:flex lg:flex-col">
        <PhotoBackdrop photo={PHOTOS.auth} priority />
        <div className="relative">
          <Logo size="lg" />
        </div>
        <div className="relative my-auto max-w-md">
          <h2 className="text-4xl font-bold leading-tight tracking-tight">
            Rețeaua socială care vrea s-o închizi.
          </h2>
          <ul className="mt-8 space-y-4">
            {PROMISES.map((p, i) => (
              <li
                key={p.text}
                className="oc-fade-up flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-3 backdrop-blur"
                style={{ animationDelay: `${200 + i * 120}ms` }}
              >
                <span className="text-2xl" aria-hidden>
                  {p.icon}
                </span>
                <span className="text-white/90">{p.text}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-white/70">Nu-ți luăm ce-ți place, îl mutăm în lumea reală.</p>
      </aside>

      <main className="relative flex flex-col items-center justify-center px-6 py-10">
        <Backdrop />
        <div className="relative mb-8 lg:hidden">
          <Logo size="lg" />
        </div>
        <div className="oc-fade-up relative w-full max-w-md rounded-3xl border border-white/70 bg-white/85 p-8 shadow-xl shadow-stone-900/5 backdrop-blur">
          {children}
        </div>
      </main>
    </div>
  );
}
