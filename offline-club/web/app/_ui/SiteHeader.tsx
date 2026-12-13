"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/auth/useSession";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Logo } from "./ui";

const LINKS = [
  { href: "/feed", label: "Azi" },
  { href: "/activity", label: "Activitățile mele" },
  { href: "/panou", label: "Panou" },
  { href: "/profile", label: "Profil" },
  { href: "/conectare", label: "Telefon" },
];

/** Top bar: logo, pill navigation, signed-in user. */
export function SiteHeader({ active }: { active: string }) {
  const { user } = useSession();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const email = user?.email ?? "";

  async function signOut() {
    setBusy(true);
    try {
      const { error } = await getSupabaseBrowserClient().auth.signOut();
      if (error) {
        setBusy(false);
        return;
      }
      router.replace("/login");
    } catch {
      setBusy(false);
    }
  }

  return (
    <header className="sticky top-0 z-20 border-b border-stone-200 bg-stone-50">
      <div className="mx-auto flex max-w-7xl items-center gap-6 px-4 py-3 sm:px-6">
        <Logo href="/panou" />
        <nav className="flex flex-1 gap-1 overflow-x-auto">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={active === l.href ? "page" : undefined}
              className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium transition-all duration-300 ${
                active === l.href ? "bg-stone-900 text-white" : "text-stone-600 hover:bg-stone-100"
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
          className="rounded-full border-2 border-stone-900 bg-transparent px-3.5 py-1.5 text-sm font-semibold transition hover:bg-stone-900 hover:text-white disabled:opacity-60"
        >
          {busy ? "Se iese…" : "Ieși"}
        </button>
      </div>
    </header>
  );
}
