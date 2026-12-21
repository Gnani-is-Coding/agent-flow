import { z } from "zod"
import { env } from "../config/env.js"
import { HttpError } from "../helpers/errorHelpers.js"
import type { ConnectionTokens, DecryptedConnection, Integration } from "./types.js"

export const DISCORD_AUTHORIZE_URL = "https://discord.com/oauth2/authorize"
export const DISCORD_TOKEN_URL = "https://discord.com/api/oauth2/token"
export const DISCORD_SCOPE = "webhook.incoming"
export const DISCORD_MAX_MESSAGE_LENGTH = 2000

const tokenResponseSchema = z.object({
    access_token: z.string(),
    refresh_token: z.string().optional(),
    expires_in: z.number(),
    scope: z.string(),
    webhook: z.object({ url: z.url(), name: z.string(), channel_id: z.string(), guild_id: z.string() }),
})

function discordConfig(): { clientId: string; clientSecret: string; redirectUri: string } {
    const { DISCORD_CLIENT_ID: clientId, DISCORD_CLIENT_SECRET: clientSecret, DISCORD_REDIRECT_URI: redirectUri } = env
    if (!clientId || !clientSecret || !redirectUri) throw new HttpError(503, "Discord isn't set up on this server")
    return { clientId, clientSecret, redirectUri }
}

// response_type=code, client_id, scope=DISCORD_SCOPE, state, redirect_uri, prompt=consent
function authorizeUrl(state: string): string {
    const { clientId, redirectUri } = discordConfig()
    const url = new URL(DISCORD_AUTHORIZE_URL)

    url.searchParams.set("response_type", "code")
    url.searchParams.set("client_id", clientId)
    url.searchParams.set("scope", DISCORD_SCOPE)
    url.searchParams.set("state", state)
    url.searchParams.set("redirect_uri", redirectUri)
    url.searchParams.set("prompt", "consent")

    return url.toString()
}

async function exchangeCode(code: string): Promise<ConnectionTokens> {
    const { clientId, clientSecret, redirectUri } = discordConfig()
    const response = await fetch(DISCORD_TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
            grant_type: "authorization_code",
            code,
            redirect_uri: redirectUri,
            client_id: clientId,
            client_secret: clientSecret,
        }),
    })
    if (!response.ok) throw new HttpError(502, "Discord refused the connection, try connecting again")

    const parsed = tokenResponseSchema.safeParse(await response.json())
    if (!parsed.success) throw new HttpError(502, "Discord sent an unexpected reply, try connecting again")

    const { access_token, refresh_token, expires_in, scope, webhook } = parsed.data
    return {
        accessToken: access_token,
        refreshToken: refresh_token,
        expiresAt: new Date(Date.now() + expires_in * 1000),
        scope,
        webhookUrl: webhook.url,
        details: { webhookName: webhook.name, channelId: webhook.channel_id, guildId: webhook.guild_id },
    }
}

async function send({ webhookUrl }: DecryptedConnection, message: string): Promise<void> {
    if (!webhookUrl) throw new HttpError(409, "Discord has no webhook, reconnect Discord")
    const response = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // workflow text must never ping @everyone or roles
        body: JSON.stringify({ content: message, allowed_mentions: { parse: [] } }),
    })
    if (response.status === 404) throw new HttpError(409, "The Discord webhook was deleted, reconnect Discord")
    if (response.status === 429) throw new HttpError(429, "Discord is rate limiting us, try again shortly")
    // a revoked or regenerated webhook token: retrying can't fix it, the user must reconnect
    if (response.status === 401 || response.status === 403) throw new HttpError(401, "Discord rejected the webhook, reconnect Discord")
    if (!response.ok) throw new HttpError(502, `Discord didn't accept the message (status ${response.status})`)
}

async function disconnect({ webhookUrl }: { webhookUrl?: string }): Promise<void> {
    if (!webhookUrl) return
    const response = await fetch(webhookUrl, { method: "DELETE" })
    // 404: the user already deleted the webhook in Discord, which is the outcome we want
    if (!response.ok && response.status !== 404) throw new HttpError(502, "Couldn't remove the webhook from Discord, try again")
}

export const discord: Integration = { provider: "DISCORD", name: "Discord", authorizeUrl, exchangeCode, send, disconnect }
