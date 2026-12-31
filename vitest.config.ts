import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      // Next.js `@/` alias for the web app, so route/middleware tests can
      // import the real modules.
      "@": fileURLToPath(new URL("./apps/web/src", import.meta.url)),
    },
  },
  // Component tests render .tsx with the automatic JSX runtime (React 19 has
  // no global `React`), matching Next.js.
  esbuild: { jsx: "automatic" },
  test: {
    include: ["packages/**/*.test.ts", "apps/**/*.test.ts", "scripts/**/*.test.ts"],
    environment: "node",
    globals: true,
  },
});
