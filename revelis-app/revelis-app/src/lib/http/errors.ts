// Normalized API error surface shared by the network layer and services.
// Backend errors arrive as { success:false, error:{ code, message, details } }
// with an HTTP status; we map them into a single ApiError shape so screens can
// branch on `code` and show user-friendly copy via `friendlyMessage`.

export interface ApiErrorShape {
  code: string;
  message: string;
  details?: unknown;
  status: number;
}

export class ApiError extends Error {
  readonly code: string;
  readonly details?: unknown;
  readonly status: number;

  constructor({ code, message, details, status }: ApiErrorShape) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.details = details;
    this.status = status;
  }
}

// Maps backend error codes (README §14) plus client-only codes to copy that is
// safe to show end users. Falls back to the server message when unknown.
const FRIENDLY_BY_CODE: Record<string, string> = {
  VALIDATION_ERROR: 'Please check the details you entered and try again.',
  BAD_REQUEST: 'Something about that request was invalid.',
  UNAUTHORIZED: 'Your session has expired. Please sign in again.',
  FORBIDDEN: "You don't have permission to do that.",
  NOT_FOUND: "We couldn't find what you were looking for.",
  CONFLICT: 'That action conflicts with the current state. Please refresh and try again.',
  STALE_REQUEST: 'This information just changed. Please refresh and try again.',
  RATE_LIMITED: 'Too many requests. Please wait a moment and try again.',
  DATABASE_ERROR: "We're having trouble right now. Please try again shortly.",
  INTERNAL_SERVER_ERROR: 'Something went wrong on our end. Please try again.',
  NETWORK_ERROR: 'No internet connection. Please check your network and try again.',
  TIMEOUT: 'The request took too long. Please try again.',
  CANCELLED: 'The request was cancelled.',
  NOT_IMPLEMENTED: 'This feature is not available yet.',
};

export function friendlyMessage(err: unknown): string {
  if (err instanceof ApiError) {
    return FRIENDLY_BY_CODE[err.code] ?? err.message ?? 'Something went wrong.';
  }
  if (err instanceof Error) return err.message;
  return 'Something went wrong.';
}

// Codes worth retrying with backoff (README §14 "Retryable?" column + transport).
export const RETRYABLE_CODES = new Set([
  'RATE_LIMITED',
  'DATABASE_ERROR',
  'INTERNAL_SERVER_ERROR',
  'NETWORK_ERROR',
  'TIMEOUT',
]);

export function isRetryable(err: unknown): boolean {
  return err instanceof ApiError && RETRYABLE_CODES.has(err.code);
}

export function mapStatusToCode(status: number): string {
  switch (status) {
    case 400:
      return 'BAD_REQUEST';
    case 401:
      return 'UNAUTHORIZED';
    case 403:
      return 'FORBIDDEN';
    case 404:
      return 'NOT_FOUND';
    case 409:
      return 'CONFLICT';
    case 429:
      return 'RATE_LIMITED';
    case 503:
      return 'DATABASE_ERROR';
    default:
      return status >= 500 ? 'INTERNAL_SERVER_ERROR' : 'BAD_REQUEST';
  }
}
