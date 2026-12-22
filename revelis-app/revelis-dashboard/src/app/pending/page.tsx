"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, RefreshCw, LogOut, Building2, Loader2, CheckCircle2 } from "lucide-react";
import { useAuth } from "@/components/auth-context";
import { useAuthStore } from "@/stores/auth.store";
import { useWorkspaceStatus } from "@/hooks/use-auth";

export default function PendingApprovalPage() {
  const { user, ready, logout } = useAuth();
  const router = useRouter();
  const workspace = useAuthStore((s) => s.workspace);
  // Polls in the background + revalidates on focus, so this page auto-advances the
  // moment a superadmin approves — the button below is a manual "check now", not the
  // only way status ever updates.
  const status = useWorkspaceStatus();
  const [checkedEmpty, setCheckedEmpty] = useState(false);

  // Routing rules — keep this page reserved for pending organizers only.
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
    if (workspace?.approvalStatus === "rejected") {
      router.replace("/rejected");
    }
  }, [ready, user, workspace, router]);

  const onCheck = async () => {
    setCheckedEmpty(false);
    const result = await status.refetch();
    const approvalStatus = result.data?.approvalStatus;
    if (approvalStatus === "approved") router.replace("/");
    else if (approvalStatus === "rejected") router.replace("/rejected");
    else setCheckedEmpty(true);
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
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-warning/15 text-warning">
            <Clock size={24} />
          </span>

          <h1 className="mt-5 text-2xl font-semibold text-text-primary">Application under review</h1>
          <p className="mt-2 text-sm text-text-secondary">
            Thanks for signing up, <span className="text-text-primary">{user.name}</span>. Our team is reviewing your
            organizer application. You&apos;ll get full access to the console as soon as it&apos;s approved — this usually
            takes a little while.
          </p>

          {workspace && (
            <div className="mt-5 flex items-center gap-2.5 rounded-xl border border-stroke bg-app-elevated px-3.5 py-3 text-sm">
              <Building2 size={16} className="text-neon-pink" />
              <span className="text-text-primary">{workspace.name}</span>
              <span className="ml-auto inline-flex items-center gap-1 rounded-full border border-warning/30 bg-warning/15 px-2.5 py-0.5 text-xs font-medium text-warning">
                Pending review
              </span>
            </div>
          )}

          <ul className="mt-5 space-y-2 text-sm text-text-secondary">
            {[
              "We verify your organization details",
              "You'll be notified once a decision is made",
              "Approved organizers set up their profile & start hosting",
            ].map((t) => (
              <li key={t} className="flex items-start gap-2">
                <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-success" /> {t}
              </li>
            ))}
          </ul>

          {checkedEmpty && (
            <div className="mt-5 rounded-xl border border-stroke bg-app-elevated px-3.5 py-2.5 text-xs text-text-muted">
              Still pending — hang tight, we&apos;ll let you know the moment you&apos;re approved.
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              onClick={onCheck}
              disabled={status.isFetching}
              className="shimmer inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-text-primary disabled:opacity-70"
            >
              {status.isFetching ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />}
              Check approval status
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

        <p className="mt-5 text-center text-xs text-text-muted">
          Questions? Reach us at{" "}
          <a href="mailto:team@revelis.app" className="text-text-secondary hover:text-text-primary hover:underline">
            team@revelis.app
          </a>
        </p>
      </div>
    </div>
  );
}
