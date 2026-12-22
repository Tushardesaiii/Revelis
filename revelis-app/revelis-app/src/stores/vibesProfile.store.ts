import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { asyncJSONStorage } from '@/lib/storage/persistStorage';
import { vibesService } from '@/services';

/**
 * Gates the Vibes tab the first time. The user is already phone-verified at app
 * login, so there is NO extra OTP here — only a one-time consent ("agree") and
 * the 5-step vibe onboarding.
 *
 * Consent is once per ACCOUNT, for good. The server owns that fact
 * (`vibe_profiles.consented_at` / `onboarded_at`); AsyncStorage is only a local
 * cache so a returning user lands straight in the tab without waiting on a
 * round trip. Because the server is the source of truth, the agreement survives
 * logout, reinstall and a switch to a new device — while a *different* account
 * signing in on this device still gets asked, since the cache is dropped at
 * logout and re-derived from that account's own profile.
 */
interface VibesProfileState {
  onboarded: boolean;
  /** One-time consent to Vibes social planning ("I Agree & Continue"). */
  consented: boolean;
  /** One-time acceptance of the Vibes Terms & Conditions. Gates the tab once. */
  termsAccepted: boolean;
  /** Selected vibe tags per dimension (music, events, crowd, energy, scenes). */
  tags: Record<string, string[]>;
  /** True once the persisted state has been rehydrated from AsyncStorage. */
  hasHydrated: boolean;
  /**
   * True once this app session has reconciled with the server (or tried and
   * failed). The gates must NOT decide anything before this flips, or a user
   * who agreed on another device gets the sheet flashed at them while their
   * profile is still in flight.
   */
  serverChecked: boolean;
}

interface VibesProfileActions {
  setOnboarded: (tags: Record<string, string[]>) => void;
  setConsented: () => void;
  /** Persist that the user agreed to the Vibes Terms & Conditions. */
  setTermsAccepted: () => void;
  setHasHydrated: (value: boolean) => void;
  /** Reconcile the local cache with this account's server-side vibe profile. */
  syncFromServer: () => Promise<void>;
  /** Drop the cached flags at logout so the next account is judged on its own. */
  reset: () => void;
}

const initialState: VibesProfileState = {
  onboarded: false,
  consented: false,
  termsAccepted: false,
  tags: {},
  hasHydrated: false,
  serverChecked: false,
};

export const useVibesProfileStore = create<VibesProfileState & VibesProfileActions>()(
  persist(
    (set, get) => ({
      ...initialState,

      setOnboarded: (tags) => {
        set({ onboarded: true, tags });
        // Best-effort: a failed write is repaired by the next syncFromServer,
        // which pushes any local-only acceptance back up.
        void vibesService.updateProfile({ onboarded: true, tags }).catch(() => {});
      },
      setConsented: () => {
        set({ consented: true });
        void vibesService.updateProfile({ consented: true }).catch(() => {});
      },
      // Terms acceptance also implies social-planning consent.
      setTermsAccepted: () => {
        set({ termsAccepted: true, consented: true });
        void vibesService.updateProfile({ consented: true }).catch(() => {});
      },
      setHasHydrated: (value) => set({ hasHydrated: value }),

      syncFromServer: async () => {
        try {
          const remote = await vibesService.getProfile();
          const local = get();

          // The server is authoritative for "has this account ever agreed?", so
          // remote consent unlocks the tab on a device that has never seen it.
          if (remote.consented) set({ consented: true, termsAccepted: true });
          if (remote.onboarded) {
            set({ onboarded: true, tags: Object.keys(remote.tags ?? {}).length ? remote.tags : local.tags });
          }

          // Repair the other direction: an acceptance that was made offline (or
          // whose PATCH failed) exists only on this device. Push it up now so it
          // survives the next reinstall.
          const needsPush =
            (local.consented && !remote.consented) || (local.onboarded && !remote.onboarded);
          if (needsPush) {
            void vibesService
              .updateProfile({
                consented: local.consented || undefined,
                onboarded: local.onboarded || undefined,
                tags: local.onboarded ? local.tags : undefined,
              })
              .catch(() => {});
          }
        } catch {
          // Offline or the call failed — fall back to whatever the local cache
          // says. Worst case a first-time user on a fresh device sees the sheet
          // once more; agreeing again is harmless and idempotent server-side.
        } finally {
          set({ serverChecked: true });
        }
      },

      reset: () => set({ ...initialState, hasHydrated: true }),
    }),
    {
      name: 'revelis:vibesProfile',
      storage: asyncJSONStorage(),
      // Persist only the durable consent/onboarding flags; `hasHydrated` and
      // `serverChecked` are runtime-only signals and must not be written back.
      partialize: (state) => ({
        onboarded: state.onboarded,
        consented: state.consented,
        termsAccepted: state.termsAccepted,
        tags: state.tags,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);
