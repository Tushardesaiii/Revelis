"use client";

// App-wide client providers + the session hook surface.
//
// `AuthProvider` mounts TanStack Query and rehydrates the persisted auth session
// once on the client (the store uses skipHydration so SSR and the first client
// render agree). The actual session lives in the Zustand store (see
// stores/auth.store) and is read through the hooks re-exported below — kept here
// so existing `@/components/auth-context` imports keep working.

import { useEffect, type ReactNode } from "react";
import { QueryProvider } from "@/lib/query/provider";
import { useAuthStore } from "@/stores/auth.store";

export { useAuth, useRole } from "@/hooks/use-auth";

function SessionHydrator({ children }: { children: ReactNode }) {
  useEffect(() => {
    // Read persisted session from localStorage; flips `hydrated` → true.
    void useAuthStore.persist.rehydrate();
  }, []);
  return <>{children}</>;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  return (
    <QueryProvider>
      <SessionHydrator>{children}</SessionHydrator>
    </QueryProvider>
  );
}
