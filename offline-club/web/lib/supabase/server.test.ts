import { describe, expect, it } from "vitest";
import { bearerToken } from "./server";

const req = (authorization?: string) =>
  new Request("http://localhost/api/x", { headers: authorization ? { authorization } : {} });

describe("bearerToken", () => {
  it("extracts the token", () => {
    expect(bearerToken(req("Bearer abc.def"))).toBe("abc.def");
    expect(bearerToken(req("bearer   xyz"))).toBe("xyz");
  });

  it("returns null without a Bearer header", () => {
    expect(bearerToken(req())).toBeNull();
    expect(bearerToken(req("Basic abc"))).toBeNull();
  });
});
