"use client";

// Auth hooks — the UI's entry points to the session.
//
//   useAuth()   → { user, ready, logout }   (read session + sign out)
//   useRole()   → { role }                  (organizer | superadmin)
//   useLogin()  → TanStack mutation         (sign in)
//
// Login authenticates against the Hono backend (POST /auth/login) and branches
// on the user's platform-admin flag:
//   • superadmin — cross-tenant platform admin; no workspace resolution needed.
//   • organizer  — the active tenant workspace + RBAC role are resolved from
//                  GET /tenants.

import { useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  authService,
  ApiError,
  type TenantListItem,
  type BackendUser,
  type OrganizerRegisterInput,
} from "@/lib/api";
import { useAuthStore, type DashUser, type OrganizerWorkspace, type Session } from "@/stores/auth.store";
import type { Role } from "@/lib/types";
import { qk } from "@/lib/query/keys";

// --- helpers ---------------------------------------------------------------

function initialsFrom(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const ROLE_RANK: Record<OrganizerWorkspace["role"], number> = {
  owner: 4,
  admin: 3,
  manager: 2,
  staff: 1,
  viewer: 0,
};

const roleLabel = (role: OrganizerWorkspace["role"]) => role.charAt(0).toUpperCase() + role.slice(1);

/** Pick the highest-privilege workspace the organizer belongs to. */
function pickWorkspace(items: TenantListItem[]): OrganizerWorkspace | null {
  const active = items.filter((i) => i.tenant.isActive);
  if (active.length === 0) return null;
  const best = active.reduce((a, b) => (ROLE_RANK[b.role] > ROLE_RANK[a.role] ? b : a));
  return {
    tenantId: best.tenant.id,
    slug: best.tenant.slug,
    name: best.tenant.name,
    city: best.tenant.city ?? null,
    role: best.role,
    isVerified: best.tenant.isVerified,
    approvalStatus: best.tenant.approvalStatus,
    rejectionReason: best.tenant.rejectionReason ?? null,
  };
}

function toOrganizerUser(user: BackendUser, email: string, workspace: OrganizerWorkspace): DashUser {
  const name = user.fullName?.trim() || workspace.name;
  return {
    id: user.id,
    name,
    email: user.email ?? email,
    role: "organizer",
    org: workspace.tenantId,
    initials: initialsFrom(name),
    tagline: `${workspace.name} · ${roleLabel(workspace.role)}`,
  };
}

function toSuperadminUser(user: BackendUser, email: string): DashUser {
  const name = user.fullName?.trim() || "Platform Admin";
  return {
    id: user.id,
    name,
    email: user.email ?? email,
    role: "superadmin",
    initials: initialsFrom(name),
    tagline: "Superadmin · full platform",
  };
}

/**
 * Turn an authenticated backend user + tokens into a console Session. Superadmins
 * need no workspace; organizers resolve their active tenant workspace (which
 * carries the approval status the route guards branch on). Shared by login and
 * registration.
 */
async function buildSession(user: BackendUser, email: string, accessToken: string): Promise<Session> {
  const tokens = { accessToken, refreshToken: "" as string };
  // (refreshToken filled by callers — see performLogin/performRegister.)

  if (user.isPlatformAdmin) {
    return { user: toSuperadminUser(user, email), tokens, workspace: null };
  }

  const tenants = await authService.listMyTenants(accessToken);
  const workspace = pickWorkspace(tenants);
  if (!workspace) {
    throw new ApiError({
      code: "NO_WORKSPACE",
      message: "This account isn't linked to an organizer workspace.",
      status: 403,
    });
  }
  return { user: toOrganizerUser(user, email, workspace), tokens, workspace };
}

async function performLogin(email: string, password: string): Promise<Session> {
  const result = await authService.login({ email, password });
  const session = await buildSession(result.user, email, result.tokens.accessToken);
  session.tokens = {
    accessToken: result.tokens.accessToken,
    refreshToken: result.tokens.refreshToken,
  };
  return session;
}

async function performRegister(input: OrganizerRegisterInput): Promise<Session> {
  // Registration returns a signed-in token pair; the account is created as a
  // *pending* organizer, so the resolved workspace lands the user on the
  // waiting-for-approval screen.
  const result = await authService.registerOrganizer(input);
  const session = await buildSession(result.user, input.email, result.tokens.accessToken);
  session.tokens = {
    accessToken: result.tokens.accessToken,
    refreshToken: result.tokens.refreshToken,
  };
  return session;
}

// --- public hooks ----------------------------------------------------------

/** Sign-in mutation. On success the session is committed to the store. */
export function useLogin() {
  const setSession = useAuthStore((s) => s.setSession);
  return useMutation<Session, Error, { email: string; password: string }>({
    mutationFn: ({ email, password }) => performLogin(email, password),
    onSuccess: (session) => setSession(session),
  });
}

/** "Become an Organizer" registration mutation. On success the (pending) session is committed. */
export function useRegisterOrganizer() {
  const setSession = useAuthStore((s) => s.setSession);
  return useMutation<Session, Error, OrganizerRegisterInput>({
    mutationFn: (input) => performRegister(input),
    onSuccess: (session) => setSession(session),
  });
}

/** Re-resolve the organizer's workspace from `/tenants` and commit it to the store. */
async function fetchWorkspace(): Promise<OrganizerWorkspace | null> {
  const { user, tokens } = useAuthStore.getState();
  if (!user || !tokens?.accessToken) return null;
  const tenants = await authService.listMyTenants(tokens.accessToken);
  const workspace = pickWorkspace(tenants);
  if (!workspace) return null;
  const nextUser = toOrganizerUser(
    { id: user.id, username: "", fullName: user.name, email: user.email } as BackendUser,
    user.email,
    workspace,
  );
  useAuthStore.getState().setSession({ user: nextUser, tokens, workspace });
  return workspace;
}

/**
 * Keeps the organizer's workspace (approval status, role, verification) revalidated
 * against the backend instead of trusting the login-time snapshot forever.
 *
 * Why this exists: `workspace.approvalStatus` used to be set once at login and then
 * just replayed from localStorage on every later page load — a superadmin approving,
 * rejecting, or revoking an organizer mid-session had no effect until the organizer
 * manually logged out and back in. This hook polls in the background and revalidates
 * on window focus, so:
 *   - a pending organizer sees "/pending" auto-advance to the console the moment
 *     they're approved, with no manual "check status" click needed;
 *   - a revoked/rejected organizer's live session gets kicked to "/rejected" within
 *     one poll instead of silently keeping dashboard access.
 * Mounted in `RequireApproved` (covers the whole authenticated dashboard) and in the
 * /pending and /rejected screens (covers the pre-dashboard waiting states too).
 */
export function useWorkspaceStatus() {
  const hydrated = useAuthStore((s) => s.hydrated);
  const role = useAuthStore((s) => s.user?.role);
  const hasToken = useAuthStore((s) => !!s.tokens?.accessToken);

  const query = useQuery({
    queryKey: qk.workspace.status,
    queryFn: fetchWorkspace,
    enabled: hydrated && role === "organizer" && hasToken,
    staleTime: 15_000,
    refetchInterval: 20_000,
    refetchOnWindowFocus: true,
  });

  // The query result is also committed to the store inside fetchWorkspace, but that
  // only runs when the queryFn actually executes — this effect covers the case where
  // TanStack Query serves a cached result without re-running it.
  useEffect(() => {
    if (query.data) useAuthStore.getState().setWorkspace(query.data);
  }, [query.data]);

  return query;
}

/** Revoke the session: best-effort backend logout, then clear local state. */
export function logout(): void {
  const { tokens, clearSession } = useAuthStore.getState();
  if (tokens?.refreshToken) {
    void authService.logout(tokens.refreshToken).catch(() => {
      /* best effort — local state is cleared regardless */
    });
  }
  clearSession();
}

export function useAuth() {
  const user = useAuthStore((s) => s.user);
  const ready = useAuthStore((s) => s.hydrated);
  return { user, ready, logout };
}

export function useRole(): { role: Role } {
  const role = useAuthStore((s) => s.user?.role ?? "organizer");
  return { role };
}
