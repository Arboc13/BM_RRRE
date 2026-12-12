/**
 * The link between the site and the OutThere Android app (OC68).
 *
 * Inside the app, WebActivity adds `window.OutThereApp` (a JavascriptInterface) and only answers
 * pages on the site's own host. In a normal browser it is missing, so every helper here is a no-op.
 * The bridge never sees the Supabase session: the site creates a pairing code with the user's own
 * session, and the app trades it for a device token (`pair_device`) that never leaves the phone.
 *
 * Results of async calls come back as an `outthere-app` CustomEvent on window.
 */

export type AppBridge = {
  /** The phone has a device token (it uploads screen time for the signed-in account). */
  isPaired(): boolean;
  /** Android usage access is granted (Settings > Usage access). */
  hasUsageAccess(): boolean;
  /** Trade a fresh 6-character code for a device token, send the first upload, start the hourly job. */
  pair(code: string): void;
  /** Forget the device token on the phone and on the server; the uploaded data stays. */
  unpair(): void;
  /** Open Settings > Usage access for OutThere. */
  openUsageAccess(): void;
  /** App versionName, e.g. "0.3.0". */
  version(): string;
};

export type AppEvent =
  | { type: "paired" }
  | { type: "pair-failed"; message: string }
  | { type: "unpaired" }
  | { type: "usage-access"; granted: boolean };

export const APP_EVENT = "outthere-app";

/** Where the site offers the APK for download (file in web/public). */
export const APK_URL = "/OutThere.apk";

declare global {
  interface Window {
    OutThereApp?: AppBridge;
  }
}

/** The bridge when the page runs inside the Android app, otherwise null (browser, server render). */
export function getAppBridge(): AppBridge | null {
  if (typeof window === "undefined") return null;
  return window.OutThereApp ?? null;
}

export function isInApp(): boolean {
  return getAppBridge() !== null;
}

/** Listen for results from the app. Returns the unsubscribe function. */
export function onAppEvent(handler: (event: AppEvent) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const listener = (e: Event) => handler((e as CustomEvent<AppEvent>).detail);
  window.addEventListener(APP_EVENT, listener);
  return () => window.removeEventListener(APP_EVENT, listener);
}
