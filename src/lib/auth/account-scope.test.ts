import { beforeEach, describe, expect, it } from "vitest";
import {
  authUserDiffersFromRemembered,
  clearRememberedAuthUserIdForTests,
  recordAuthenticatedUserId,
} from "./account-scope";

describe("account switching memory", () => {
  beforeEach(() => {
    clearRememberedAuthUserIdForTests();
  });

  it("warns when a different user signs in", () => {
    recordAuthenticatedUserId("user-a");
    expect(authUserDiffersFromRemembered("user-b")).toBe(true);
    expect(authUserDiffersFromRemembered("user-a")).toBe(false);
  });

  it("does not warn on first sign-in", () => {
    expect(authUserDiffersFromRemembered("user-new")).toBe(false);
  });
});