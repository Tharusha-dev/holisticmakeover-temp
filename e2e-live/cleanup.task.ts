import { test } from "@playwright/test";
import { cleanupLive } from "./support/cleanup";

/** Removes data a live run kept (LIVE_KEEP_DATA=1) or left after a crash. Run: scripts/e2e-live-cleanup.sh */
test("remove live test data", async () => {
  await cleanupLive();
});
