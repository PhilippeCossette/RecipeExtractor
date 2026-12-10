import { apiFetch } from "./apiFetch";

/**
 * Call the recipe API with the session cookie. Returns the JSON body (or null for 204).
 * Throws an Error with a message to show on 4xx/5xx or when the server can't be reached (see apiFetch).
 */
export async function apiRequest<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await apiFetch(path, {
    method: init.method ?? "GET",
    headers: init.body === undefined ? undefined : { "Content-Type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  if (res.status === 204) return null as T;
  return (await res.json().catch(() => null)) as T;
}
