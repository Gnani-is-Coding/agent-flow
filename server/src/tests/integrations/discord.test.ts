import { afterEach, describe, expect, it, vi } from "vitest"
import { DISCORD_SCOPE, DISCORD_TOKEN_URL, discord } from "../../integrations/discord.js"

const WEBHOOK_URL = "https://discord.com/api/webhooks/123/secret-token"

const tokenReply = {
    access_token: "access-1",
    refresh_token: "refresh-1",
    expires_in: 604800,
    scope: DISCORD_SCOPE,
    token_type: "Bearer",
    webhook: { url: WEBHOOK_URL, name: "agent-flow", channel_id: "c1", guild_id: "g1", id: "123", token: "secret-token" },
}

function mockFetch(status: number, body: unknown = {}) {
    const fetchMock = vi.fn(async () => new Response(status === 204 ? null : JSON.stringify(body), { status }))
    vi.stubGlobal("fetch", fetchMock)
    return fetchMock
}

afterEach(() => vi.unstubAllGlobals())

describe("discord.authorizeUrl", () => {
    it("points at Discord's consent screen with every param it needs", () => {
        const url = new URL(discord.authorizeUrl("random-state"))
        expect(url.origin + url.pathname).toBe("https://discord.com/oauth2/authorize")
        expect(Object.fromEntries(url.searchParams)).toEqual({
            response_type: "code",
            client_id: "test-client-id",
            scope: "webhook.incoming",
            state: "random-state",
            redirect_uri: "http://localhost:3000/api/v1/integrations/discord/callback",
            prompt: "consent",
        })
    })
})

describe("discord.exchangeCode", () => {
    it("sends code + secret and returns tokens with the webhook", async () => {
        const fetchMock = mockFetch(200, tokenReply)
        const tokens = await discord.exchangeCode("one-time-code")

        const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
        expect(url).toBe(DISCORD_TOKEN_URL)
        const sent = Object.fromEntries(init.body as URLSearchParams)
        expect(sent).toMatchObject({ grant_type: "authorization_code", code: "one-time-code", client_secret: "test-client-secret" })

        expect(tokens).toMatchObject({
            accessToken: "access-1",
            refreshToken: "refresh-1",
            webhookUrl: WEBHOOK_URL,
            details: { webhookName: "agent-flow", channelId: "c1", guildId: "g1" },
        })
        expect(tokens.expiresAt!.getTime()).toBeGreaterThan(Date.now())
    })

    it("fails with 502 when Discord refuses the code", async () => {
        mockFetch(400, { error: "invalid_grant" })
        await expect(discord.exchangeCode("used-code")).rejects.toMatchObject({ status: 502 })
    })

    it("fails with 502 when the reply has no webhook", async () => {
        mockFetch(200, { ...tokenReply, webhook: undefined })
        await expect(discord.exchangeCode("code")).rejects.toMatchObject({ status: 502 })
    })
})

describe("discord.disconnect", () => {
    it("deletes the webhook", async () => {
        const fetchMock = mockFetch(204)
        await discord.disconnect({ webhookUrl: WEBHOOK_URL })
        expect(fetchMock).toHaveBeenCalledWith(WEBHOOK_URL, { method: "DELETE" })
    })

    it("treats an already-deleted webhook as done", async () => {
        mockFetch(404)
        await expect(discord.disconnect({ webhookUrl: WEBHOOK_URL })).resolves.toBeUndefined()
    })

    it("fails when Discord can't delete it", async () => {
        mockFetch(500)
        await expect(discord.disconnect({ webhookUrl: WEBHOOK_URL })).rejects.toMatchObject({ status: 502 })
    })
})
