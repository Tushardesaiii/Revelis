import React, { createContext, useContext, useMemo, useReducer } from 'react';

/**
 * Staff onboarding / session store.
 *
 * Mirrors the consumer `revelis-app` auth flow (sign in → land in the app) but
 * deliberately drops the consumer-only steps (vibe, questionnaire, social
 * linking, profile + city capture). Staff sign in with email + password or a
 * mobile-number OTP, then go straight to the gate-ops tabs. Kept as a React
 * context reducer to match the existing `ground-store` pattern — no extra deps.
 */

export type AuthMethod = 'phone' | 'email';

interface State {
  isAuthenticated: boolean;
  onboarded: boolean;
  authMethod: AuthMethod | null;
  phone: string | null;
  email: string | null;
}

type Action =
  | { type: 'AUTHENTICATE'; method: AuthMethod; identifier: string }
  | { type: 'COMPLETE' }
  | { type: 'LOGOUT' };

const INITIAL: State = {
  isAuthenticated: false,
  onboarded: false,
  authMethod: null,
  phone: null,
  email: null,
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'AUTHENTICATE':
      return {
        ...state,
        isAuthenticated: true,
        authMethod: action.method,
        phone: action.method === 'phone' ? action.identifier : state.phone,
        email: action.method === 'email' ? action.identifier : state.email,
      };
    case 'COMPLETE':
      return { ...state, onboarded: true };
    case 'LOGOUT':
      return { ...INITIAL };
    default:
      return state;
  }
}

interface Store extends State {
  /** Mock OTP bypass code — accept this 6-digit, surface it in the UI. */
  otpBypass: string;
  authenticate: (method: AuthMethod, identifier: string) => void;
  completeOnboarding: () => void;
  logout: () => void;
}

const OTP_BYPASS = '123456';

const Ctx = createContext<Store | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, INITIAL);

  const value = useMemo<Store>(
    () => ({
      ...state,
      otpBypass: OTP_BYPASS,
      authenticate: (method, identifier) => dispatch({ type: 'AUTHENTICATE', method, identifier }),
      completeOnboarding: () => dispatch({ type: 'COMPLETE' }),
      logout: () => dispatch({ type: 'LOGOUT' }),
    }),
    [state],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession(): Store {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useSession must be used within SessionProvider');
  return ctx;
}
