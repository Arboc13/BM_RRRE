"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/auth/useSession";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

const LINKS = [
  { href: "/onboarding", label: "Profil" },
  { href: "/conectare", label: "Telefon" },
];

/** Top bar in the /demo3 style: logo, pill navigation, signed-in user. */
export function SiteHeader({ active }: { active: string }) {
  const { user } = useSession();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const email = user?.email ?? "";

  async function signOut() {
    setBusy(true);
    await getSupabaseBrowserClient().auth.signOut();
    router.replace("/login");
  }

  return (
    <header className="sticky top-0 z-20 border-b border-white/60 bg-white/70 shadow-sm shadow-stone-900/5 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center gap-6 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2">
          <span className="oc-pulse flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-green-600 to-emerald-700 text-sm font-bold text-white">
            O
          </span>
          <span className="text-lg font-bold tracking-tight">Offline Club</span>
        </Link>
        <nav className="flex flex-1 gap-1 overflow-x-auto">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={active === l.href ? "page" : undefined}
              className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium transition-all duration-300 ${
                active === l.href ? "bg-stone-900 text-white shadow-md" : "text-stone-600 hover:bg-white/80"
              }`}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        {email && (
          <span className="hidden items-center gap-2 md:flex">
            <span
              aria-hidden
              className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-emerald-200 text-xs font-semibold text-emerald-900 ring-2 ring-white"
            >
              {email.charAt(0).toUpperCase()}
            </span>
            <span className="max-w-48 truncate text-sm text-stone-600">{email}</span>
          </span>
        )}
        <button
          type="button"
          onClick={signOut}
          disabled={busy}
          className="rounded-full border border-stone-200 bg-white/70 px-3 py-1.5 text-sm transition hover:-translate-y-0.5 hover:bg-white hover:shadow-md disabled:opacity-60"
        >
          {busy ? "Se iese…" : "Ieși"}
        </button>
      </div>
    </header>
  );
}
