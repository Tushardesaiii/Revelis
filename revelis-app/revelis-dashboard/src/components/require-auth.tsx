"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "./auth-context";

/** Client-side gate — redirects to /login when there's no session. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (ready && !user) router.replace("/login");
  }, [ready, user, router]);

  if (!ready || !user) {
    return (
      <div className="grid min-h-screen place-items-center bg-app-black">
        <div className="flex items-center gap-3 text-text-muted">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-stroke border-t-neon-pink" />
          Loading console…
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
