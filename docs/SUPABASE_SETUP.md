# Supabase & authentication setup (Phase 6.2)

Daycraft Life OS uses an **independent Supabase project** for optional cloud identity. Local Life OS data (`life-os:v3` in localStorage) remains authoritative until Phase 6.3 sync.

## Environment variables

Copy `.env.example` to `.env.local` for development:

| Variable | Description |
|----------|-------------|
| `VITE_SUPABASE_URL` | Project URL (`https://<ref>.supabase.co`) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Publishable key (`sb_publishable_…`) |

Never commit real keys. Never use `service_role` in the frontend or GitHub Actions.

### GitHub Pages build

In the GitHub repository, add **Actions secrets** (optional — without them the site builds in local-only mode):

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

The deploy workflow passes these into `npm run build`.

## Application base URL (GitHub Pages project sites)

The app uses Vite `base` when `GITHUB_PAGES=true`:

`https://<user>.github.io/<repository-name>/`

OAuth redirect path (computed at runtime):

`<origin><base>auth/callback`

Example: `https://octocat.github.io/daycraft-life-command/auth/callback`

Do not hardcode localhost or a production domain in code.

## Supabase Auth settings

In **Authentication → URL configuration**:

1. **Site URL**: your GitHub Pages URL (with trailing path if project site), e.g. `https://<user>.github.io/<repo>/`
2. **Redirect URLs** (add each environment):
   - `https://<user>.github.io/<repo>/auth/callback`
   - `http://localhost:5173/auth/callback` (local dev; port may vary)

Enable **Email** provider (confirm email if you want verification).

Enable **Google** provider.

Use **PKCE** (default for `@supabase/supabase-js` v2 with `flowType: 'pkce'`).

## Google Cloud Console

Create an OAuth 2.0 **Web client**:

- **Authorized JavaScript origins**: Supabase project URL (`https://<ref>.supabase.co`) and your dev origin (`http://localhost:5173`)
- **Authorized redirect URIs**: Supabase callback only — `https://<ref>.supabase.co/auth/v1/callback`

Paste Client ID/Secret into Supabase → Authentication → Google.

## Database migrations

CLI (optional, after `supabase link` to your project):

```bash
npx supabase db push
```

Or paste `supabase/migrations/20251219180000_phase_6_2_auth_foundation.sql` into **Supabase Dashboard → SQL Editor** and run.

RLS policies restrict rows to `auth.uid()`. No public read policies.

## OAuth flow (static hosting)

1. User chooses **Continue with Google**.
2. Browser redirects to Google via Supabase.
3. Supabase redirects to `…/auth/callback?code=…`.
4. Client route calls `exchangeCodeForSession` once.
5. User returns to Settings (or stored return path).

## What is NOT enabled yet

- Cloud upload/download of Life OS
- Outbox upload worker
- Conflict resolution

Status in Settings: **“Cloud sync not activated yet”** when signed in.

## Verification checklist

| Step | Verified in your project? |
|------|-----------------------------|
| Migration applied | ☐ (manual) |
| Google OAuth credentials | ☐ (manual) |
| Redirect URLs match deployed base path | ☐ (manual) |
| Sign-in / sign-up / sign-out in browser | ☐ (manual) |
| Guest mode without env vars | ☐ `npm run build` without secrets |