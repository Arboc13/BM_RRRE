"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSession } from "@/lib/auth/useSession";
import { useInApp } from "@/lib/app/useInApp";
import { AppAutoPair } from "./AppAutoPair";
import { CloseIcon } from "./icons";
import { Logo } from "./ui";
import { useDialogFocus } from "./useDialogFocus";

const LINKS = [
  { href: "/feed", label: "Today" },
  { href: "/activity", label: "My plans" },
  { href: "/panou", label: "Dashboard" },
  { href: "/provocare", label: "Challenge" },
  { href: "/magazin", label: "Shop" },
  { href: "/profile", label: "Profile" },
];
const GET_APP = { href: "/conectare", label: "Get the app" };

const MENU_ID = "site-menu";

/** Top bar: logo and a burger menu with every page (OC69). */
export function SiteHeader({ active }: { active: string }) {
  const { user } = useSession();
  const inApp = useInApp();
  const [open, setOpen] = useState(false);
  const burger = useRef<HTMLButtonElement | null>(null);
  const panel = useDialogFocus(open, () => setOpen(false), burger);
  const email = user?.email ?? "";
  const links = inApp ? LINKS : [...LINKS, GET_APP];

  useEffect(() => {
    if (!open) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
    };
  }, [open]);

  return (
    // While open, above the pages' toasts (z-30); the drawer lives in this stacking context.
    <header className={`sticky top-0 ${open ? "z-40" : "z-20"} border-b border-stone-200 bg-stone-50`}>
      <AppAutoPair />
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2 sm:px-6">
        <Logo href="/panou" />
        <button
          ref={burger}
          type="button"
          aria-label="Meniu"
          aria-expanded={open}
          aria-controls={MENU_ID}
          onClick={() => setOpen(true)}
          className="inline-flex h-11 w-11 shrink-0 flex-col items-center justify-center gap-1.5 rounded-full text-ink transition hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600"
        >
          <span aria-hidden className="block h-0.5 w-5 rounded-full bg-current" />
          <span aria-hidden className="block h-0.5 w-5 rounded-full bg-current" />
          <span aria-hidden className="block h-0.5 w-5 rounded-full bg-current" />
        </button>
      </div>

      <div id={MENU_ID} hidden={!open} className="fixed inset-0 z-40">
        <div aria-hidden className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} />
        <div
          ref={panel}
          role="dialog"
          aria-modal="true"
          aria-label="Meniu"
          tabIndex={-1}
          className="absolute inset-y-0 right-0 flex w-80 max-w-[85vw] flex-col overflow-y-auto bg-white p-4 shadow-xl outline-none"
        >
          <div className="flex items-center justify-between gap-3">
            <span className="min-w-0 truncate text-xs text-stone-500">{email}</span>
            <button
              type="button"
              aria-label="Închide meniul"
              onClick={() => setOpen(false)}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl text-ink transition hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600"
            >
              <CloseIcon />
            </button>
          </div>
          <nav aria-label="Pagini" className="mt-2">
            <ul className="flex flex-col gap-1">
              {links.map((l) => {
                const current = active === l.href;
                return (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      onClick={() => setOpen(false)}
                      aria-current={current ? "page" : undefined}
                      className={`flex min-h-11 items-center rounded-2xl px-4 py-2.5 text-base font-semibold transition ${
                        current ? "bg-ink text-white" : "text-stone-700 hover:bg-stone-100"
                      }`}
                    >
                      {l.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      </div>
    </header>
  );
}
