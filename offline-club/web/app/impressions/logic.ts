/**
 * Pure helpers for the impressions page: tag labels and selection, error messages for direct
 * writes with the user's session (RLS), and the private report text. No React, no Supabase.
 */
import { MAX_TAGS_PER_IMPRESSION, impressionTagLabel, isImpressionTagKey, type ImpressionTagKey } from "@/lib/trust";

/** Romanian labels for stored tag slugs, in order; unknown slugs are dropped. */
export function tagLabels(tags: readonly string[]): string[] {
  return tags.filter(isImpressionTagKey).map(impressionTagLabel);
}

/** Selects or unselects a tag; never more than MAX_TAGS_PER_IMPRESSION. */
export function toggleTag(selected: ImpressionTagKey[], key: ImpressionTagKey): ImpressionTagKey[] {
  if (selected.includes(key)) return selected.filter((k) => k !== key);
  return selected.length < MAX_TAGS_PER_IMPRESSION ? [...selected, key] : selected;
}

/** Message for a failed impressions insert, by Postgres error code. */
export function impressionError(code: string | undefined): string {
  switch (code) {
    case "23505":
      return "Ai lăsat deja o impresie acestei persoane pentru activitatea asta.";
    case "42501":
      return "Poți lăsa impresii doar celor care au fost acolo, după ce activitatea a fost verificată și ați confirmat amândoi cu cod.";
    case "23514":
      return `Alege 1–${MAX_TAGS_PER_IMPRESSION} etichete din listă.`;
    default:
      return "Nu am putut trimite impresia. Încearcă din nou.";
  }
}

/** Message for a failed friend request insert; null when a request is already open (fine). */
export function friendRequestError(code: string | undefined): string | null {
  if (code === "23505") return null;
  if (code === "42501") return "Poți adăuga ca prieten doar pe cineva cu care ai fost la o activitate verificată, după ce ați confirmat amândoi cu cod.";
  return "Nu am putut trimite cererea. Încearcă din nou.";
}

/** Longest free-text detail accepted in a report (reports.reason allows 2000 characters). */
export const REPORT_DETAILS_MAX = 1500;

/** "Motiv: detalii", trimmed and capped to fit reports.reason. */
export function reportReason(reason: string, details: string): string {
  const extra = details.trim().slice(0, REPORT_DETAILS_MAX);
  return (extra ? `${reason}: ${extra}` : reason).slice(0, 2000);
}
