import { describe, expect, it } from "vitest";
import { authErrorMessage, safeNext, validateCredentials } from "./authHelpers";

describe("safeNext", () => {
  it("keeps relative paths", () => {
    expect(safeNext("/feed")).toBe("/feed");
    expect(safeNext(["/activity?id=1"])).toBe("/activity?id=1");
  });
  it("falls back on missing or unsafe values", () => {
    expect(safeNext(undefined)).toBe("/onboarding");
    expect(safeNext("https://evil.com")).toBe("/onboarding");
    expect(safeNext("//evil.com")).toBe("/onboarding");
    expect(safeNext("/\\evil.com")).toBe("/onboarding");
    expect(safeNext("", "/feed")).toBe("/feed");
  });
});

describe("authErrorMessage", () => {
  it("maps known Supabase errors to Romanian", () => {
    expect(authErrorMessage({ code: "invalid_credentials", message: "Invalid login credentials" })).toBe(
      "Email sau parolă greșită.",
    );
    expect(authErrorMessage({ message: "User already registered" })).toMatch(/Există deja/);
    expect(authErrorMessage({ message: "x", status: 429 })).toMatch(/Prea multe/);
  });
  it("has a generic fallback", () => {
    expect(authErrorMessage({ message: "weird" })).toBe("Nu am reușit. Încearcă din nou.");
    expect(authErrorMessage(null)).toMatch(/eroare/);
  });
});

describe("validateCredentials", () => {
  it("checks email and password", () => {
    expect(validateCredentials("ana", "secret123", "login")).toMatch(/email/);
    expect(validateCredentials("ana@x.ro", "", "login")).toMatch(/parola/);
    expect(validateCredentials("ana@x.ro", "short", "signup")).toMatch(/8 caractere/);
    expect(validateCredentials("ana@x.ro", "short", "login")).toBeNull();
    expect(validateCredentials(" ana@x.ro ", "longenough", "signup")).toBeNull();
  });
});
