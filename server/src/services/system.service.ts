import type { SystemStatus } from "@agentflow/shared"
import { env } from "../config/env.js"
import { decrypt, encrypt } from "../helpers/crypto.js"
import { PROVIDERS } from "./generation/providers.js"

const PROBE = "agent-flow-key-check"

function encryptionWorks(): boolean {
    try {
        return decrypt(encrypt(PROBE)) === PROBE
    } catch {
        return false
    }
}

// booleans only: never send key values, even partially
function status(): SystemStatus {
    const configured = PROVIDERS.filter((provider) => provider.isConfigured).map((provider) => provider.source)
    return {
        ai: { openrouter: configured.includes("openrouter"), gemini: configured.includes("gemini"), active: configured[0] ?? "rules" },
        encryptionKey: encryptionWorks(),
        queue: env.REDIS_URL ? "redis" : "memory",
        discordApp: Boolean(env.DISCORD_CLIENT_ID && env.DISCORD_CLIENT_SECRET && env.DISCORD_REDIRECT_URI),
    }
}

export const system = { status }
