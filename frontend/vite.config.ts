import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { nitro } from "nitro/vite";
import viteReact from "@vitejs/plugin-react";

/** The backend when running locally (npm run dev in backend/). LOCAL_API_URL points a local build elsewhere. */
const LOCAL_API = process.env.LOCAL_API_URL ?? "http://localhost:3000";

/**
 * The built app calls /api on its own address. On Vercel, vercel.json forwards that to the backend;
 * a local production build (node .output/server/index.mjs) forwards it here instead, like the dev proxy.
 */
const localApiProxy = process.env.VERCEL
  ? {}
  : {
      routeRules: {
        "/api/auth/**": { proxy: `${LOCAL_API}/api/auth/**` }, // Better Auth keeps its /api prefix
        "/api/**": { proxy: `${LOCAL_API}/**` }, // the rest drops it: /api/recipes -> /recipes
      },
    };

export default defineConfig({
  server: {
    port: 3001,
    host: true,
    allowedHosts: [".devtunnels.ms"],
    proxy: {
      // Better Auth: keep the path as-is (backend expects /api/auth/...)
      "/api/auth": {
        target: LOCAL_API,
        changeOrigin: true,
      },
      // Other API calls: /api/extract -> /extract on the backend
      "/api": {
        target: LOCAL_API,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) }, // "@/components/ui/button" (shadcn)
  },
  plugins: [
    tailwindcss(),
    tanstackStart(),
    nitro(localApiProxy), // packages the app for hosting (Vercel detects it and builds for itself)
    viteReact(), // react's vite plugin must come after start's vite plugin
  ],
});
