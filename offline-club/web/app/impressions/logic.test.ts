import { describe, expect, it } from "vitest";
import { IMPRESSION_TAGS } from "@/lib/trust";
import { friendRequestError, impressionError, reportReason, tagLabels, toggleTag, REPORT_DETAILS_MAX } from "./logic";

describe("tagLabels", () => {
  it("maps slugs to Romanian labels and drops unknown ones", () => {
    expect(tagLabels(["punctual", "easy_to_talk", "nope", "helpful"])).toEqual([
      "punctual",
      "ușor de vorbit cu el/ea",
      "săritor",
    ]);
  });
  it("has a label for every tag allowed by the database", () => {
    expect(tagLabels(IMPRESSION_TAGS.map((t) => t.key))).toHaveLength(12);
  });
});

describe("toggleTag", () => {
  it("adds up to three tags and removes on a second click", () => {
    let s = toggleTag([], "punctual");
    s = toggleTag(s, "funny");
    s = toggleTag(s, "helpful");
    expect(s).toEqual(["punctual", "funny", "helpful"]);
    expect(toggleTag(s, "organized")).toEqual(s);
    expect(toggleTag(s, "funny")).toEqual(["punctual", "helpful"]);
  });
});

describe("impressionError", () => {
  it("explains duplicates, permissions and the rest", () => {
    expect(impressionError("23505")).toMatch(/deja/);
    expect(impressionError("42501")).toMatch(/verificat/);
    expect(impressionError("23514")).toMatch(/1–3/);
    expect(impressionError(undefined)).toMatch(/Încearcă/);
  });
});

describe("friendRequestError", () => {
  it("treats an open request as already sent", () => {
    expect(friendRequestError("23505")).toBeNull();
    expect(friendRequestError("42501")).toMatch(/activitate verificată/);
    expect(friendRequestError("x")).toMatch(/Încearcă/);
  });
});

describe("reportReason", () => {
  it("joins the reason and trimmed details", () => {
    expect(reportReason("Altceva", "  a fost nepoliticos ")).toBe("Altceva: a fost nepoliticos");
    expect(reportReason("Altceva", "   ")).toBe("Altceva");
  });
  it("caps the length to fit the database limit", () => {
    expect(reportReason("Altceva", "x".repeat(5000)).length).toBeLessThanOrEqual(2000);
    expect(REPORT_DETAILS_MAX).toBeLessThan(2000);
  });
});
