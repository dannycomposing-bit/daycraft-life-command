import { useEffect, type ReactNode } from "react";
import { bootstrapAuth } from "./auth-store";

/** Initializes Supabase session listener once on the client. Does not block guest usage. */
export function AuthProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    void bootstrapAuth();
  }, []);
  return children;
}