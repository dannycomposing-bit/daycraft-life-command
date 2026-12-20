import { beforeEach, describe, expect, it, vi } from "vitest";
import { initStore, resetToEmpty, getState, exportLifeState } from "@/lib/lifeos/store";
import { bootstrapAuth, teardownAuthForTests } from "./auth-store";

vi.mock("@/lib/supabase/config", () => ({
  isSupabaseConfigured: () => false,
  readSupabaseConfig: () => null,
}));

describe("guest mode compatibility", () => {
  beforeEach(() => {
    teardownAuthForTests();
    localStorage.clear();
    initStore();
    resetToEmpty();
  });

  it("keeps LifeStateV3 after auth bootstrap without Supabase", async () => {
    const before = exportLifeState();
    await bootstrapAuth();
    expect(getState()?.version).toBe(3);
    expect(exportLifeState()).toEqual(before);
  });

  it("keeps local Life OS document after sign-out path (no Supabase)", async () => {
    localStorage.setItem("life-os:v3", JSON.stringify(exportLifeState()));
    const before = exportLifeState();
    const { authSignOut } = await import("./auth-store");
    await authSignOut();
    expect(exportLifeState()).toEqual(before);
    expect(localStorage.getItem("life-os:v3")).toBeTruthy();
  });
});