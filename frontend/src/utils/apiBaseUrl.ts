/**
 * Where the recipe API runs. Override with VITE_API_URL.
 * Default: the backend directly in development; "/api" in a production build, which vercel.json
 * forwards to the backend (so the login cookie stays on the app's own site).
 */
export const API_BASE_URL: string =
  import.meta.env.VITE_API_URL ?? (import.meta.env.PROD ? "/api" : "http://localhost:3000");
