import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Configuration Vite compatible Tauri 2 (port fixe, pas d'effacement des logs Rust).
export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: "127.0.0.1",
  },
  envPrefix: ["VITE_", "TAURI_ENV_*"],
  build: {
    target: "es2022",
    outDir: "dist",
  },
});
