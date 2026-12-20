import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { runAuthCallback } from "@/lib/auth/auth-callback";
import { consumeAuthReturnPath } from "@/lib/auth/auth-return-path";
import { completeOAuthCallbackFromUrl } from "@/lib/supabase/auth";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/auth/callback")({
  head: () => ({
    meta: [{ title: "Signing in — Life OS" }],
  }),
  component: AuthCallbackPage,
});

function AuthCallbackPage() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    void (async () => {
      const outcome = await runAuthCallback({
        isConfigured: isSupabaseConfigured(),
        href: window.location.href,
        searchParams: new URLSearchParams(window.location.search),
        consumeReturnPath: consumeAuthReturnPath,
        exchangeCode: completeOAuthCallbackFromUrl,
      });

      if (outcome.status === "error") {
        setError(outcome.message);
        toast.error(outcome.message);
        return;
      }
      if (outcome.status === "success") {
        toast.success("Signed in");
        try {
          window.history.replaceState({}, document.title, window.location.pathname);
        } catch {
          // ignore
        }
        void navigate({ to: outcome.next });
      }
    })();
  }, [navigate]);

  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 px-4 text-center">
      {!error && (
        <>
          <Loader2 className="size-8 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Completing sign-in…</p>
        </>
      )}
      {error && (
        <>
          <h1 className="text-lg font-semibold">Could not sign in</h1>
          <p className="max-w-md text-sm text-muted-foreground">{error}</p>
          <Button asChild variant="secondary">
            <Link to="/settings">Back to settings</Link>
          </Button>
        </>
      )}
    </div>
  );
}