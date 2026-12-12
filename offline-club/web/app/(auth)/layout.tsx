import { ClockIcon, DiceIcon, PhoneIcon } from "@/app/_ui/icons";
import type { ReactNode } from "react";
import "../_ui/motion.css";
import { Backdrop, Logo } from "../_ui/ui";

const PROMISES = [
  { icon: <PhoneIcon />, text: "Telefonul îți spune când stai degeaba pe el." },
  { icon: <DiceIcon />, text: "Primești 5 activități pe zi, exact la orele acelea." },
  { icon: <ClockIcon />, text: "Vezi cât timp ai câștigat cu oameni reali." },
];

/** Login and sign-up: green story panel on the left (desktop), the form on a card on the right. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative grid min-h-screen bg-stone-50 text-stone-900 lg:grid-cols-[1fr_1.1fr]">
      <aside className="oc-gradient relative hidden overflow-hidden bg-gradient-to-br from-green-700 via-emerald-600 to-teal-700 p-10 text-white lg:flex lg:flex-col">
        <span aria-hidden className="oc-bob absolute -bottom-6 -right-6 text-[12rem] leading-none opacity-15">
          <DiceIcon />
        </span>
        <div className="[&_span]:text-white">
          <Logo size="lg" />
        </div>
        <div className="my-auto max-w-md">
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
        <p className="text-sm text-white/60">Nu-ți luăm ce-ți place, îl mutăm în lumea reală.</p>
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
