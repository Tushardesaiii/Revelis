"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-context";
import { useMyOrganizer } from "@/hooks/use-organizer";

/**
 * First-run gate: an organizer who hasn't created their profile yet is sent to
 * /onboarding before they can use the console. Superadmins are exempt (they
 * have no organizer profile). Wraps the dashboard shell.
 */
export function RequireOrganizerProfile({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const router = useRouter();
  const isOrganizer = user?.role === "organizer";
  const { data: profile, isLoading } = useMyOrganizer();

  useEffect(() => {
    if (isOrganizer && !isLoading && profile === null) {
      router.replace("/onboarding");
    }
  }, [isOrganizer, isLoading, profile, router]);

  // Block the dashboard for organizers until we know they have a profile.
  if (isOrganizer && (isLoading || profile === null)) {
    return (
      <div className="grid min-h-screen place-items-center bg-app-black">
        <div className="flex items-center gap-3 text-text-muted">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-stroke border-t-neon-pink" />
          Loading your workspace…
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
