"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { XCircle, LogOut, Mail, RefreshCw, Loader2 } from "lucide-react";
import { useAuth } from "@/components/auth-context";
import { useAuthStore } from "@/stores/auth.store";
import { useWorkspaceStatus } from "@/hooks/use-auth";

export default function RejectedApplicationPage() {
  const { user, ready, logout } = useAuth();
  const router = useRouter();
  const workspace = useAuthStore((s) => s.workspace);
  const status = useWorkspaceStatus();

  // Reserved for rejected organizers only.
  useEffect(() => {
    if (!ready) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (user.role === "superadmin") {
      router.replace("/");
      return;
    }
    if (workspace?.approvalStatus === "approved") {
      router.replace("/");
      return;
    }
    if (workspace?.approvalStatus === "pending") {
      router.replace("/pending");
    }
  }, [ready, user, workspace, router]);

  const onCheck = async () => {
    const result = await status.refetch();
    const approvalStatus = result.data?.approvalStatus;
    if (approvalStatus === "approved") router.replace("/");
    else if (approvalStatus === "pending") router.replace("/pending");
  };

  if (!ready || !user) {
    return (
      <div className="grid min-h-screen place-items-center bg-app-black">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-stroke border-t-neon-pink" />
      </div>
    );
  }

  return (
    <div className="grid min-h-screen place-items-center bg-app-black px-5 py-10">
      <div className="w-full max-w-lg">
        <div className="mb-6 flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/revelis-logo.png" alt="Revelis" className="h-9 w-9 rounded-xl object-contain" />
          <span className="text-sm font-semibold text-text-primary">Revelis</span>
        </div>

        <div className="rounded-[20px] border border-stroke bg-app-card/80 p-7 backdrop-blur">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-danger/15 text-danger">
            <XCircle size={24} />
          </span>

          <h1 className="mt-5 text-2xl font-semibold text-text-primary">Application not approved</h1>
          <p className="mt-2 text-sm text-text-secondary">
            We&apos;re sorry, <span className="text-text-primary">{user.name}</span> — your organizer application
            {workspace ? <> for <span className="text-text-primary">{workspace.name}</span></> : null} wasn&apos;t approved
            at this time.
          </p>

          {workspace?.rejectionReason ? (
            <div className="mt-5 rounded-xl border border-danger/30 bg-danger/[0.06] px-4 py-3">
              <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-danger">Reason</div>
              <p className="text-sm text-text-secondary">{workspace.rejectionReason}</p>
            </div>
          ) : (
            <div className="mt-5 rounded-xl border border-stroke bg-app-elevated px-4 py-3 text-sm text-text-muted">
              No specific reason was provided. Please contact our team for more details.
            </div>
          )}

          <p className="mt-5 text-sm text-text-secondary">
            If you believe this was a mistake or you&apos;d like to reapply with updated details, get in touch with our
            team and we&apos;ll be glad to help.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <a
              href="mailto:team@revelis.app"
              className="shimmer inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-text-primary"
            >
              <Mail size={15} /> Contact the team
            </a>
            <button
              onClick={onCheck}
              disabled={status.isFetching}
              className="inline-flex items-center gap-2 rounded-full border border-stroke px-4 py-2.5 text-sm font-medium text-text-secondary transition hover:text-text-primary disabled:opacity-70"
            >
              {status.isFetching ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />}
              Re-check status
            </button>
            <button
              onClick={() => {
                logout();
                router.replace("/login");
              }}
              className="inline-flex items-center gap-2 rounded-full border border-stroke px-4 py-2.5 text-sm font-medium text-text-secondary transition hover:text-text-primary"
            >
              <LogOut size={15} /> Sign out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
