import { defineConfig } from "vitest/config";

const local = (path: string) => new URL(path, import.meta.url).pathname;

export default defineConfig({
  resolve: {
    alias: {
      // "server-only" throws outside a React Server Components build.
      "server-only": local("./tests/server-only-stub.ts"),
      "@": local("."),
    },
  },
  test: { include: ["tests/**/*.test.ts"] },
});
