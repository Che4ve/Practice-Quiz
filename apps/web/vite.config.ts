import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const DEV_API_TARGET = process.env.VITE_DEV_API_TARGET ?? "http://localhost:3000";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@quiz/shared": fileURLToPath(new URL("../../packages/shared/src/index.ts", import.meta.url)),
    },
  },
  server: {
    proxy: {
      "/auth": { target: DEV_API_TARGET, changeOrigin: true },
      "/quizzes": { target: DEV_API_TARGET, changeOrigin: true },
      "/socket.io": { target: DEV_API_TARGET, changeOrigin: true, ws: true },
    },
  },
});
