import { defineConfig, mergeConfig } from "vitest/config";
import viteConfig from "./vite.config";

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: "jsdom",
      setupFiles: ["./src/test/setup.ts"],
      // e2e/ is Playwright, run against the built site with npm run test:e2e.
      include: ["src/**/*.test.{ts,tsx}"],
    },
  }),
);
