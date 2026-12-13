/**
 * When the site, running inside the Android app, should create a pairing code and hand it to the
 * phone on its own (OC69). Pure, so it can be tested without a browser.
 */

/** At most one automatic attempt per this many milliseconds (per browser tab session). */
export const AUTO_PAIR_INTERVAL_MS = 60_000;

/** sessionStorage key holding the time (ms since epoch) of the last automatic attempt. */
export const AUTO_PAIR_STORAGE_KEY = "outthere.autoPair.lastAttempt";

export type AutoPairInput = {
  inApp: boolean;
  signedIn: boolean;
  paired: boolean;
  /** An attempt started and has not finished yet. */
  inFlight: boolean;
  /** Time of the last attempt, or null if there was none (or the stored value is unreadable). */
  lastAttemptAt: number | null;
  now: number;
};

export function shouldAutoPair(i: AutoPairInput): boolean {
  if (!i.inApp || !i.signedIn || i.paired || i.inFlight) return false;
  if (i.lastAttemptAt === null) return true;
  // A time in the future (clock changed) does not block forever.
  if (i.lastAttemptAt > i.now) return true;
  return i.now - i.lastAttemptAt >= AUTO_PAIR_INTERVAL_MS;
}

/** Reads the stored timestamp; anything that is not a positive finite number counts as "never". */
export function parseLastAttempt(raw: string | null): number | null {
  if (raw === null || raw.trim() === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}
