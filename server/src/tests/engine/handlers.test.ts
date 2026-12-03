import { afterEach, describe, expect, it, vi } from "vitest"
import { NODE_KINDS } from "@agentflow/shared"
import { MAX_DELAY_SECONDS, handlers } from "../../engine/handlers.js"

describe("mock handlers", () => {
    afterEach(() => vi.useRealTimers())

    it("has a handler for every node kind", () => {
        for (const kind of NODE_KINDS) expect(handlers[kind]).toBeTypeOf("function")
    })

    it("discordMessage reports the message as sent", async () => {
        const output = await handlers.discordMessage({ webhookUrl: "https://x", message: "hi" }, null)
        expect(output).toEqual({ sent: true, message: "hi" })
    })

    it("trigger passes its input through", async () => {
        expect(await handlers.manualTrigger({}, { a: 1 })).toEqual({ payload: { a: 1 } })
    })

    it("delay waits, capped at the max", async () => {
        vi.useFakeTimers()
        let done = false
        const run = handlers.delay({ seconds: 999 }, null).then(() => { done = true })

        await vi.advanceTimersByTimeAsync(MAX_DELAY_SECONDS * 1000 - 1)
        expect(done).toBe(false)
        await vi.advanceTimersByTimeAsync(1)
        await run
        expect(done).toBe(true)
    })
})
