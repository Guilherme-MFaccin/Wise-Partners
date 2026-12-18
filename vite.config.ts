import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

export default defineConfig(() => ({
  server: { host: "::", port: 8080 },
  plugins: [react()],
  resolve: { alias: { "@shared": path.resolve(__dirname, "./supabase/functions/_shared"), "@": path.resolve(__dirname, "./src") } },
  build: { chunkSizeWarningLimit: 1500 },
}));
