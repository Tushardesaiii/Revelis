// Normalized API error surface shared by the network layer and the UI.
// Backend errors arrive as { success:false, error:{ code, message, details } }
// with an HTTP status (see backend README §14); we map them into a single
// ApiError shape so screens can branch on `code` and show friendly copy.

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
    this.name = "ApiError";
    this.code = code;
    this.details = details;
    this.status = status;
  }
}

// Backend error codes (README §14) plus client-only codes mapped to copy that
// is safe to show end users. Falls back to the server message when unknown.
const FRIENDLY_BY_CODE: Record<string, string> = {
  VALIDATION_ERROR: "Please check the details you entered and try again.",
  BAD_REQUEST: "Something about that request was invalid.",
  UNAUTHORIZED: "Invalid email or password.",
  FORBIDDEN: "You don't have permission to do that.",
  NOT_FOUND: "We couldn't find what you were looking for.",
  CONFLICT: "That action conflicts with the current state. Please refresh and try again.",
  STALE_REQUEST: "This information just changed. Please refresh and try again.",
  RATE_LIMITED: "Too many attempts. Please wait a moment and try again.",
  DATABASE_ERROR: "We're having trouble right now. Please try again shortly.",
  INTERNAL_SERVER_ERROR: "Something went wrong on our end. Please try again.",
  NETWORK_ERROR: "Can't reach the server. Check your connection and try again.",
  TIMEOUT: "The request took too long. Please try again.",
  NO_WORKSPACE: "This account isn't linked to an organizer workspace yet.",
};

// Pull human-readable field errors out of a backend validation payload.
// Handles Zod's flatten() shape ({ fieldErrors, formErrors }) and the
// array-of-issues shape ([{ path, message }]).
function extractFieldErrors(details: unknown): string | null {
  if (!details || typeof details !== "object") return null;

  const fieldErrors = (details as { fieldErrors?: Record<string, unknown> }).fieldErrors;
  if (fieldErrors && typeof fieldErrors === "object") {
    const parts: string[] = [];
    for (const [field, msgs] of Object.entries(fieldErrors)) {
      const msg = Array.isArray(msgs) ? msgs[0] : msgs;
      if (msg) parts.push(`${field}: ${msg}`);
    }
    if (parts.length) return parts.join(" · ");
  }

  if (Array.isArray(details)) {
    const parts = details
      .map((d) => (d && typeof d === "object" ? (d as { message?: string }).message : null))
      .filter((m): m is string => !!m);
    if (parts.length) return parts.join(" · ");
  }

  return null;
}

export function friendlyMessage(err: unknown): string {
  if (err instanceof ApiError) {
    // For validation failures, surface the specific field(s) at fault.
    if (err.code === "VALIDATION_ERROR" || err.code === "BAD_REQUEST") {
      const fields = extractFieldErrors(err.details);
      if (fields) return fields;
    }
    return FRIENDLY_BY_CODE[err.code] ?? err.message ?? "Something went wrong.";
  }
  if (err instanceof Error) return err.message;
  return "Something went wrong.";
}

export function mapStatusToCode(status: number): string {
  switch (status) {
    case 400:
      return "BAD_REQUEST";
    case 401:
      return "UNAUTHORIZED";
    case 403:
      return "FORBIDDEN";
    case 404:
      return "NOT_FOUND";
    case 409:
      return "CONFLICT";
    case 429:
      return "RATE_LIMITED";
    case 503:
      return "DATABASE_ERROR";
    default:
      return status >= 500 ? "INTERNAL_SERVER_ERROR" : "BAD_REQUEST";
  }
}
