"use client";

import Link from "next/link";
import { useSession } from "@/lib/auth/useSession";

/* Light on dark: these sit on the landing page's photo hero (OC47). */
const primary =
  "inline-flex items-center justify-center rounded-full bg-fur px-7 py-3.5 text-base font-bold text-ink transition hover:-translate-y-0.5 hover:brightness-105 active:scale-[0.98]";
const secondary =
  "inline-flex items-center justify-center rounded-full border-2 border-white/70 px-7 py-3.5 text-base font-bold text-white transition hover:-translate-y-0.5 hover:bg-white/10 active:scale-[0.98]";

/** Call to action that knows whether you are signed in. */
export function HomeActions() {
  const { user, loading } = useSession();
  if (loading) return <div className="h-[52px]" aria-hidden />;
  if (user) {
    return (
      <div className="flex flex-wrap gap-3">
        <Link href="/panou" className={primary}>
          Mergi la panou
        </Link>
        <Link href="/conectare" className={secondary}>
          Conectează telefonul
        </Link>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap gap-3">
      <Link href="/signup" className={primary}>
        Creează cont
      </Link>
      <Link href="/login" className={secondary}>
        Intră în cont
      </Link>
    </div>
  );
}

/** Small "sign in" link in the top bar, hidden once signed in. */
export function HomeTopLink() {
  const { user, loading } = useSession();
  if (loading || user) return null;
  return (
    <Link href="/login" className="rounded-full px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/10">
      Intră în cont
    </Link>
  );
}
