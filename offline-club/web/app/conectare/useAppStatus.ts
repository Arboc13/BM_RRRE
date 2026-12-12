"use client";

import { useSyncExternalStore } from "react";
import { getAppBridge, onAppEvent } from "@/lib/app/bridge";

/** "unknown" during the server render and hydration, so the first client render matches the HTML. */
export type AppStatus =
  | { kind: "unknown" }
  | { kind: "web" }
  | { kind: "app"; paired: boolean; usageAccess: boolean };

function subscribe(onChange: () => void): () => void {
  const off = onAppEvent(onChange);
  // Coming back from Android Settings (usage access) makes the page visible again.
  document.addEventListener("visibilitychange", onChange);
  return () => {
    off();
    document.removeEventListener("visibilitychange", onChange);
  };
}

// Snapshots are strings so React can compare them by value.
function snapshot(): string {
  const bridge = getAppBridge();
  if (!bridge) return "web";
  return `app:${bridge.isPaired() ? 1 : 0}:${bridge.hasUsageAccess() ? 1 : 0}`;
}

function parse(s: string): AppStatus {
  if (s === "unknown") return { kind: "unknown" };
  if (s === "web") return { kind: "web" };
  const [, paired, access] = s.split(":");
  return { kind: "app", paired: paired === "1", usageAccess: access === "1" };
}

/** Whether the page runs inside the OutThere app and what the app still needs. Updates on app events. */
export function useAppStatus(): AppStatus {
  return parse(useSyncExternalStore(subscribe, snapshot, () => "unknown"));
}
