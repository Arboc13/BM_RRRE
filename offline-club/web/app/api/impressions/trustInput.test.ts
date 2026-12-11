import { describe, expect, it } from "vitest";
import { computeTrustScore } from "@/lib/trust";
import { accountAgeDays, toTrustInput, type TrustCounts } from "./trustInput";

const NOW = new Date("2026-12-12T12:00:00Z");

const base: TrustCounts = {
  faceVerifiedAt: null,
  createdAt: "2026-12-10T12:00:00Z",
  verifiedActivities: 0,
  positiveImpressions: 0,
  noShows: 0,
  confirmedReports: 0,
};

describe("accountAgeDays", () => {
  it("counts whole days", () => {
    expect(accountAgeDays("2026-12-10T12:00:00Z", NOW)).toBe(2);
    expect(accountAgeDays("2026-11-01T00:00:00Z", NOW)).toBe(41);
  });

  it("is 0 for missing, invalid or future dates", () => {
    expect(accountAgeDays(null, NOW)).toBe(0);
    expect(accountAgeDays("not a date", NOW)).toBe(0);
    expect(accountAgeDays("2027-01-01T00:00:00Z", NOW)).toBe(0);
  });
});

describe("toTrustInput", () => {
  it("maps a brand-new account to zeros", () => {
    expect(toTrustInput(base, NOW)).toEqual({
      faceVerified: false,
      verifiedActivitiesCount: 0,
      positiveImpressionsCount: 0,
      accountAgeDays: 2,
      noShowCount: 0,
      confirmedReportsCount: 0,
    });
  });

  it("maps every count", () => {
    const input = toTrustInput(
      {
        faceVerifiedAt: "2026-12-11T10:00:00Z",
        createdAt: "2026-10-01T00:00:00Z",
        verifiedActivities: 3,
        positiveImpressions: 4,
        noShows: 1,
        confirmedReports: 1,
      },
      NOW,
    );
    expect(input).toEqual({
      faceVerified: true,
      verifiedActivitiesCount: 3,
      positiveImpressionsCount: 4,
      accountAgeDays: 72,
      noShowCount: 1,
      confirmedReportsCount: 1,
    });
    // 30 face + 15 activities + 12 impressions + 10 age - 15 no-show - 25 report = 27
    expect(computeTrustScore(input).score).toBe(27);
  });

  it("treats null, negative and fractional counts safely", () => {
    const input = toTrustInput(
      { ...base, verifiedActivities: null, positiveImpressions: -2, noShows: 1.7, confirmedReports: Number.NaN },
      NOW,
    );
    expect(input.verifiedActivitiesCount).toBe(0);
    expect(input.positiveImpressionsCount).toBe(0);
    expect(input.noShowCount).toBe(1);
    expect(input.confirmedReportsCount).toBe(0);
  });

  it("leads to suspension after 2 confirmed reports", () => {
    const result = computeTrustScore(toTrustInput({ ...base, confirmedReports: 2 }, NOW));
    expect(result.suspended).toBe(true);
    expect(result.score).toBe(0);
  });

  it("reaches 'Verificat' with face check and a few impressions", () => {
    const result = computeTrustScore(
      toTrustInput({ ...base, faceVerifiedAt: "2026-12-11T10:00:00Z", positiveImpressions: 1 }, NOW),
    );
    expect(result.level).toBe("verified");
  });
});
