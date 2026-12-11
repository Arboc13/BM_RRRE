/** Response shapes of /api/impressions*, safe to import from client components. */
import type { ImpressionTagKey } from "@/lib/trust";

export interface ImpressionSummary {
  userId: string;
  verifiedActivitiesCount: number;
  impressionsCount: number;
  tagCounts: Partial<Record<ImpressionTagKey, number>>;
}

export interface ImpressionCreated {
  id: string;
  tags: ImpressionTagKey[];
  trustUpdated: boolean;
}
