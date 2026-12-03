import type { ConfigValue, NodeKind } from "@agentflow/shared"
import type { Prisma } from "../generated/prisma/client.js"

export const MAX_DELAY_SECONDS = 30

export type NodeOutput = Prisma.JsonObject
export type NodeHandler = (config: Record<string, ConfigValue>, input: Prisma.JsonValue) => Promise<NodeOutput>

const passThrough: NodeHandler = async (_config, input) => ({ payload: input })

// ponytail: fake handlers until real integrations land in M9/M13
export const handlers: Record<NodeKind, NodeHandler> = {
    manualTrigger: passThrough,
    webhookTrigger: passThrough,
    scheduleTrigger: passThrough,
    discordMessage: async ({ message }) => ({ sent: true, message }),
    httpRequest: async ({ url, method = "GET" }) => ({ status: 200, url, method, body: { mock: true } }),
    llmPrompt: async ({ prompt }) => ({ text: `Mock reply to: ${prompt}` }),
    // never eval the user's expression string; real evaluation needs a sandbox
    condition: async ({ expression }) => ({ passed: true, expression }),
    delay: async ({ seconds }) => {
        const waitSeconds = Math.min(Number(seconds) || 0, MAX_DELAY_SECONDS)
        await new Promise((resolve) => setTimeout(resolve, waitSeconds * 1000))
        return { waitedSeconds: waitSeconds }
    },
}
