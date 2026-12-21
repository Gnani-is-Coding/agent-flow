import { defineConfig, devices } from "@playwright/test";

const CLIENT_PORT = 3100;
const SERVER_PORT = 3110;
const CLIENT_URL = `http://localhost:${CLIENT_PORT}`;
const SERVER_URL = `http://localhost:${SERVER_PORT}`;

// its own server and client on other ports, so the dev servers on 3000/3010 are never touched
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  retries: 0,
  globalTeardown: "./e2e/teardown.ts",
  use: { baseURL: CLIENT_URL, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: devices["Desktop Chrome"] }],
  webServer: [
    {
      command: "npx tsx --env-file=.env.local src/index.ts",
      cwd: "../server",
      url: `${SERVER_URL}/api/health-check`,
      timeout: 60_000,
      // empty AI keys force the deterministic rule-based generator; no Redis keeps runs in this process
      env: { PORT: String(SERVER_PORT), ALLOWED_ORIGINS: CLIENT_URL, REDIS_URL: "", OPENROUTER_API_KEY: "", GEMINI_API_KEY: "" },
    },
    {
      command: `npx next build && npx next start -p ${CLIENT_PORT}`,
      url: CLIENT_URL,
      timeout: 300_000,
      env: { NEXT_DIST_DIR: ".next-e2e", API_URL: SERVER_URL, NEXT_PUBLIC_SOCKET_URL: SERVER_URL },
    },
  ],
});
