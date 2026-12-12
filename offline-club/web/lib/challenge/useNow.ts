"use client";

import { useEffect, useState } from "react";

/** Current time, refreshed every `everyMs` while `active`. */
export function useNow(active: boolean, everyMs = 1000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(new Date()), everyMs);
    return () => window.clearInterval(id);
  }, [active, everyMs]);
  return now;
}
