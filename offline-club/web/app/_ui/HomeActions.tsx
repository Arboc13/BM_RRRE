"use client";

import Link from "next/link";
import { useSession } from "@/lib/auth/useSession";

const primary =
  "oc-shine inline-flex items-center justify-center rounded-full bg-gradient-to-r from-green-600 to-emerald-700 px-7 py-3.5 text-base font-semibold text-white shadow-lg shadow-emerald-900/20 transition hover:-translate-y-0.5 hover:shadow-xl";
const secondary =
  "inline-flex items-center justify-center rounded-full border border-stone-200 bg-white/80 px-7 py-3.5 text-base font-semibold text-stone-800 backdrop-blur transition hover:-translate-y-0.5 hover:bg-white hover:shadow-md";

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
    <Link href="/login" className="rounded-full px-4 py-2 text-sm font-semibold text-stone-700 transition hover:bg-white/80">
      Intră în cont
    </Link>
  );
}
