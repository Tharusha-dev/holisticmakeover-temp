import { defineConfig } from "@playwright/test";

/** Only the live suite's cleanup task (scripts/e2e-live-cleanup.sh); no browser, no server. */
export default defineConfig({ testDir: "./e2e-live", testMatch: /cleanup\.task\.ts$/, reporter: "list", timeout: 10 * 60_000 });
