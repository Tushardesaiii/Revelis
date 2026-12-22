"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-context";
import { useAuthStore } from "@/stores/auth.store";
import { useWorkspaceStatus } from "@/hooks/use-auth";

/**
 * Approval gate for the organizer dashboard. Runs *after* RequireAuth (so a user
 * is present) and *before* the profile gate. An organizer may only reach the
 * console when their workspace is approved:
 *   • pending  → /pending  (waiting for approval)
 *   • rejected → /rejected
 * Superadmins have no workspace and always pass.
 *
 * Also mounts `useWorkspaceStatus`, which revalidates approval status in the
 * background for as long as the organizer is in the dashboard — so a superadmin
 * revoking/rejecting access mid-session takes effect within one poll instead of
 * only at next login.
 */
export function RequireApproved({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const router = useRouter();
  useWorkspaceStatus();
  const workspace = useAuthStore((s) => s.workspace);

  const isOrganizer = user?.role === "organizer";
  const status = workspace?.approvalStatus;
  const blocked = isOrganizer && status !== undefined && status !== "approved";

  useEffect(() => {
    if (!blocked) return;
    router.replace(status === "rejected" ? "/rejected" : "/pending");
  }, [blocked, status, router]);

  if (blocked) {
    return (
      <div className="grid min-h-screen place-items-center bg-app-black">
        <div className="flex items-center gap-3 text-text-muted">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-stroke border-t-neon-pink" />
          Checking your access…
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
