import { afterEach, describe, expect, it, vi } from "vitest"
import { NODE_KINDS } from "@agentflow/shared"
import { MAX_DELAY_SECONDS, handlers, integrationError } from "../../engine/handlers.js"
import { HttpError } from "../../helpers/errorHelpers.js"
import { classifyError } from "../../engine/agents/recoveryAgent.js"
import { DISCORD_MAX_MESSAGE_LENGTH } from "../../integrations/discord.js"
import { integration } from "../../services/integration.service.js"

const CONTEXT = { userId: "u1" }

describe("handlers", () => {
    afterEach(() => vi.useRealTimers())

    it("has a handler for every node kind", () => {
        for (const kind of NODE_KINDS) expect(handlers[kind]).toBeTypeOf("function")
    })


    it("trigger passes its input through", async () => {
        expect(await handlers.manualTrigger({}, { a: 1 }, CONTEXT)).toEqual({ payload: { a: 1 } })
    })

    it("delay waits, capped at the max", async () => {
        vi.useFakeTimers()
        let done = false
        const run = handlers.delay({ seconds: 999 }, null, CONTEXT).then(() => { done = true })

        await vi.advanceTimersByTimeAsync(MAX_DELAY_SECONDS * 1000 - 1)
        expect(done).toBe(false)
        await vi.advanceTimersByTimeAsync(1)
        await run
        expect(done).toBe(true)
    })
})

describe("discordMessage", () => {
    afterEach(() => {
        vi.restoreAllMocks()
        vi.unstubAllGlobals()
    })

    function connectedTo(webhookUrl: string) {
        vi.spyOn(integration, "getConnection").mockResolvedValue({ accessToken: "a", webhookUrl })
        const fetchMock = vi.fn(async () => new Response(null, { status: 204 }))
        vi.stubGlobal("fetch", fetchMock)
        return fetchMock
    }

    it("posts the message to the user's own Discord webhook", async () => {
        const fetchMock = connectedTo("https://discord.com/api/webhooks/1/t")
        expect(await handlers.discordMessage({ message: "hi" }, null, CONTEXT)).toEqual({ sent: true, message: "hi" })
        expect(integration.getConnection).toHaveBeenCalledWith("u1", "discord")
        expect(fetchMock).toHaveBeenCalledWith("https://discord.com/api/webhooks/1/t", expect.objectContaining({ method: "POST" }))
    })

    it("cuts long messages to Discord's limit", async () => {
        connectedTo("https://discord.com/api/webhooks/1/t")
        const output = await handlers.discordMessage({ message: "x".repeat(5000) }, null, CONTEXT)
        expect(String(output.message)).toHaveLength(DISCORD_MAX_MESSAGE_LENGTH)
    })

    it("fails as INTEGRATION_NOT_CONNECTED when Discord isn't connected", async () => {
        vi.spyOn(integration, "getConnection").mockRejectedValue(new HttpError(409, "Discord isn't connected"))
        await expect(handlers.discordMessage({ message: "hi" }, null, CONTEXT)).rejects.toMatchObject({
            kind: "INTEGRATION_NOT_CONNECTED",
            message: "Discord isn't connected",
        })
    })
})

describe("discordMessage with a revoked webhook", () => {
    afterEach(() => {
        vi.restoreAllMocks()
        vi.unstubAllGlobals()
    })

    it("fails as AUTH_EXPIRED, which is not retried", async () => {
        vi.spyOn(integration, "getConnection").mockResolvedValue({ accessToken: "a", webhookUrl: "https://discord.com/api/webhooks/1/t" })
        vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ message: "Invalid Webhook Token" }), { status: 401 })))
        const error = await handlers.discordMessage({ message: "hi" }, null, CONTEXT).catch((e: unknown) => e)
        expect(classifyError(error)).toBe("AUTH_EXPIRED")
    })
})

describe("integrationError", () => {
    it("turns 409 into INTEGRATION_NOT_CONNECTED", () => {
        expect(classifyError(integrationError(new HttpError(409, "Discord is turned off")))).toBe("INTEGRATION_NOT_CONNECTED")
    })

    it("keeps the message for the timeline", () => {
        expect(integrationError(new HttpError(409, "Discord is turned off"))).toMatchObject({ message: "Discord is turned off" })
    })

    it("leaves rate limits and outages for the normal retry rules", () => {
        expect(classifyError(integrationError(new HttpError(429, "slow down")))).toBe("RATE_LIMIT")
        expect(classifyError(integrationError(new HttpError(502, "down")))).toBe("API_FAILURE")
    })

    it("leaves non-HTTP errors alone", () => {
        const crash = new TypeError("fetch failed")
        expect(integrationError(crash)).toBe(crash)
    })
})
