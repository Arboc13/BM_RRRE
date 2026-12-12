"use client";

import { useEffect, useRef } from "react";
import { useSession } from "@/lib/auth/useSession";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { getAppBridge, onAppEvent } from "@/lib/app/bridge";
import { AUTO_PAIR_STORAGE_KEY, parseLastAttempt, shouldAutoPair } from "@/lib/app/autoPair";

function readLastAttempt(): number | null {
  try {
    return parseLastAttempt(sessionStorage.getItem(AUTO_PAIR_STORAGE_KEY));
  } catch {
    return null;
  }
}

function writeLastAttempt(now: number) {
  try {
    sessionStorage.setItem(AUTO_PAIR_STORAGE_KEY, String(now));
  } catch {
    // Storage blocked: the in-flight flag still prevents a tight loop on this page.
  }
}

/** Inside the Android app: pairs the phone with the signed-in account on its own (OC69). Renders nothing. */
export function AppAutoPair() {
  const { user } = useSession();
  const inFlight = useRef(false);
  const userId = user?.id;

  useEffect(() => onAppEvent((e) => {
    if (e.type === "pair-failed") console.warn("app: automatic pairing failed", e.message);
  }), []);

  useEffect(() => {
    const bridge = getAppBridge();
    const now = Date.now();
    const go = shouldAutoPair({
      inApp: bridge !== null,
      signedIn: Boolean(userId),
      paired: bridge?.isPaired() ?? false,
      inFlight: inFlight.current,
      lastAttemptAt: readLastAttempt(),
      now,
    });
    if (!bridge || !go) return;
    inFlight.current = true;
    writeLastAttempt(now);
    (async () => {
      try {
        const { data, error } = await getSupabaseBrowserClient().rpc("create_pairing_code");
        // P0002: no profile yet; onboarding creates it and the next page load pairs.
        if (error) {
          if (error.code !== "P0002") console.warn("app: create_pairing_code failed", error);
          return;
        }
        if (typeof data === "string" && data) bridge.pair(data);
      } catch (err) {
        console.warn("app: automatic pairing failed", err);
      } finally {
        inFlight.current = false;
      }
    })();
  }, [userId]);

  return null;
}
