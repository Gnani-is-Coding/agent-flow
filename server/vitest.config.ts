import { existsSync } from "node:fs"
import { defineConfig } from "vitest/config"

if (existsSync(".env.local")) process.loadEnvFile(".env.local")

export default defineConfig({
    test: {
        env: {
            ENV: "test",
            REDIS_URL: "",
            CREDENTIAL_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64"),
            DISCORD_CLIENT_ID: "test-client-id",
            DISCORD_CLIENT_SECRET: "test-client-secret",
            DISCORD_REDIRECT_URI: "http://localhost:3000/api/v1/integrations/discord/callback",
        },
        fileParallelism: false,
        coverage: { reporter: ["text"], include: ["src/**/*.ts"], exclude: ["src/generated/**", "src/scripts/**", "src/toys/**", "src/index.ts"] },
    },
})
