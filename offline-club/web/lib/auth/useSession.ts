"use client";

import { useEffect, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export interface SessionState {
  session: Session | null;
  user: User | null;
  /** True until the first session check finishes. */
  loading: boolean;
}

/** Current Supabase session in the browser, kept in sync with sign-in/sign-out. */
export function useSession(): SessionState {
  const [state, setState] = useState<SessionState>({ session: null, user: null, loading: true });

  useEffect(() => {
    let active = true;
    // A failed check (network, missing env vars) counts as signed out, so protected pages don't hang on "loading".
    const signedOut = (err: unknown) => {
      console.error("useSession: session check failed", err);
      if (active) setState({ session: null, user: null, loading: false });
    };
    let supabase: ReturnType<typeof getSupabaseBrowserClient>;
    try {
      supabase = getSupabaseBrowserClient();
    } catch (err) {
      queueMicrotask(() => signedOut(err));
      return () => {
        active = false;
      };
    }
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (active) setState({ session: data.session, user: data.session?.user ?? null, loading: false });
      })
      .catch(signedOut);
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setState({ session, user: session?.user ?? null, loading: false });
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return state;
}
