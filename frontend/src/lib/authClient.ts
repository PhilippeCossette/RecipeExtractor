import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";

/**
 * Better Auth client for the recipe API (its auth routes live at <API>/api/auth).
 * The session is a cookie set by the API, so every call sends credentials.
 *
 * Browser: use the current site (localhost:3001 or the dev tunnel URL).
 *   Better Auth calls <site>/api/auth/..., and the Vite proxy forwards it to the backend unchanged.
 * Server (SSR): there is no window and no proxy, so call the backend directly
 *   (VITE_BACKEND_URL in production, e.g. https://your-api.onrender.com).
 * Better Auth needs a full URL (http/https), not a relative path like "/api".
 */
const AUTH_BASE_URL =
  typeof window === "undefined"
    ? (import.meta.env.VITE_BACKEND_URL ?? "http://localhost:3000")
    : window.location.origin;

export const authClient = createAuthClient({
  baseURL: AUTH_BASE_URL,
  fetchOptions: { credentials: "include" },
  plugins: [
    // The API adds `role` ("user" | "admin") to users; this types it on session.user.
    inferAdditionalFields({
      user: { role: { type: "string", required: false, input: false } },
    }),
  ],
});

export type Session = typeof authClient.$Infer.Session;

export const isAdmin = (session: Session | null | undefined) =>
  session?.user.role === "admin";
