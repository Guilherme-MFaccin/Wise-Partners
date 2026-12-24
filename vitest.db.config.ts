import path from "node:path";
import { defineConfig } from "vitest/config";

// O alias serve aos testes que conferem o banco contra a lógica das telas.
export default defineConfig({
  resolve: { alias: { "@shared": path.resolve(__dirname, "./supabase/functions/_shared"), "@": path.resolve(__dirname, "./src") } },
  test: {
    include: ["tests/db/**/*.test.ts"], environment: "node", fileParallelism: false, testTimeout: 30000,
  },
});
