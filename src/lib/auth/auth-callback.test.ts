import { describe, expect, it, vi } from "vitest";
import { runAuthCallback } from "./auth-callback";

describe("runAuthCallback", () => {
  it("requires configuration", async () => {
    const r = await runAuthCallback({
      isConfigured: false,
      href: "https://x.test/cb?code=abc",
      searchParams: new URLSearchParams("code=abc"),
      consumeReturnPath: () => "/settings",
      exchangeCode: vi.fn(),
    });
    expect(r.status).toBe("error");
  });

  it("rejects missing code without calling exchange", async () => {
    const exchange = vi.fn();
    const r = await runAuthCallback({
      isConfigured: true,
      href: "https://x.test/cb",
      searchParams: new URLSearchParams(),
      consumeReturnPath: () => "/settings",
      exchangeCode: exchange,
    });
    expect(r.status).toBe("error");
    expect(exchange).not.toHaveBeenCalled();
  });

  it("exchanges code once and returns safe path", async () => {
    const exchange = vi.fn(async () => ({ ok: true as const, data: { session: {} } }));
    const r = await runAuthCallback({
      isConfigured: true,
      href: "https://x.test/cb?code=abc",
      searchParams: new URLSearchParams("code=abc"),
      consumeReturnPath: () => "https://evil.com",
      exchangeCode: exchange,
    });
    expect(exchange).toHaveBeenCalledTimes(1);
    expect(r).toEqual({ status: "success", next: "/settings" });
  });

  it("surfaces oauth error query params", async () => {
    const r = await runAuthCallback({
      isConfigured: true,
      href: "https://x.test/cb?error=access_denied",
      searchParams: new URLSearchParams("error=access_denied&error_description=User%20cancelled"),
      consumeReturnPath: () => "/",
      exchangeCode: vi.fn(),
    });
    expect(r.status).toBe("error");
    if (r.status === "error") expect(r.message).toContain("cancelled");
  });
});