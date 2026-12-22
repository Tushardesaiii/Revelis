import { RequireAuth } from "@/components/require-auth";
import { RequireApproved } from "@/components/require-approved";
import { RequireOrganizerProfile } from "@/components/require-organizer-profile";
import { Shell } from "@/components/shell";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth>
      <RequireApproved>
        <RequireOrganizerProfile>
          <Shell>{children}</Shell>
        </RequireOrganizerProfile>
      </RequireApproved>
    </RequireAuth>
  );
}
