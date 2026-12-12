"use client";

import { useSyncExternalStore } from "react";
import { isInApp } from "./bridge";

const noSubscribe = () => () => {};

/**
 * True when the page runs inside the Android app. Always false on the server and during hydration,
 * then the real value, so server and client HTML match.
 */
export function useInApp(): boolean {
  return useSyncExternalStore(noSubscribe, isInApp, () => false);
}
