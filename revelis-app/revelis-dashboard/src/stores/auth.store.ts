// Auth session store (Zustand).
//
// Single source of truth for "who is signed in" across the console. Persisted to
// localStorage so a refresh keeps the session; rehydrated manually (skipHydration)
// so server and first client render agree (no SSR mismatch) — `hydrated` flips
// true only after the client reads storage.
//
// Two kinds of session:
//   • organizer  — authenticated against the Hono backend (real tokens + an
//                  active tenant workspace resolved from /tenants).
//   • superadmin — also real backend auth (POST /auth/login, isPlatformAdmin);
//                  cross-tenant platform admin with no tenant workspace.
//
// The store also wires the API client's session bridge so the HTTP layer can read
// tokens / the tenant slug, persist rotated tokens, and trigger logout on 401.

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { configureSessionBridge, type SessionTokens } from "@/lib/api";
import type { Role } from "@/lib/types";
import type { TenantMemberRole, OrganizerApprovalStatus } from "@/lib/api";

/** The signed-in identity as the UI consumes it. */
export interface DashUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  /** Active workspace tenant id (organizer accounts only). */
  org?: string;
  initials: string;
  tagline: string;
}

/** The organizer's active tenant workspace (drives x-tenant-slug + RBAC). */
export interface OrganizerWorkspace {
  tenantId: string;
  slug: string;
  name: string;
  city?: string | null;
  role: TenantMemberRole;
  isVerified: boolean;
  /** Onboarding approval state — gates dashboard access. */
  approvalStatus: OrganizerApprovalStatus;
  rejectionReason?: string | null;
}

export interface Session {
  user: DashUser;
  tokens: SessionTokens | null;
  /** Null for superadmin (no tenant workspace). */
  workspace: OrganizerWorkspace | null;
}

interface AuthState {
  user: DashUser | null;
  tokens: SessionTokens | null;
  workspace: OrganizerWorkspace | null;
  /** True once persisted state has been read on the client. */
  hydrated: boolean;
}

interface AuthActions {
  setSession: (session: Session) => void;
  setTokens: (tokens: SessionTokens) => void;
  /** Patch just the workspace (e.g. a background approval-status revalidation). */
  setWorkspace: (workspace: OrganizerWorkspace) => void;
  setHydrated: (value: boolean) => void;
  /** Clear local session state (does not call the backend). */
  clearSession: () => void;
}

const initialState: AuthState = {
  user: null,
  tokens: null,
  workspace: null,
  hydrated: false,
};

export const useAuthStore = create<AuthState & AuthActions>()(
  persist(
    (set) => ({
      ...initialState,

      setSession: ({ user, tokens, workspace }) => set({ user, tokens, workspace }),
      setTokens: (tokens) => set({ tokens }),
      setWorkspace: (workspace) => set({ workspace }),
      setHydrated: (value) => set({ hydrated: value }),
      clearSession: () => set({ user: null, tokens: null, workspace: null }),
    }),
    {
      name: "revelis.console.auth",
      storage: createJSONStorage(() => localStorage),
      // Rehydrate manually from the provider so SSR/CSR markup matches.
      skipHydration: true,
      partialize: (s) => ({ user: s.user, tokens: s.tokens, workspace: s.workspace }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
      },
    },
  ),
);

// Wire the API client's session bridge to live store state. Reads go through
// getState() so the client always sees the current tokens/slug.
configureSessionBridge({
  getTokens: () => useAuthStore.getState().tokens,
  getTenantSlug: () => useAuthStore.getState().workspace?.slug ?? null,
  onTokensRefreshed: (tokens) => useAuthStore.getState().setTokens(tokens),
  onUnauthorized: () => useAuthStore.getState().clearSession(),
});
