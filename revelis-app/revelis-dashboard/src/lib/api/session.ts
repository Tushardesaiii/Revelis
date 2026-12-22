// Session bridge — decouples the HTTP client from the auth store.
//
// The client needs three things from the session at request time: the current
// access/refresh tokens, the active tenant slug (for `x-tenant-slug` on scoped
// calls), and a place to push rotated tokens / signal a hard logout. Wiring the
// client straight to the Zustand store would create an import cycle
// (store → service → client → store), so the store registers callbacks here
// and the client only depends on this dependency-free module.

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
}

interface SessionBridge {
  getTokens: () => SessionTokens | null;
  getTenantSlug: () => string | null;
  onTokensRefreshed: (tokens: SessionTokens) => void;
  onUnauthorized: () => void;
}

const bridge: SessionBridge = {
  getTokens: () => null,
  getTenantSlug: () => null,
  onTokensRefreshed: () => {},
  onUnauthorized: () => {},
};

/** Called once by the auth store to wire live session access into the client. */
export function configureSessionBridge(config: Partial<SessionBridge>): void {
  Object.assign(bridge, config);
}

export const sessionBridge: Readonly<SessionBridge> = bridge;
