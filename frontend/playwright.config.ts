import { defineConfig } from "@playwright/test"
export default defineConfig({
  testDir: "tests",
  workers: 1,
  timeout: 120000,
  expect: { timeout: 20000 },
  use: { baseURL: "http://127.0.0.1:5173", channel: process.env.BROWSER_CHANNEL || "chrome" },
  webServer: [
    {
      command: "node --import tsx tests/browser.ts",
      cwd: "../backend",
      url: "http://127.0.0.1:5057/health/ready",
      timeout: 90000,
    },
    {
      command: "npm run dev -- --host 127.0.0.1 --port 5173 --strictPort",
      env: { AGENTCONNECT_API: "http://127.0.0.1:5057" },
      url: "http://127.0.0.1:5173",
    },
  ],
})
