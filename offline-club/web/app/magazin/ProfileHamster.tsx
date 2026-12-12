"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { DEFAULT_FUR, loadLook, type Look } from "@/lib/shop";
import { HamsterAvatar } from "./HamsterAvatar";

/**
 * The hamster at the top of a profile, dressed in what its owner bought (OC50). Everyone signed in
 * sees it. On your own profile it links to the shop.
 */
export function ProfileHamster({ userId, name, own = false }: { userId: string; name: string; own?: boolean }) {
  const [look, setLook] = useState<Look | null>(null);

  useEffect(() => {
    let active = true;
    loadLook(getSupabaseBrowserClient(), userId).then(
      (l) => active && setLook(l),
      () => active && setLook({ fur: DEFAULT_FUR }),
    );
    return () => {
      active = false;
    };
  }, [userId]);

  const art = look ? (
    <HamsterAvatar look={look} size={88} title={own ? "Hamsterul tău" : `Hamsterul ales de ${name}`} className="oc-pop" />
  ) : (
    <span aria-hidden className="block h-[88px] w-[88px]" />
  );

  if (!own) return <span className="shrink-0">{art}</span>;
  return (
    <Link
      href="/magazin"
      aria-label="Hamsterul tău. Schimbă-i ținuta în magazin"
      className="group flex shrink-0 flex-col items-center rounded-3xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700"
    >
      {art}
      <span className="-mt-1.5 rounded-full bg-ink px-2.5 py-0.5 text-xs font-bold text-white transition group-hover:bg-stone-800">
        Magazin
      </span>
    </Link>
  );
}
