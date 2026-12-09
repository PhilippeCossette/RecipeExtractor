import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { nitro } from "nitro/vite";
import viteReact from "@vitejs/plugin-react";

export default defineConfig({
  server: {
    port: 3001,
    host: true,
    allowedHosts: [".devtunnels.ms"],
    proxy: {
      // Better Auth: keep the path as-is (backend expects /api/auth/...)
      "/api/auth": {
        target: "http://localhost:3000",
        changeOrigin: true,
      },
      // Other API calls: /api/extract -> /extract on the backend
      "/api": {
        target: "http://localhost:3000",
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
    nitro(), // packages the app for hosting (Vercel detects it and builds for itself)
    viteReact(), // react's vite plugin must come after start's vite plugin
  ],
});
