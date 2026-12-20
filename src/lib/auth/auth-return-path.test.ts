import { describe, expect, it } from "vitest";
import { resolveSafeAuthReturnPath, storeAuthReturnPath } from "./auth-return-path";

describe("resolveSafeAuthReturnPath", () => {
  it("allows known in-app paths", () => {
    expect(resolveSafeAuthReturnPath("/settings")).toBe("/settings");
    expect(resolveSafeAuthReturnPath("/")).toBe("/");
  });

  it("strips query and hash", () => {
    expect(resolveSafeAuthReturnPath("/schedule?x=1")).toBe("/schedule");
    expect(resolveSafeAuthReturnPath("/projects#tab")).toBe("/projects");
  });

  it("rejects open redirects", () => {
    expect(resolveSafeAuthReturnPath("https://evil.com")).toBe("/settings");
    expect(resolveSafeAuthReturnPath("//evil.com")).toBe("/settings");
    expect(resolveSafeAuthReturnPath("/auth/callback")).toBe("/settings");
    expect(resolveSafeAuthReturnPath("")).toBe("/settings");
  });
});

describe("storeAuthReturnPath", () => {
  it("persists only safe paths", () => {
    sessionStorage.clear();
    storeAuthReturnPath("https://evil.com/phish");
    expect(sessionStorage.getItem("life-os:auth-return")).toBe("/settings");
    storeAuthReturnPath("/analytics");
    expect(sessionStorage.getItem("life-os:auth-return")).toBe("/analytics");
  });
});