import { API_BASE_URL } from "@/utils/apiBaseUrl";

/** Plain-language message for an HTTP status, when the API didn't send its own. */
function statusMessage(status: number): string {
  if (status === 401) return "You've been signed out. Sign in again to continue.";
  if (status === 403) return "You don't have access to that.";
  if (status === 404) return "We couldn't find that. It may have been deleted.";
  if (status === 413) return "That file is too big.";
  if (status === 429) return "Too many tries in a row. Wait a moment, then try again.";
  if (status === 502 || status === 503 || status === 504) {
    return "The server is waking up or busy. Try again in a minute.";
  }
  if (status >= 500) return "Something went wrong on our side. Try again in a moment.";
  return "Something went wrong. Try again.";
}

/** The message to show for a failed API response: the API's own words when it sent some. */
export function errorFromResponse(status: number, body: unknown): Error {
  const b = body as { error?: unknown; issues?: { message?: unknown }[] } | null;
  // Validation errors: just the messages ("Give your recipe a name"), not the field paths
  const issues = Array.isArray(b?.issues)
    ? [...new Set(b.issues.map((i) => i?.message).filter((m): m is string => typeof m === "string"))]
    : [];
  // 5xx "Internal error" isn't useful to anyone: say it plainly
  const apiError = typeof b?.error === "string" && status < 500 ? b.error : null;
  const error = new Error(issues.join(" ") || apiError || statusMessage(status));
  return Object.assign(error, { status });
}

/**
 * fetch() for the recipe API: sends the session cookie, and turns failures into errors with a message
 * a person can act on (no connection, server asleep, signed out...). Returns the response when it's OK.
 * A cancelled request still throws its AbortError, so callers can tell it apart.
 */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, { credentials: "include", ...init });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    throw new Error(
      navigator.onLine === false
        ? "You're offline. Check your connection and try again."
        : "Can't reach the server. Check your connection, or try again in a minute if the app was asleep.",
    );
  }
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw errorFromResponse(res.status, body);
  }
  return res;
}
