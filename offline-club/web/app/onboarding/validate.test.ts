import { describe, expect, it } from "vitest";
import {
  ageOn,
  approximate,
  hasErrors,
  isProfileComplete,
  maxBirthDate,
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

describe("toProfileRow", () => {
  it("trims text and rounds location to ~1 km", () => {
    const row = toProfileRow("u1", { ...valid, displayName: " Ana ", lat: 46.771234, lng: 23.623456 });
    expect(row).toMatchObject({ id: "u1", display_name: "Ana", lat: 46.77, lng: 23.62, gender: "F" });
    expect(row).not.toHaveProperty("trust_score");
  });
  it("approximate rounds to 2 decimals", () => {
    expect(approximate(44.42679)).toBe(44.43);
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
