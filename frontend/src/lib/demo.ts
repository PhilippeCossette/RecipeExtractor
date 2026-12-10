import { apiFetch, errorFromResponse } from "@/api/apiFetch";

/** "Try the demo" accounts have a made-up address on this domain (backend services/demo/demoEmail.js). */
const DEMO_EMAIL_DOMAIN = "demo.recipe-extractor.invalid";

export const isDemoEmail = (email: string | null | undefined) =>
  typeof email === "string" && email.toLowerCase().endsWith(`@${DEMO_EMAIL_DOMAIN}`);

/** POST /demo: the API makes a throwaway account filled with sample recipes and signs this browser in. */
export async function startDemo(): Promise<void> {
  const res = await apiFetch("/demo", { method: "POST" });
  if (!res.ok) throw errorFromResponse(res.status, await res.json().catch(() => null));
}
