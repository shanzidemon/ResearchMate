import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 150_000,
  use: {
    actionTimeout: 12000,
    navigationTimeout: 20000,
    baseURL:
      "http://127.0.0.1:" + Number(process.env.LOCAL_TEST_APP_PORT || 3000),
    trace: "off",
    screenshot: "off",
    video: "off",
  },
  projects: [
    {
      name: "journey",
      testMatch: "journey.spec.mjs",
      use: { browserName: "chromium", viewport: { width: 390, height: 844 } },
    },
    ...[
      ["chromium-360", "chromium", 360, 800],
      ["webkit-390", "webkit", 390, 844],
      ["chromium-tablet", "chromium", 768, 1024],
      ["firefox-desktop", "firefox", 1366, 850],
      ["chromium-desktop", "chromium", 1440, 900],
    ].map(([name, browserName, width, height]) => ({
      name,
      testMatch: "board.spec.mjs",
      use: { browserName, viewport: { width, height }, hasTouch: width < 1000 },
    })),
  ],
});
