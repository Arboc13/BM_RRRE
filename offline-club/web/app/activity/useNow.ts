"use client";

import { useEffect, useState } from "react";

/** Current time, refreshed every `everyMs` (default 30 s) while `active`, for live countdowns. */
export function useNow(everyMs = 30_000, active = true): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!active) return;
    const immediate = window.setTimeout(() => setNow(new Date()), 0);
    const id = window.setInterval(() => setNow(new Date()), everyMs);
    return () => {
      window.clearTimeout(immediate);
      window.clearInterval(id);
    };
  }, [everyMs, active]);
  return now;
}
