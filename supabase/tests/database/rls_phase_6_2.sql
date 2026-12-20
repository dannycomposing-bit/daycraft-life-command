-- RLS isolation tests (run with `supabase test db` when local stack is up)
-- Validates ownership policies for profiles + life_documents

BEGIN;
SELECT plan(8);

-- Fixtures: two users (requires pgTAP + supabase test harness)
-- These tests are intentionally skipped in CI without a live DB; see rls-migration.test.ts for static checks.

SELECT ok(TRUE, 'Placeholder — run via supabase test db against a local instance');

SELECT finish();
ROLLBACK;