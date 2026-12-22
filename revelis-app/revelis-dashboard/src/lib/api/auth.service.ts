// Auth service — thin, typed wrappers over the backend auth + tenants endpoints.
// Holds no state; the Zustand store owns the session. See backend README §2/§3.

import { apiRequest } from "./client";
import { ENDPOINTS } from "./endpoints";
import type { AuthResult, BackendUser, TenantListItem } from "./types";

export interface LoginInput {
  email: string;
  password: string;
}

export interface OrganizerRegisterInput {
  fullName: string;
  organizationName: string;
  email: string;
  phoneNumber: string;
  password: string;
  confirmPassword: string;
}

export const authService = {
  /** POST /auth/login — exchange credentials for a user + token pair. */
  login(input: LoginInput): Promise<AuthResult> {
    return apiRequest<AuthResult>(ENDPOINTS.auth.login, {
      method: "POST",
      auth: false,
      body: input,
    });
  },

  /**
   * POST /auth/organizer/register — public "Become an Organizer" registration.
   * Creates a pending organizer account and returns a signed-in token pair (the
   * client lands on the waiting-for-approval screen).
   */
  registerOrganizer(input: OrganizerRegisterInput): Promise<AuthResult> {
    return apiRequest<AuthResult>(ENDPOINTS.auth.registerOrganizer, {
      method: "POST",
      auth: false,
      body: input,
    });
  },

  /** POST /auth/logout — revoke the refresh session server-side. */
  async logout(refreshToken: string): Promise<void> {
    await apiRequest(ENDPOINTS.auth.logout, {
      method: "POST",
      auth: false,
      body: { refreshToken },
    });
  },

  /** GET /auth/me — current profile (used to validate/refresh a session). */
  me(): Promise<{ user: BackendUser }> {
    return apiRequest<{ user: BackendUser }>(ENDPOINTS.auth.me, { method: "GET" });
  },

  /**
   * GET /tenants — the workspaces the user is a member of, each with the
   * member's role. This is how the console resolves an organizer's active
   * workspace and RBAC role after login.
   *
   * Accepts an explicit token so it can run mid-login, before the session is
   * committed to the store.
   */
  listMyTenants(accessToken?: string): Promise<TenantListItem[]> {
    return apiRequest<TenantListItem[]>(ENDPOINTS.tenants.list, {
      method: "GET",
      token: accessToken,
      query: { limit: 50, isActive: true },
    });
  },
};
