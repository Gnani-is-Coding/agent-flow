import type { ConfigValue, NodeKind } from "@agentflow/shared"
import type { Prisma } from "../generated/prisma/client.js"
import { HttpError } from "../helpers/errorHelpers.js"
import { DISCORD_MAX_MESSAGE_LENGTH, discord } from "../integrations/discord.js"
import { integration } from "../services/integration.service.js"
import { AgentError } from "./agents/recoveryAgent.js"

export const MAX_DELAY_SECONDS = 30

export type NodeOutput = Prisma.JsonObject
export interface NodeContext {
    userId: string
}
export type NodeHandler = (config: Record<string, ConfigValue>, input: Prisma.JsonValue, context: NodeContext) => Promise<NodeOutput>

const passThrough: NodeHandler = async (_config, input) => ({ payload: input })

// 409 means not connected or turned off: retrying can't fix it
export function integrationError(e: unknown): unknown {
    if (e instanceof HttpError && e.status === 409) {
        return new AgentError("INTEGRATION_NOT_CONNECTED", e.message)
    }
    return e
}

async function sendDiscordMessage(config: Record<string, ConfigValue>, _input: Prisma.JsonValue, { userId }: NodeContext): Promise<NodeOutput> {
    const message = String(config.message ?? "").slice(0, DISCORD_MAX_MESSAGE_LENGTH)
    try {
        await discord.send(await integration.getConnection(userId, "discord"), message)
    } catch (e: unknown) {
        throw integrationError(e)
    }
    return { sent: true, message }
}

// ponytail: fake handlers until real integrations land
export const handlers: Record<NodeKind, NodeHandler> = {
    manualTrigger: passThrough,
    webhookTrigger: passThrough,
    scheduleTrigger: passThrough,
    discordMessage: sendDiscordMessage,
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
