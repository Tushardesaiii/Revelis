"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { useAuth } from "@/components/auth-context";
import { useAuthStore } from "@/stores/auth.store";
import { useMyOrganizer, useCreateOrganizer } from "@/hooks/use-organizer";
import { OrganizerProfileForm } from "@/components/organizer-profile-form";
import { friendlyMessage } from "@/lib/api";

function Loader({ label }: { label: string }) {
  return (
    <div className="grid min-h-screen place-items-center bg-app-black">
      <div className="flex items-center gap-3 text-text-muted">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-stroke border-t-neon-pink" /> {label}
      </div>
    </div>
  );
}

export default function OrganizerOnboardingPage() {
  const { user, ready } = useAuth();
  const router = useRouter();
  const workspaceName = useAuthStore((s) => s.workspace?.name);
  const { data: profile, isLoading } = useMyOrganizer();
  const create = useCreateOrganizer();

  // Redirect rules: not signed in → login; superadmin or already-onboarded → console.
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
    if (profile) router.replace("/");
  }, [ready, user, profile, router]);

  if (!ready || !user) return <Loader label="Loading…" />;
  if (user.role === "organizer" && isLoading) return <Loader label="Checking your profile…" />;
  if (profile) return <Loader label="Taking you to the console…" />;

  return (
    <div className="min-h-screen bg-app-black">
      <div className="mx-auto max-w-3xl px-5 py-10">
        {/* Header */}
        <div className="mb-2 flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/revelis-logo.png" alt="Revelis" className="h-9 w-9 rounded-xl object-contain" />
          <span className="text-sm font-semibold text-text-primary">Revelis</span>
        </div>

        <div className="mb-7 flex items-start gap-3">
          <span className="mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-app-elevated text-neon-pink"><Sparkles size={20} /></span>
          <div>
            <h1 className="text-2xl font-semibold text-text-primary">Set up your organizer profile</h1>
            <p className="mt-1 text-sm text-text-secondary">
              This is how attendees see you across Revelis — your name, logo, links and support details.
              You can edit all of this later from <span className="text-text-primary">Profile</span>.
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-stroke bg-app-card/40 p-5 sm:p-6">
          <OrganizerProfileForm
            defaultName={workspaceName}
            submitting={create.isPending}
            error={create.isError ? friendlyMessage(create.error) : ""}
            submitLabel="Create profile & continue"
            onSubmit={(values) =>
              create.mutate(values, { onSuccess: () => router.replace("/") })
            }
          />
        </div>
      </div>
    </div>
  );
}
