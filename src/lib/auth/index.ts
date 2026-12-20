export { AuthProvider } from "./auth-provider";
export { useAuth, useIsAuthenticated } from "./auth-hooks";
export { cloudSyncAvailable, isGuestPhase } from "./auth-guards";
export {
  authGoogleSignIn,
  authPasswordReset,
  authSignIn,
  authSignOut,
  authSignUp,
  bootstrapAuth,
  clearAuthActionState,
  dismissAccountSwitchWarning,
  getAuthSnapshot,
  subscribeAuth,
  teardownAuthForTests,
} from "./auth-store";
export type { AuthPhase, AuthSnapshot, AuthActionState } from "./auth-store";