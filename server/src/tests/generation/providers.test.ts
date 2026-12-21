import { afterEach, describe, expect, it, vi } from "vitest"
import { env } from "../../config/env.js"
import { PROVIDERS, type Provider } from "../../services/generation/providers.js"

const providerFor = (source: string): Provider => {
    const provider = PROVIDERS.find((candidate) => candidate.source === source)
    if (!provider) throw new Error(`no ${source} provider`)
    return provider
}

function replyWith(status: number, body: unknown) {
    const fetchMock = vi.fn(async () => new Response(typeof body === "string" ? body : JSON.stringify(body), { status }))
    vi.stubGlobal("fetch", fetchMock)
    return fetchMock
}

const sentRequest = (fetchMock: ReturnType<typeof replyWith>): { url: string; init: RequestInit; body: Record<string, unknown> } => {
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    return { url, init, body: JSON.parse(String(init.body)) }
}

afterEach(() => vi.unstubAllGlobals())

describe("OpenRouter provider", () => {
    const openRouter = providerFor("openrouter")

    it("sends system + user messages with the key and returns the reply text", async () => {
        const fetchMock = replyWith(200, { choices: [{ message: { content: '{"nodes":[]}' } }] })

        expect(await openRouter.complete("system rules", "user prompt")).toBe('{"nodes":[]}')

        const { url, init, body } = sentRequest(fetchMock)
        expect(url).toBe("https://openrouter.ai/api/v1/chat/completions")
        expect((init.headers as Record<string, string>).Authorization).toBe(`Bearer ${env.OPENROUTER_API_KEY}`)
        expect(body.messages).toEqual([
            { role: "system", content: "system rules" },
            { role: "user", content: "user prompt" },
        ])
    })

    it("turns an error reply into a 502 naming the host and status", async () => {
        replyWith(429, "rate limited")
        await expect(openRouter.complete("s", "u")).rejects.toMatchObject({ status: 502, message: expect.stringContaining("openrouter.ai responded 429") })
    })

    it("cuts a long error body so logs stay short", async () => {
        replyWith(500, "x".repeat(5000))
        const error = await openRouter.complete("s", "u").catch((e: unknown) => e as Error)
        expect(error.message.length).toBeLessThan(300)
    })

    it("rejects a reply without choices instead of returning garbage", async () => {
        replyWith(200, { choices: [] })
        await expect(openRouter.complete("s", "u")).rejects.toThrow()
    })
})

describe("Gemini provider", () => {
    const gemini = providerFor("gemini")

    it("sends the key in its header, asks for JSON, and joins the reply parts", async () => {
        const fetchMock = replyWith(200, { candidates: [{ content: { parts: [{ text: '{"nodes":' }, { text: "[]}" }] } }] })

        expect(await gemini.complete("system rules", "user prompt")).toBe('{"nodes":[]}')

        const { url, init, body } = sentRequest(fetchMock)
        expect(url).toMatch(/^https:\/\/generativelanguage\.googleapis\.com\/v1beta\/models\/[^/]+:generateContent$/)
        expect(url).not.toContain("models/models/")
        expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe(env.GEMINI_API_KEY ?? "")
        expect(body).toMatchObject({ generationConfig: { responseMimeType: "application/json" } })
    })

    it("turns an error reply into a 502", async () => {
        replyWith(403, "bad key")
        await expect(gemini.complete("s", "u")).rejects.toMatchObject({ status: 502 })
    })

    it("rejects a reply without candidates", async () => {
        replyWith(200, { candidates: [] })
        await expect(gemini.complete("s", "u")).rejects.toThrow()
    })
})
