"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "./useSession";

/** Renders children only for a logged-in user; otherwise redirects to /login?next=<current path>. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      const next = encodeURIComponent(window.location.pathname + window.location.search);
      router.replace(`/login?next=${next}`);
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return <p className="p-6 text-center text-sm text-foreground/60">Se încarcă…</p>;
  }
  return <>{children}</>;
}
