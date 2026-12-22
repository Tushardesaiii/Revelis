// Real backend implementation of IAuthService.
//
// Auth model (backend): passwordless phone OTP. `send-otp` then `verify-otp`
// with purpose 'signup' both registers a new consumer (auto-provisioned
// server-side) and logs in an existing one, returning a user + token pair.
// Email/password and social OAuth are not used by the consumer app.

import type { User } from '@/types';
import type { IAuthService } from '../types';
import { apiRequest } from '@/lib/http/client';
import {
  setTokens,
  setStoredUser,
  getStoredUser,
  getAccessToken,
  getRefreshToken,
  clearSession,
} from '@/lib/http/tokens';
import { ApiError } from '@/lib/http/errors';
import { mapBackendUser } from './mappers';
import { ENDPOINTS } from '@/lib/http/endpoints';

interface AuthSessionPayload {
  user: any;
  tokens?: { accessToken: string; refreshToken: string };
}

// The verify-otp controller double-wraps its result, so the unwrapped envelope
// `data` is `{ success, message, data: { user, tokens } }`. Login-style flows
// place `tokens` directly on `data`. Handle both.
function extractAuthSession(data: any): AuthSessionPayload | null {
  if (!data) return null;
  if (data.tokens) return data as AuthSessionPayload;
  if (data.data?.tokens) return data.data as AuthSessionPayload;
  return null;
}

export class ApiAuthService implements IAuthService {
  async sendOtp(phone: string): Promise<{ success: boolean; message: string }> {
    const data = await apiRequest<any>(ENDPOINTS.auth.sendOtp, {
      method: 'POST',
      auth: false,
      body: { phoneNumber: phone, purpose: 'signup' },
    });
    return { success: true, message: data?.message ?? 'OTP sent' };
  }

  async verifyOtp(phone: string, otp: string): Promise<{ user: User; token: string }> {
    const data = await apiRequest<any>(ENDPOINTS.auth.verifyOtp, {
      method: 'POST',
      auth: false,
      body: { phoneNumber: phone, purpose: 'signup', code: otp },
    });

    const session = extractAuthSession(data);
    if (!session?.tokens?.accessToken || !session.tokens.refreshToken) {
      throw new ApiError({
        code: 'BAD_REQUEST',
        message: 'Verification did not return a session.',
        status: 400,
      });
    }

    await setTokens({
      accessToken: session.tokens.accessToken,
      refreshToken: session.tokens.refreshToken,
    });
    const user = mapBackendUser(session.user, phone);
    await setStoredUser(user);
    return { user, token: session.tokens.accessToken };
  }

  async getSession(): Promise<{ user: User | null; token: string | null }> {
    const [token, storedUser] = await Promise.all([getAccessToken(), getStoredUser()]);
    if (!token || !storedUser) return { user: null, token: null };

    // Best-effort refresh of the profile; tolerate offline by returning cache.
    // This call sits in the cold-start critical path: restoreSession() awaits it
    // before flipping `hydrated`, which is what dismisses the launch BrandLoader.
    // The client defaults (20s timeout x 3 attempts) would park the user on that
    // loader for ~60s against a cold backend — so cap it at a single short try.
    // Failure is already handled: we fall through to the cached profile below.
    try {
      const me = await apiRequest<any>(ENDPOINTS.auth.me, {
        method: 'GET',
        timeoutMs: 4000,
        retries: 0,
      });
      const fresh = mapBackendUser(me?.user ?? me, storedUser.phone);
      await setStoredUser(fresh);
      return { user: fresh, token };
    } catch {
      return { user: storedUser, token };
    }
  }

  async logout(): Promise<void> {
    try {
      const refreshToken = await getRefreshToken();
      if (refreshToken) {
        await apiRequest(ENDPOINTS.auth.logout, {
          method: 'POST',
          auth: false,
          body: { refreshToken },
        });
      }
    } catch {
      // Best-effort server revocation; always clear locally below.
    }
    await clearSession();
  }

  async deleteAccount(): Promise<void> {
    // Server-side erasure: purges the user's personal data and releases the
    // phone number so a later sign-in starts a brand-new onboarding. Best-effort
    // — even if the call fails we still clear the local session below so the
    // device is signed out.
    try {
      await apiRequest(ENDPOINTS.auth.account, { method: 'DELETE' });
    } finally {
      await clearSession();
    }
  }
}
