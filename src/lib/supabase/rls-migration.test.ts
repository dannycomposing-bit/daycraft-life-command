import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const MIGRATION = join(
  process.cwd(),
  "supabase/migrations/20251219180000_phase_6_2_auth_foundation.sql",
);

describe("RLS migration (static policy audit)", () => {
  const sql = readFileSync(MIGRATION, "utf8");

  it("enables RLS on exposed tables", () => {
    expect(sql).toContain("public.profiles");
    expect(sql).toContain("public.life_documents");
    expect(sql).toMatch(/ALTER TABLE public\.profiles ENABLE ROW LEVEL SECURITY/);
    expect(sql).toMatch(/ALTER TABLE public\.life_documents ENABLE ROW LEVEL SECURITY/);
  });

  it("scopes policies to auth.uid()", () => {
    const uidMatches = sql.match(/auth\.uid\(\)/g) ?? [];
    expect(uidMatches.length).toBeGreaterThanOrEqual(8);
  });

  it("does not grant public select", () => {
    expect(sql).not.toMatch(/FOR SELECT TO PUBLIC/);
    expect(sql).not.toMatch(/FOR SELECT TO anon/);
  });

  it("revokes anon table access and locks profile trigger function", () => {
    expect(sql).toMatch(/REVOKE ALL ON public\.profiles FROM anon/);
    expect(sql).toMatch(/REVOKE ALL ON public\.life_documents FROM anon/);
    expect(sql).toMatch(/REVOKE ALL ON FUNCTION public\.handle_new_user\(\) FROM anon/);
    expect(sql).toMatch(/REVOKE ALL ON FUNCTION public\.handle_new_user\(\) FROM authenticated/);
  });

  it("prevents user_id reassignment on update", () => {
    expect(sql).toMatch(/profiles_update_own[\s\S]*WITH CHECK \(user_id = auth\.uid\(\)\)/);
    expect(sql).toMatch(/life_documents_update_own[\s\S]*WITH CHECK \(user_id = auth\.uid\(\)\)/);
  });
});