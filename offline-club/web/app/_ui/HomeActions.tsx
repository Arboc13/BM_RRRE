"use client";

import Link from "next/link";
import { useSession } from "@/lib/auth/useSession";

const primary =
  "inline-flex items-center justify-center rounded-full bg-ink px-7 py-3.5 text-base font-bold text-white transition hover:bg-stone-800 active:scale-[0.98]";
const secondary =
  "inline-flex items-center justify-center rounded-full border-2 border-ink bg-white px-7 py-3.5 text-base font-bold text-ink transition hover:bg-stone-100 active:scale-[0.98]";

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
    <Link href="/login" className="rounded-full px-4 py-3 text-sm font-semibold text-stone-700 transition hover:bg-stone-100">
      Intră în cont
    </Link>
  );
}
