import { create } from 'zustand';
import type { User } from '@/types';
import { authService, userService } from '@/services';
import { setUnauthorizedHandler } from '@/lib/http/client';
import { resetAccountStores } from '@/stores/resetStores';
import {
  setOnboardedFlag, getOnboardedFlag, setStoredUser,
  setStoredLocation, getStoredLocation,
} from '@/lib/http/tokens';
import {
  requestLocationPermission, detectLocation as detectDeviceLocation,
} from '@/lib/location';

// A freshly provisioned phone-OTP user has no real profile yet (the backend
// seeds `full_name: 'Guest'`). Once they pick a name during onboarding, the
// profile is considered complete — used to decide whether a returning user can
// skip onboarding and go straight to home.
function isProfileOnboarded(user: User | null): boolean {
  if (!user) return false;
  const name = (user.name ?? '').trim();
  return name.length > 0 && name.toLowerCase() !== 'guest';
}

export type Gender = 'male' | 'female' | 'non-binary' | 'undisclosed';

export interface ProfileDetails {
  fullName: string;
  email: string;
  gender: Gender | null;
  dob: string; // ISO yyyy-mm-dd
}

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  /** False until the first restoreSession() settles — gates the app's initial
   *  route so authenticated users land straight on Home (no auth-screen flash). */
  hydrated: boolean;
  error: string | null;
  city: string;
  /** Device GPS coords behind the current city, when detected. Null if the city
   *  was picked manually or never detected. */
  coords: { latitude: number; longitude: number } | null;
  /** Foreground-location permission as last observed by the app. */
  locationPermission: 'unknown' | 'granted' | 'denied';
  interests: string[];
  onboarded: boolean;
  // Onboarding profile enrichment
  profile: ProfileDetails;
  vibeAnswers: Record<string, string>;
  vibeScore: number;
}

interface AuthActions {
  login: (phone: string) => Promise<{ success: boolean; message: string }>;
  verifyOtp: (phone: string, otp: string) => Promise<void>;
  logout: () => Promise<void>;
  restoreSession: () => Promise<void>;
  setCity: (city: string, coords?: { latitude: number; longitude: number } | null) => void;
  /** Request permission (if needed) and auto-detect the city from device GPS.
   *  Updates + persists city/coords on success (unless saveImmediately is false). Never throws. */
  detectLocation: (saveImmediately?: boolean) => Promise<
    | { ok: true; city: string; coords: { latitude: number; longitude: number } }
    | { ok: false; reason: 'denied' | 'unavailable' }
  >;
  setInterests: (interests: string[]) => void;
  setProfileDetails: (details: ProfileDetails) => void;
  setVibeAnswers: (answers: Record<string, string>) => void;
  completeOnboarding: () => void;
  updateProfile: (data: Partial<User>) => Promise<void>;
  /** Commit a freshly-uploaded avatar URL to the live user everywhere at once
   *  (Home header, Profile, Edit) and persist it to disk — independent of the
   *  "Save Changes" button, so a picked photo/preset sticks immediately. */
  setUserAvatar: (avatarUrl: string) => Promise<void>;
  clearError: () => void;
}

// Vibe score model: the answered vibe questions are the whole signal behind the
// matchmaking confidence shown across the app. Each of the 5 questions is worth
// 20, so a fully-answered profile still reaches 100.
const VIBE_ANSWER_POINTS = 20;

function computeVibeScore(vibeAnswers: Record<string, string>): number {
  const answered = Object.keys(vibeAnswers).length;
  return Math.min(100, answered * VIBE_ANSWER_POINTS);
}

export const useAuthStore = create<AuthState & AuthActions>()((set, get) => ({
  user: null,
  token: null,
  isAuthenticated: false,
  isLoading: false,
  hydrated: false,
  error: null,
  city: 'Ahmedabad',
  coords: null,
  locationPermission: 'unknown',
  interests: [],
  onboarded: false,
  profile: { fullName: '', email: '', gender: null, dob: '' },
  vibeAnswers: {},
  vibeScore: 0,

  clearError: () => set({ error: null }),

  login: async (phone) => {
    set({ isLoading: true, error: null });
    try {
      const result = await authService.sendOtp(phone);
      return result;
    } catch (e: any) {
      set({ error: e?.message || 'Failed to send OTP' });
      return { success: false, message: e?.message || 'Failed to send OTP' };
    } finally {
      set({ isLoading: false });
    }
  },

  verifyOtp: async (phone, otp) => {
    set({ isLoading: true, error: null });
    try {
      const { user, token } = await authService.verifyOtp(phone, otp);
      // A returning user (profile already filled, or a previously-persisted
      // onboarding flag) skips onboarding; a brand-new "Guest" goes through it.
      const onboarded = isProfileOnboarded(user) || (await getOnboardedFlag());
      if (onboarded) void setOnboardedFlag(true);
      set({
        user,
        token,
        isAuthenticated: true,
        onboarded,
        city: user.city || get().city,
        // The backend is the source of truth for interests — restore them
        // here too (see restoreSession for why this store can't just persist
        // itself and rely on that).
        interests: user.interests && user.interests.length > 0 ? user.interests : get().interests,
      });
      // Best-effort hydrate from the server profile so a previously-saved avatar
      // (and any other profile fields) is restored the moment a returning user
      // signs back in — even on a fresh install. Non-blocking; failures are
      // tolerated (the verify response already seeded the user).
      void (async () => {
        try {
          const fresh = await userService.getProfile(user.id);
          if (fresh) {
            set((s) => ({ user: s.user ? { ...s.user, ...fresh } : fresh }));
          }
        } catch {
          // offline / transient — keep the verify-seeded user as-is.
        }
      })();
    } catch (e: any) {
      set({ error: e?.message || 'Failed to verify OTP' });
    } finally {
      set({ isLoading: false });
    }
  },

  logout: async () => {
    try {
      await authService.logout();
    } catch (e: any) {
      set({ error: e?.message || 'Failed to logout' });
    }
    // Wipe every trace of the previous account from memory — including the
    // onboarding scratch (interests/profile/socials/vibes) — so the next user to
    // sign in on this device starts completely fresh rather than inheriting stale
    // state. City is a device preference and is intentionally left untouched.
    //
    // The cached Vibes consent goes too, but that does NOT cost the user their
    // one-time agreement: it lives on their server-side vibe profile, so signing
    // back in re-derives it and drops them straight into the tab. Clearing it is
    // what stops a *different* account on this device inheriting it.
    //
    // resetAccountStores() covers Vibes profile plus every other account-scoped
    // store (likes, matches, wallet, tickets, notifications, stories, search).
    resetAccountStores();
    set({
      user: null,
      token: null,
      isAuthenticated: false,
      onboarded: false,
      interests: [],
      profile: { fullName: '', email: '', gender: null, dob: '' },
      vibeAnswers: {},
      vibeScore: 0,
    });
  },

  restoreSession: async () => {
    set({ isLoading: true, error: null });
    try {
      const { user, token } = await authService.getSession();
      // A locally-saved location is the user's explicit device choice — prefer
      // it over the server profile's city so a change made in the app sticks.
      const storedLocation = await getStoredLocation();
      if (storedLocation?.city) {
        set({ city: storedLocation.city, coords: storedLocation.coords ?? null });
      }
      if (user && token) {
        // Skip onboarding only if it was completed before (persisted flag) or
        // the restored profile is already filled in. A session whose onboarding
        // never finished resumes the onboarding flow instead of jumping home.
        const onboarded = (await getOnboardedFlag()) || isProfileOnboarded(user);
        if (onboarded) void setOnboardedFlag(true);
        set({
          user,
          token,
          isAuthenticated: true,
          onboarded,
          // Stored device choice wins; otherwise fall back to the server city.
          city: storedLocation?.city || user.city || get().city,
          // This store lives only in memory — nothing here survives an app
          // close/reopen on its own. `user.interests` (fresh from /auth/me,
          // see auth.api.ts's getSession) is the backend's saved DNA, so
          // restore the top-level `interests` field from it every time a
          // session is restored; otherwise it silently resets to `[]` on
          // every cold launch even though the backend still has it saved.
          interests: user.interests && user.interests.length > 0 ? user.interests : get().interests,
        });
      }
    } catch (e: any) {
      set({ error: e?.message || 'Failed to restore session' });
    } finally {
      // Session restore has settled — the initial route can now resolve.
      set({ isLoading: false, hydrated: true });
    }
  },

  setCity: (city, coords = null) => {
    // Manual pick — clear or set GPS coords and persist the choice so it
    // survives a restart and drives the feed next launch.
    set({ city, coords });
    void setStoredLocation({ city, coords });
  },

  detectLocation: async (saveImmediately = true) => {
    const permission = await requestLocationPermission();
    if (permission !== 'granted') {
      set({ locationPermission: 'denied' });
      return { ok: false, reason: 'denied' as const };
    }
    set({ locationPermission: 'granted' });

    const detected = await detectDeviceLocation();
    if (!detected || !detected.city) {
      return { ok: false, reason: 'unavailable' as const };
    }

    if (saveImmediately) {
      set({ city: detected.city, coords: detected.coords });
      void setStoredLocation({ city: detected.city, coords: detected.coords });
    }
    return { ok: true, city: detected.city, coords: detected.coords };
  },

  setInterests: (interests) => {
    set({ interests });
  },

  setProfileDetails: (details) => {
    set({ profile: details });
    const { user } = get();
    if (user) {
      set({
        user: {
          ...user,
          name: details.fullName || user.name,
          email: details.email || user.email,
        },
      });
    }
  },

  setVibeAnswers: (answers) => {
    set({
      vibeAnswers: answers,
      vibeScore: computeVibeScore(answers),
    });
  },

  completeOnboarding: () => {
    set({ onboarded: true });
    // Persist so the next app launch skips onboarding and goes straight to home.
    void setOnboardedFlag(true);
    // Persist the onboarding profile to the backend (best-effort — never blocks
    // navigation). name/city/interests map to the consumer profile endpoint.
    const { user, profile, interests, city } = get();
    if (user) {
      void get().updateProfile({
        name: profile.fullName || user.name,
        email: profile.email || undefined,
        city,
        interests,
        gender: profile.gender ?? undefined,
        dob: profile.dob || undefined,
      });
    }
  },

  updateProfile: async (data) => {
    const { user } = get();
    if (!user) return;
    set({ isLoading: true, error: null });
    try {
      const updated = await userService.updateProfile(user.id, data);
      // Preserve a just-applied avatar if the profile patch response omits it.
      set((s) => ({ user: { ...updated, avatar: updated.avatar || s.user?.avatar || '' } }));
    } catch (e: any) {
      set({ error: e?.message || 'Failed to update profile' });
    } finally {
      set({ isLoading: false });
    }
  },

  setUserAvatar: async (avatarUrl) => {
    const { user } = get();
    if (!user) return;
    const updated = { ...user, avatar: avatarUrl };
    // Update the live store first so every screen re-renders the new photo at
    // once. The backend already persisted it (POST /consumer/avatar); writing it
    // to the cached user too means it survives an app restart before the next
    // server refetch.
    set({ user: updated });
    try {
      await setStoredUser(updated);
    } catch {
      // Best-effort cache write; the avatar is already saved server-side.
    }
  },
}));

// When the network layer fails to refresh an expired token, drop the session so
// the app routes back to the auth flow. The HTTP client has already cleared
// persisted tokens by the time this fires.
//
// This path must clear exactly as much as an explicit logout: an expired token
// is still an account boundary, and previously it left likes/matches/wallet/
// tickets in memory for whoever signed in next.
setUnauthorizedHandler(() => {
  resetAccountStores();
  useAuthStore.setState({
    user: null,
    token: null,
    isAuthenticated: false,
    onboarded: false,
    error: 'Your session expired. Please sign in again.',
  });
});
