import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import path from "node:path"
import { defineConfig } from "vite"

// In dev, /api (including the room WebSocket) goes to `wrangler dev`.
// `host: true` lets phones on the same Wi-Fi reach the dev server.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  server: {
    host: true,
    proxy: { "/api": { target: "http://localhost:8787", ws: true } },
  },
})
