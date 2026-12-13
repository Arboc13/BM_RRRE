import { describe, expect, it } from "vitest";
import { NO_CURFEW } from "./questionnaire";
import {
  ageOn,
  approximate,
  hasErrors,
  isProfileComplete,
  maxBirthDate,
  normalizePhone,
  normalizeUsername,
  PHONE_PATTERN,
  toAnswersRow,
  toProfileRow,
  USERNAME_PATTERN,
  validateOnboarding,
  type OnboardingInput,
} from "./validate";

const TODAY = "2026-12-12";

const valid: OnboardingInput = {
  firstName: "Ana",
  lastName: "Pop",
  username: "ana.pop",
  phone: "0712 345 678",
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
  targetApps: ["games"],
  dailyGoalMinutes: 120,
  freeWindows: [{ fromHour: 18, toHour: 22, days: [1, 2, 3, 4, 5] }],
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

  it("requires names, username, phone, birth date, gender and city", () => {
    const errors = validateOnboarding(
      { ...valid, firstName: "  ", lastName: "", username: " ", phone: "", birthDate: "", gender: "", city: " " },
      TODAY,
    );
    expect(Object.keys(errors).sort()).toEqual([
      "birthDate",
      "city",
      "firstName",
      "gender",
      "lastName",
      "phone",
      "username",
    ]);
  });

  it("rejects too long names", () => {
    expect(validateOnboarding({ ...valid, firstName: "a".repeat(41) }, TODAY).firstName).toBeDefined();
    expect(validateOnboarding({ ...valid, firstName: "a".repeat(40) }, TODAY).firstName).toBeUndefined();
    expect(validateOnboarding({ ...valid, lastName: "a".repeat(61) }, TODAY).lastName).toBeDefined();
  });

  it("names OutThere in the 18+ message", () => {
    expect(validateOnboarding({ ...valid, birthDate: "2010-01-01" }, TODAY).birthDate).toMatch(/OutThere/);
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

  it("allows any whole hour 18..24 as the latest hour (24 = no curfew)", () => {
    expect(validateOnboarding({ ...valid, maxActivityHour: 18 }, TODAY).maxActivityHour).toBeUndefined();
    expect(validateOnboarding({ ...valid, maxActivityHour: 23 }, TODAY).maxActivityHour).toBeUndefined();
    expect(validateOnboarding({ ...valid, maxActivityHour: NO_CURFEW }, TODAY).maxActivityHour).toBeUndefined();
    for (const h of [17, 25, 21.5]) {
      const bad = { ...valid, maxActivityHour: h } as unknown as OnboardingInput;
      expect(validateOnboarding(bad, TODAY).maxActivityHour).toBeDefined();
    }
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

describe("validateOnboarding: v3 fields", () => {
  it("normalizes the username, then checks a-z 0-9 _ . and 3..20 chars", () => {
    expect(normalizeUsername("  Ana.Pop_1 ")).toBe("ana.pop_1");
    expect(validateOnboarding({ ...valid, username: " Ana.Pop " }, TODAY).username).toBeUndefined();
    for (const bad of ["ab", "a".repeat(21), "ana pop", "ana-pop", "ană"]) {
      expect(validateOnboarding({ ...valid, username: bad }, TODAY).username).toBeDefined();
    }
    expect(USERNAME_PATTERN.test("a".repeat(20))).toBe(true);
  });

  it("normalizes phone numbers to E.164", () => {
    expect(normalizePhone("0712 345 678")).toBe("+40712345678");
    expect(normalizePhone("0712-345.678")).toBe("+40712345678");
    expect(normalizePhone("+40 (712) 345 678")).toBe("+40712345678");
    expect(normalizePhone("0040712345678")).toBe("+40712345678");
    expect(normalizePhone("+44 20 7946 0958")).toBe("+442079460958");
    expect(PHONE_PATTERN.test(normalizePhone("+44 20 7946 0958"))).toBe(true);
  });

  it("rejects phone numbers that are not E.164 after normalizing", () => {
    for (const bad of ["abc", "0712", "712345678", "+0712345678", "+40 712 345 678 901 23"]) {
      expect(validateOnboarding({ ...valid, phone: bad }, TODAY).phone).toBeDefined();
    }
  });

  it("needs at least one known app", () => {
    expect(validateOnboarding({ ...valid, targetApps: [] }, TODAY).targetApps).toBe("Alege cel puțin o aplicație.");
    const unknown = { ...valid, targetApps: ["myspace"] } as unknown as OnboardingInput;
    expect(validateOnboarding(unknown, TODAY).targetApps).toBeDefined();
  });

  it("needs a daily goal of 15..720 minutes in steps of 15", () => {
    for (const ok of [15, 90, 720]) {
      expect(validateOnboarding({ ...valid, dailyGoalMinutes: ok }, TODAY).dailyGoalMinutes).toBeUndefined();
    }
    for (const bad of [null, 0, 10, 20, 735]) {
      expect(validateOnboarding({ ...valid, dailyGoalMinutes: bad }, TODAY).dailyGoalMinutes).toBeDefined();
    }
  });

  it("needs at least one valid free window", () => {
    expect(validateOnboarding({ ...valid, freeWindows: [] }, TODAY).freeWindows).toBe("Spune-ne când ești liber.");
    const backwards = { ...valid, freeWindows: [{ fromHour: 22, toHour: 18, days: [1] }] };
    expect(validateOnboarding(backwards, TODAY).freeWindows).toMatch(/ora de început/);
    const noDays = { ...valid, freeWindows: [{ fromHour: 18, toHour: 20, days: [] }] };
    expect(validateOnboarding(noDays, TODAY).freeWindows).toMatch(/cel puțin o zi/);
    const badDays = { ...valid, freeWindows: [{ fromHour: 18, toHour: 20, days: [0, 8] }] };
    expect(validateOnboarding(badDays, TODAY).freeWindows).toBeDefined();
    const night = { ...valid, freeWindows: [{ fromHour: 22, toHour: 24, days: [6, 7] }] };
    expect(validateOnboarding(night, TODAY).freeWindows).toBeUndefined();
  });
});

describe("toProfileRow", () => {
  it("writes the latest hour and never same-gender-only for 'X'", () => {
    const row = toProfileRow("u1", { ...valid, gender: "X", sameGenderOnly: true, maxActivityHour: 20 });
    expect(row).toMatchObject({ gender: "X", same_gender_only: false, max_activity_hour: 20 });
    expect(toProfileRow("u1", { ...valid, sameGenderOnly: true }).same_gender_only).toBe(true);
  });

  it("trims text and rounds location to ~1 km", () => {
    const row = toProfileRow("u1", { ...valid, firstName: " Ana ", lat: 46.771234, lng: 23.623456 });
    expect(row).toMatchObject({ id: "u1", first_name: "Ana", lat: 46.77, lng: 23.62, gender: "F" });
    expect(row).not.toHaveProperty("trust_score");
  });
  it("shows only the first name as display_name and normalizes username and phone", () => {
    const row = toProfileRow("u1", { ...valid, firstName: " Ana ", lastName: " Pop ", username: " Ana.Pop ", phone: "0712 345 678" });
    expect(row).toMatchObject({
      display_name: "Ana",
      first_name: "Ana",
      last_name: "Pop",
      username: "ana.pop",
      phone: "+40712345678",
    });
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
        targetApps: ["games", "games"],
        dailyGoalMinutes: 90,
        freeWindows: [{ fromHour: 18, toHour: 22, days: [5, 1, 5] }],
      },
      "2026-12-12T10:00:00.000Z",
    );
    expect(row).toEqual({
      user_id: "u1",
      categories: ["games"],
      time_windows: [{ category: "games", from_hour: 18, to_hour: 20, days: [1, 4] }],
      want_less: ["games"],
      target_apps: ["games"],
      daily_goal_minutes: 90,
      free_windows: [{ from_hour: 18, to_hour: 22, days: [1, 5] }],
      updated_at: "2026-12-12T10:00:00.000Z",
    });
  });
});

describe("isProfileComplete", () => {
  const p = { birth_date: "2000-05-01", gender: "F", city: "Cluj", first_name: "Ana", username: "ana.pop" };
  it("needs profile fields and a hobby", () => {
    expect(isProfileComplete(p, 2)).toBe(true);
    expect(isProfileComplete(p, 0)).toBe(false);
    expect(isProfileComplete({ ...p, city: null }, 2)).toBe(false);
    expect(isProfileComplete(null, 2)).toBe(false);
  });
  it("sends accounts without first name or username through the form again", () => {
    expect(isProfileComplete({ ...p, first_name: null }, 2)).toBe(false);
    expect(isProfileComplete({ ...p, username: null }, 2)).toBe(false);
  });
});
