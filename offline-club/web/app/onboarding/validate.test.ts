import { describe, expect, it } from "vitest";
import {
  ageOn,
  approximate,
  hasErrors,
  isProfileComplete,
  maxBirthDate,
  toAnswersRow,
  toProfileRow,
  validateOnboarding,
  type OnboardingInput,
} from "./validate";

const TODAY = "2026-12-12";

const valid: OnboardingInput = {
  displayName: "Ana",
  birthDate: "2000-05-01",
  gender: "F",
  city: "Cluj-Napoca",
  lat: null,
  lng: null,
  socialStyle: "introvert",
  hobbyIds: ["h1"],
  sameGenderOnly: false,
  shareHabits: false,
  gdprConsent: true,
  maxActivityHour: 22,
  categories: ["games"],
  timeWindows: [{ category: "games", fromHour: 18, toHour: 20, days: [1, 2, 3, 4] }],
  wantLess: [],
};

describe("ageOn", () => {
  it("counts full years", () => {
    expect(ageOn("2000-05-01", TODAY)).toBe(26);
  });
  it("is 18 exactly on the 18th birthday and 17 the day before", () => {
    expect(ageOn("2008-12-12", TODAY)).toBe(18);
    expect(ageOn("2008-12-13", TODAY)).toBe(17);
  });
  it("rejects malformed and impossible dates", () => {
    expect(ageOn("2001-02-30", TODAY)).toBeNull();
    expect(ageOn("12/05/2000", TODAY)).toBeNull();
  });
});

describe("maxBirthDate", () => {
  it("is today minus 18 years", () => {
    expect(maxBirthDate(TODAY)).toBe("2008-12-12");
  });
});

describe("validateOnboarding", () => {
  it("accepts a valid form", () => {
    expect(hasErrors(validateOnboarding(valid, TODAY))).toBe(false);
  });

  it("requires 18+", () => {
    const errors = validateOnboarding({ ...valid, birthDate: "2008-12-13" }, TODAY);
    expect(errors.birthDate).toMatch(/18 ani/);
    expect(validateOnboarding({ ...valid, birthDate: "2008-12-12" }, TODAY).birthDate).toBeUndefined();
  });

  it("requires name, birth date, gender and city", () => {
    const errors = validateOnboarding(
      { ...valid, displayName: "  ", birthDate: "", gender: "", city: " " },
      TODAY,
    );
    expect(Object.keys(errors).sort()).toEqual(["birthDate", "city", "displayName", "gender"]);
  });

  it("rejects too long names", () => {
    expect(validateOnboarding({ ...valid, displayName: "a".repeat(61) }, TODAY).displayName).toBeDefined();
  });

  it("requires at least one hobby", () => {
    expect(validateOnboarding({ ...valid, hobbyIds: [] }, TODAY).hobbyIds).toBe("Alege cel puțin un hobby.");
  });

  it("requires GDPR consent but not share_habits", () => {
    expect(validateOnboarding({ ...valid, gdprConsent: false }, TODAY).gdprConsent).toBeDefined();
    expect(hasErrors(validateOnboarding({ ...valid, shareHabits: false }, TODAY))).toBe(false);
  });

  it("checks location only when given, and needs both coordinates", () => {
    expect(validateOnboarding({ ...valid, lat: 46.77, lng: 23.6 }, TODAY).location).toBeUndefined();
    expect(validateOnboarding({ ...valid, lat: 46.77, lng: null }, TODAY).location).toBeDefined();
    expect(validateOnboarding({ ...valid, lat: 95, lng: 23 }, TODAY).location).toBeDefined();
  });
});

describe("validateOnboarding: v2 fields", () => {
  it("accepts 'X' (prefer not to say) as gender", () => {
    expect(validateOnboarding({ ...valid, gender: "X" }, TODAY).gender).toBeUndefined();
  });

  it("allows only 20, 22 or 24 as the latest hour", () => {
    expect(validateOnboarding({ ...valid, maxActivityHour: 24 }, TODAY).maxActivityHour).toBeUndefined();
    const bad = { ...valid, maxActivityHour: 23 } as unknown as OnboardingInput;
    expect(validateOnboarding(bad, TODAY).maxActivityHour).toBeDefined();
  });

  it("needs at least one phone category", () => {
    const errors = validateOnboarding({ ...valid, categories: [], timeWindows: [] }, TODAY);
    expect(errors.categories).toBe("Alege cel puțin o categorie.");
  });

  it("needs a window with at least one day for every chosen category", () => {
    const noWindow = { ...valid, categories: ["games", "music"] as OnboardingInput["categories"] };
    expect(validateOnboarding(noWindow, TODAY).timeWindows).toMatch(/Muzică și podcasturi/);
    const noDays = { ...valid, timeWindows: [{ category: "games" as const, fromHour: 18, toHour: 20, days: [] }] };
    expect(validateOnboarding(noDays, TODAY).timeWindows).toMatch(/cel puțin o zi/);
  });

  it("rejects windows that end before they start or run past midnight", () => {
    const backwards = { ...valid, timeWindows: [{ category: "games" as const, fromHour: 20, toHour: 18, days: [1] }] };
    expect(validateOnboarding(backwards, TODAY).timeWindows).toBeDefined();
    const late = { ...valid, timeWindows: [{ category: "games" as const, fromHour: 22, toHour: 25, days: [1] }] };
    expect(validateOnboarding(late, TODAY).timeWindows).toBeDefined();
    const night = { ...valid, timeWindows: [{ category: "games" as const, fromHour: 22, toHour: 24, days: [7] }] };
    expect(validateOnboarding(night, TODAY).timeWindows).toBeUndefined();
  });

  it("accepts want-less only among the chosen categories", () => {
    expect(validateOnboarding({ ...valid, wantLess: ["games"] }, TODAY).wantLess).toBeUndefined();
    expect(validateOnboarding({ ...valid, wantLess: ["music"] }, TODAY).wantLess).toBeDefined();
  });
});

describe("toProfileRow", () => {
  it("writes the latest hour and never same-gender-only for 'X'", () => {
    const row = toProfileRow("u1", { ...valid, gender: "X", sameGenderOnly: true, maxActivityHour: 20 });
    expect(row).toMatchObject({ gender: "X", same_gender_only: false, max_activity_hour: 20 });
    expect(toProfileRow("u1", { ...valid, sameGenderOnly: true }).same_gender_only).toBe(true);
  });

  it("trims text and rounds location to ~1 km", () => {
    const row = toProfileRow("u1", { ...valid, displayName: " Ana ", lat: 46.771234, lng: 23.623456 });
    expect(row).toMatchObject({ id: "u1", display_name: "Ana", lat: 46.77, lng: 23.62, gender: "F" });
    expect(row).not.toHaveProperty("trust_score");
  });
  it("approximate rounds to 2 decimals", () => {
    expect(approximate(44.42679)).toBe(44.43);
  });
});

describe("toAnswersRow", () => {
  it("maps the questionnaire to onboarding_answers, keeping only chosen categories", () => {
    const row = toAnswersRow(
      "u1",
      {
        ...valid,
        categories: ["games"],
        timeWindows: [
          { category: "games", fromHour: 18, toHour: 20, days: [4, 1] },
          { category: "music", fromHour: 8, toHour: 9, days: [1] },
        ],
        wantLess: ["games"],
      },
      "2026-12-12T10:00:00.000Z",
    );
    expect(row).toEqual({
      user_id: "u1",
      categories: ["games"],
      time_windows: [{ category: "games", from_hour: 18, to_hour: 20, days: [1, 4] }],
      want_less: ["games"],
      updated_at: "2026-12-12T10:00:00.000Z",
    });
  });
});

describe("isProfileComplete", () => {
  const p = { birth_date: "2000-05-01", gender: "F", city: "Cluj" };
  it("needs profile fields and a hobby", () => {
    expect(isProfileComplete(p, 2)).toBe(true);
    expect(isProfileComplete(p, 0)).toBe(false);
    expect(isProfileComplete({ ...p, city: null }, 2)).toBe(false);
    expect(isProfileComplete(null, 2)).toBe(false);
  });
});
