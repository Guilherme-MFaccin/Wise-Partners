import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  resolve: { alias: { "@shared": path.resolve(__dirname, "./supabase/functions/_shared"), "@": path.resolve(__dirname, "./src") } },
  test: { include: ["tests/unit/**/*.test.ts"], environment: "node" },
});
