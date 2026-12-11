import { describe, expect, it } from "vitest";
import { profileHobbies, topImpressionTags, type HobbyRow } from "./profileData";

describe("topImpressionTags", () => {
  it("sorts by count, then by tag order, skipping zeros", () => {
    const tags = topImpressionTags({ funny: 2, punctual: 2, friendly: 5, organized: 0 });
    expect(tags.map((t) => [t.key, t.count])).toEqual([
      ["friendly", 5],
      ["punctual", 2],
      ["funny", 2],
    ]);
    expect(tags[0].label).toBe("prietenos");
  });

  it("respects the limit", () => {
    expect(topImpressionTags({ funny: 1, punctual: 1, friendly: 1 }, 2)).toHaveLength(2);
  });

  it("is empty without impressions", () => {
    expect(topImpressionTags({})).toEqual([]);
  });
});

describe("profileHobbies", () => {
  const rows: HobbyRow[] = [
    { user_id: "ana", hobby_id: "h1", name: "Șah" },
    { user_id: "ana", hobby_id: "h2", name: "Alergare" },
    { user_id: "ana", hobby_id: "h3", name: "Board games" },
    { user_id: "bogdan", hobby_id: "h1", name: "Șah" },
    { user_id: "bogdan", hobby_id: "h3", name: "Board games" },
    { user_id: "bogdan", hobby_id: "h4", name: "Gătit" },
  ];

  it("returns only shared hobbies for someone else's profile", () => {
    expect(profileHobbies(rows, "bogdan", "ana")).toEqual(["Board games", "Șah"]);
  });

  it("returns all own hobbies on your own profile", () => {
    expect(profileHobbies(rows, "ana", "ana")).toEqual(["Alergare", "Board games", "Șah"]);
  });

  it("is empty when nothing is shared", () => {
    expect(profileHobbies(rows, "bogdan", "cristi")).toEqual([]);
  });
});
