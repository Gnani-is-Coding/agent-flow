import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import request from "supertest"
import app from "../../app.js"
import { prisma } from "../../config/db.js"
import { ACCESS_COOKIE } from "../../helpers/authCookies.js"
import { decrypt } from "../../helpers/crypto.js"
import { INTEGRATIONS_BASE_PATH, INVALID_STATE, OAUTH_STATE_COOKIE } from "../../helpers/oauthState.js"
import { signToken } from "../../helpers/tokens.js"
import { TEST_MESSAGE } from "../../services/integration.service.js"

const EMAIL_PREFIX = `integration-test-${Date.now()}`
const WEBHOOK_URL = "https://discord.com/api/webhooks/123/secret-token"
const DISCORD = `${INTEGRATIONS_BASE_PATH}/discord`

const tokenReply = {
    access_token: "access-1",
    refresh_token: "refresh-1",
    expires_in: 604800,
    scope: "webhook.incoming",
    webhook: { url: WEBHOOK_URL, name: "agent-flow", channel_id: "c1", guild_id: "g1" },
}

let userId = ""
let loginCookie = ""

function mockFetch(status: number, body: unknown = {}) {
    const fetchMock = vi.fn(async () => new Response(status === 204 ? null : JSON.stringify(body), { status }))
    vi.stubGlobal("fetch", fetchMock)
    return fetchMock
}

function cookieValue(setCookies: string[] | string | undefined, name: string): string {
    const all = Array.isArray(setCookies) ? setCookies : [setCookies ?? ""]
    return all.find((cookie) => cookie.startsWith(`${name}=`))?.split(";")[0] ?? ""
}

async function startConnect(): Promise<{ state: string; stateCookie: string }> {
    const res = await request(app).post(`${DISCORD}/start`).set("Cookie", loginCookie)
    expect(res.status).toBe(200)
    const state = new URL(res.body.data.url).searchParams.get("state") ?? ""
    return { state, stateCookie: cookieValue(res.headers["set-cookie"], OAUTH_STATE_COOKIE) }
}

async function connectDiscord(): Promise<void> {
    const { state, stateCookie } = await startConnect()
    mockFetch(200, tokenReply)
    await request(app).get(`${DISCORD}/callback`).query({ code: "code-1", state }).set("Cookie", stateCookie)
}

const INVALID_STATE_REDIRECT = `/integrations?${new URLSearchParams({ error: INVALID_STATE })}`

const savedRow = () => prisma.toolConnection.findUnique({ where: { userId_provider: { userId, provider: "DISCORD" } } })

beforeAll(async () => {
    const user = await prisma.user.create({ data: { name: "owner", email: `${EMAIL_PREFIX}@example.com`, passwordHash: "x" } })
    userId = user.id
    loginCookie = `${ACCESS_COOKIE}=${signToken(user, "access")}`
})

afterEach(async () => {
    vi.unstubAllGlobals()
    await prisma.toolConnection.deleteMany({ where: { userId } })
})

afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: EMAIL_PREFIX } } })
})

describe("GET /integrations", () => {
    it("needs login", async () => {
        expect((await request(app).get(INTEGRATIONS_BASE_PATH)).status).toBe(401)
    })

    it("lists Discord as not connected at first", async () => {
        const res = await request(app).get(INTEGRATIONS_BASE_PATH).set("Cookie", loginCookie)
        expect(res.body.data).toEqual([expect.objectContaining({ provider: "discord", connected: false, enabled: false })])
    })

    it("never sends tokens or the webhook URL to the browser", async () => {
        await connectDiscord()
        const res = await request(app).get(INTEGRATIONS_BASE_PATH).set("Cookie", loginCookie)
        expect(res.body.data[0]).toMatchObject({ connected: true, enabled: true, details: { channelId: "c1" } })
        expect(JSON.stringify(res.body)).not.toMatch(/secret-token|access-1|refresh-1/)
    })
})

describe("connect flow", () => {
    it("start returns Discord's consent url and sets a lax state cookie", async () => {
        const res = await request(app).post(`${DISCORD}/start`).set("Cookie", loginCookie)
        expect(new URL(res.body.data.url).searchParams.get("state")).toHaveLength(43)
        const setCookie = String(res.headers["set-cookie"])
        expect(setCookie).toMatch(/oauthState=.*HttpOnly/)
        expect(setCookie).toMatch(/SameSite=Lax/)
    })

    it("rejects an unknown provider", async () => {
        expect((await request(app).post(`${INTEGRATIONS_BASE_PATH}/myspace/start`).set("Cookie", loginCookie)).status).toBe(400)
    })

    it("callback saves the connection encrypted and returns to the page", async () => {
        const { state, stateCookie } = await startConnect()
        mockFetch(200, tokenReply)
        const res = await request(app).get(`${DISCORD}/callback`).query({ code: "code-1", state }).set("Cookie", stateCookie)

        expect(res.status).toBe(302)
        expect(res.headers.location).toBe("/integrations?connected=discord")
        const row = await savedRow()
        expect(row?.accessToken).not.toBe("access-1")
        expect(decrypt(row!.accessToken)).toBe("access-1")
        expect(decrypt(row!.webhookUrl!)).toBe(WEBHOOK_URL)
    })

    it("callback rejects a state that doesn't match the cookie", async () => {
        const { stateCookie } = await startConnect()
        const fetchMock = mockFetch(200, tokenReply)
        const res = await request(app).get(`${DISCORD}/callback`).query({ code: "code-1", state: "attacker-state" }).set("Cookie", stateCookie)

        expect(res.headers.location).toBe(INVALID_STATE_REDIRECT)
        expect(fetchMock).not.toHaveBeenCalled()
        expect(await savedRow()).toBeNull()
    })

    it("callback rejects when the state cookie is missing", async () => {
        const { state } = await startConnect()
        const res = await request(app).get(`${DISCORD}/callback`).query({ code: "code-1", state })
        expect(res.headers.location).toBe(INVALID_STATE_REDIRECT)
        expect(await savedRow()).toBeNull()
    })

    it("callback rejects a forged cookie", async () => {
        const { state, stateCookie } = await startConnect()
        const [header = "", , signature = ""] = stateCookie.split("=")[1]!.split(".")
        const forgedPayload = Buffer.from(JSON.stringify({ userId: "someone-else", state })).toString("base64url")
        const res = await request(app)
            .get(`${DISCORD}/callback`)
            .query({ code: "code-1", state })
            .set("Cookie", `${OAUTH_STATE_COOKIE}=${header}.${forgedPayload}.${signature}`)
        expect(res.headers.location).toBe(INVALID_STATE_REDIRECT)
    })

    it("callback says cancelled when the user clicks Cancel on Discord", async () => {
        const { stateCookie } = await startConnect()
        const res = await request(app).get(`${DISCORD}/callback`).query({ error: "access_denied" }).set("Cookie", stateCookie)
        expect(res.headers.location).toBe("/integrations?error=Connection+cancelled")
    })

    it("callback clears the state cookie so it can't be used twice", async () => {
        const { state, stateCookie } = await startConnect()
        mockFetch(200, tokenReply)
        const res = await request(app).get(`${DISCORD}/callback`).query({ code: "code-1", state }).set("Cookie", stateCookie)
        expect(String(res.headers["set-cookie"])).toMatch(/oauthState=;/)
    })
})

describe("after connecting", () => {
    it("test sends the test message to the saved webhook", async () => {
        await connectDiscord()
        const fetchMock = mockFetch(204)
        expect((await request(app).post(`${DISCORD}/test`).set("Cookie", loginCookie)).status).toBe(204)

        const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
        expect(url).toBe(WEBHOOK_URL)
        expect(JSON.parse(String(init.body))).toEqual({ content: TEST_MESSAGE, allowed_mentions: { parse: [] } })
    })

    it("test fails with 409 when not connected", async () => {
        expect((await request(app).post(`${DISCORD}/test`).set("Cookie", loginCookie)).status).toBe(409)
    })

    it("turning it off blocks sending", async () => {
        await connectDiscord()
        const off = await request(app).patch(DISCORD).set("Cookie", loginCookie).send({ enabled: false })
        expect(off.status).toBe(204)
        const res = await request(app).post(`${DISCORD}/test`).set("Cookie", loginCookie)
        expect(res.status).toBe(409)
        expect(res.body.message).toBe("Discord is turned off")
    })

    it("disconnect deletes the webhook in Discord and the saved connection", async () => {
        await connectDiscord()
        const fetchMock = mockFetch(204)
        expect((await request(app).delete(DISCORD).set("Cookie", loginCookie)).status).toBe(204)
        expect(fetchMock).toHaveBeenCalledWith(WEBHOOK_URL, { method: "DELETE" })
        expect(await savedRow()).toBeNull()
    })

    it("reconnecting removes the old webhook", async () => {
        await connectDiscord()
        const { state, stateCookie } = await startConnect()
        const newWebhook = "https://discord.com/api/webhooks/456/new-token"
        const fetchMock = vi.fn(async (_url: string, init?: RequestInit) =>
            init?.method === "DELETE"
                ? new Response(null, { status: 204 })
                : new Response(JSON.stringify({ ...tokenReply, webhook: { ...tokenReply.webhook, url: newWebhook } }), { status: 200 }),
        )
        vi.stubGlobal("fetch", fetchMock)
        await request(app).get(`${DISCORD}/callback`).query({ code: "code-2", state }).set("Cookie", stateCookie)

        expect(fetchMock).toHaveBeenCalledWith(WEBHOOK_URL, { method: "DELETE" })
        expect(decrypt((await savedRow())!.webhookUrl!)).toBe(newWebhook)
    })
})
