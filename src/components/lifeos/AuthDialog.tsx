import { useEffect, useState, type ReactNode } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  authGoogleSignIn,
  authPasswordReset,
  authSignIn,
  authSignUp,
  clearAuthActionState,
  useAuth,
} from "@/lib/auth";

type AuthMode = "sign-in" | "sign-up" | "forgot";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function passwordIssues(password: string, confirm?: string): string | null {
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (confirm !== undefined && password !== confirm) return "Passwords do not match.";
  return null;
}

export function AuthDialog({
  open,
  onOpenChange,
  initialMode = "sign-in",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialMode?: AuthMode;
}) {
  const { cloudConfigured, action, actionError, pendingVerificationEmail } = useAuth();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (open) setMode(initialMode);
  }, [open, initialMode]);

  useEffect(() => {
    if (!open) {
      clearAuthActionState();
      setPassword("");
      setConfirm("");
    }
  }, [open]);

  useEffect(() => {
    if (action === "success" && pendingVerificationEmail) {
      toast.success("Check your email", {
        description: `We sent a verification link to ${pendingVerificationEmail}.`,
      });
    }
  }, [action, pendingVerificationEmail]);

  const pending = action === "pending";

  const onSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!EMAIL_RE.test(email)) {
      toast.error("Enter a valid email address");
      return;
    }
    const result = await authSignIn(email.trim(), password);
    if (result.ok) {
      toast.success("Signed in");
      onOpenChange(false);
    } else toast.error(result.error);
  };

  const onSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!EMAIL_RE.test(email)) {
      toast.error("Enter a valid email address");
      return;
    }
    const issue = passwordIssues(password, confirm);
    if (issue) {
      toast.error(issue);
      return;
    }
    const result = await authSignUp(email.trim(), password);
    if (result.ok) {
      if (result.data.needsEmailVerification) {
        toast.success("Account created — verify your email");
        setMode("sign-in");
      } else {
        toast.success("Account created");
        onOpenChange(false);
      }
    } else toast.error(result.error);
  };

  const onForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!EMAIL_RE.test(email)) {
      toast.error("Enter a valid email address");
      return;
    }
    const result = await authPasswordReset(email.trim());
    if (result.ok) toast.success("Recovery email sent", { description: "Check your inbox for the reset link." });
    else toast.error(result.error);
  };

  const onGoogle = async () => {
    const result = await authGoogleSignIn(
      typeof window !== "undefined" ? window.location.pathname + window.location.search : "/settings",
    );
    if (!result.ok) toast.error(result.error);
  };

  if (!cloudConfigured) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cloud account unavailable</DialogTitle>
            <DialogDescription>
              Supabase is not configured for this build. Local-only mode still works. Add VITE_SUPABASE_URL and
              VITE_SUPABASE_PUBLISHABLE_KEY to enable sign-in.
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-md">
        <DialogHeader className="border-b border-border px-6 py-4">
          <DialogTitle>Daycraft account</DialogTitle>
          <DialogDescription>Optional cloud identity for future sync. Your local Life OS data stays on this device.</DialogDescription>
        </DialogHeader>

        {mode === "forgot" ? (
          <form onSubmit={onForgot} className="space-y-4 px-6 py-5">
            <motionField label="Email" id="forgot-email">
              <Input
                id="forgot-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </motionField>
            {actionError && <p className="text-sm text-destructive">{actionError}</p>}
            <Button type="submit" className="w-full" disabled={pending}>
              {pending ? <Loader2 className="size-4 animate-spin" /> : "Send recovery email"}
            </Button>
            <button type="button" className="w-full text-center text-xs text-muted-foreground hover:text-foreground" onClick={() => setMode("sign-in")}>
              Back to sign in
            </button>
          </form>
        ) : (
          <Tabs value={mode} onValueChange={(v) => setMode(v as AuthMode)} className="px-6 py-5">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="sign-in">Sign in</TabsTrigger>
              <TabsTrigger value="sign-up">Sign up</TabsTrigger>
            </TabsList>

            <TabsContent value="sign-in" className="mt-4 space-y-4">
              <form onSubmit={onSignIn} className="space-y-4">
                <motionField label="Email" id="signin-email">
                  <Input id="signin-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </motionField>
                <motionField label="Password" id="signin-password">
                  <motionPasswordInput
                    id="signin-password"
                    value={password}
                    onChange={setPassword}
                    show={showPassword}
                    onToggle={() => setShowPassword((s) => !s)}
                    autoComplete="current-password"
                  />
                </motionField>
                {actionError && mode === "sign-in" && <p className="text-sm text-destructive">{actionError}</p>}
                <Button type="submit" className="w-full" disabled={pending}>
                  {pending ? <Loader2 className="size-4 animate-spin" /> : "Sign in"}
                </Button>
              </form>
              <button type="button" className="text-xs text-muted-foreground hover:text-foreground" onClick={() => setMode("forgot")}>
                Forgot password?
              </button>
            </TabsContent>

            <TabsContent value="sign-up" className="mt-4 space-y-4">
              <form onSubmit={onSignUp} className="space-y-4">
                <motionField label="Email" id="signup-email">
                  <Input id="signup-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </motionField>
                <motionField label="Password" id="signup-password">
                  <motionPasswordInput
                    id="signup-password"
                    value={password}
                    onChange={setPassword}
                    show={showPassword}
                    onToggle={() => setShowPassword((s) => !s)}
                    autoComplete="new-password"
                  />
                </motionField>
                <motionField label="Confirm password" id="signup-confirm">
                  <Input id="signup-confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
                </motionField>
                {actionError && mode === "sign-up" && <p className="text-sm text-destructive">{actionError}</p>}
                <Button type="submit" className="w-full" disabled={pending}>
                  {pending ? <Loader2 className="size-4 animate-spin" /> : "Create account"}
                </Button>
              </form>
            </TabsContent>

            <div className="relative my-4">
              <motionDivider />
              <span className="absolute inset-x-0 -top-2.5 mx-auto w-fit bg-popover px-2 text-[10px] uppercase tracking-wider text-muted-foreground">
                or
              </span>
            </div>
            <Button type="button" variant="secondary" className="w-full" disabled={pending} onClick={() => void onGoogle()}>
              Continue with Google
            </Button>
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
}

function motionField({ label, id, children }: { label: string; id: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

function motionPasswordInput({
  id,
  value,
  onChange,
  show,
  onToggle,
  autoComplete,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  show: boolean;
  onToggle: () => void;
  autoComplete: string;
}) {
  return (
    <div className="relative">
      <Input
        id={id}
        type={show ? "text" : "password"}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required
        className="pr-10"
      />
      <button
        type="button"
        className="absolute inset-y-0 right-2 inline-flex items-center text-muted-foreground hover:text-foreground"
        onClick={onToggle}
        aria-label={show ? "Hide password" : "Show password"}
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

function motionDivider() {
  return <div className="h-px bg-border" />;
}