import { prisma } from "../config/db.js"
import type { Prisma } from "../generated/prisma/client.js"
import { decrypt, encrypt } from "../helpers/crypto.js"
import { HttpError } from "../helpers/errorHelpers.js"
import { integrations, type ProviderSlug } from "../integrations/index.js"
import type { DecryptedConnection } from "../integrations/types.js"

export const TEST_MESSAGE = "agent-flow test message: your connection works."

interface ConnectionSummary {
    provider: ProviderSlug
    name: string
    connected: boolean
    enabled: boolean
    details: Prisma.JsonValue | null
    connectedAt: Date | null
}

const whereOwn = (userId: string, slug: ProviderSlug): Prisma.ToolConnectionWhereUniqueInput => ({
    userId_provider: { userId, provider: integrations[slug].provider },
})

const encryptOptional = (value?: string): string | null => (value ? encrypt(value) : null)

// tokens and webhook URLs never leave the server
async function list(userId: string): Promise<ConnectionSummary[]> {
    const saved = await prisma.toolConnection.findMany({
        where: { userId },
        select: { provider: true, enabled: true, details: true, createdAt: true },
    })
    return (Object.keys(integrations) as ProviderSlug[]).map((slug) => {
        const { provider, name } = integrations[slug]
        const row = saved.find((connection) => connection.provider === provider)
        return { provider: slug, name, connected: Boolean(row), enabled: row?.enabled ?? false, details: row?.details ?? null, connectedAt: row?.createdAt ?? null }
    })
}

function authorizeUrl(slug: ProviderSlug, state: string): string {
    return integrations[slug].authorizeUrl(state)
}

async function connect(userId: string, slug: ProviderSlug, code: string): Promise<void> {
    const integration = integrations[slug]
    const tokens = await integration.exchangeCode(code)
    const previous = await prisma.toolConnection.findUnique({ where: whereOwn(userId, slug), select: { webhookUrl: true } })

    const data = {
        accessToken: encrypt(tokens.accessToken),
        refreshToken: encryptOptional(tokens.refreshToken),
        expiresAt: tokens.expiresAt ?? null,
        scope: tokens.scope ?? null,
        webhookUrl: encryptOptional(tokens.webhookUrl),
        details: tokens.details,
        enabled: true,
    }
    await prisma.toolConnection.upsert({
        where: whereOwn(userId, slug),
        create: { userId, provider: integration.provider, ...data },
        update: data,
    })

    // reconnect: remove the old webhook so the old channel stops getting messages
    if (previous?.webhookUrl) {
        await integration
            .disconnect({ webhookUrl: decrypt(previous.webhookUrl) })
            .catch((e: unknown) => process.emitWarning(`old ${integration.name} webhook not removed: ${String(e)}`))
    }
}

async function getConnection(userId: string, slug: ProviderSlug): Promise<DecryptedConnection> {
    const { name } = integrations[slug]
    const row = await prisma.toolConnection.findUnique({ where: whereOwn(userId, slug) })
    if (!row) throw new HttpError(409, `${name} isn't connected`)
    if (!row.enabled) throw new HttpError(409, `${name} is turned off`)
    return { accessToken: decrypt(row.accessToken), webhookUrl: row.webhookUrl ? decrypt(row.webhookUrl) : undefined }
}

async function sendTest(userId: string, slug: ProviderSlug): Promise<void> {
    await integrations[slug].send(await getConnection(userId, slug), TEST_MESSAGE)
}

async function setEnabled(userId: string, slug: ProviderSlug, enabled: boolean): Promise<void> {
    const { count } = await prisma.toolConnection.updateMany({ where: { userId, provider: integrations[slug].provider }, data: { enabled } })
    if (count === 0) throw new HttpError(404, `${integrations[slug].name} isn't connected`)
}

async function disconnect(userId: string, slug: ProviderSlug): Promise<void> {
    const row = await prisma.toolConnection.findUnique({ where: whereOwn(userId, slug), select: { webhookUrl: true } })
    if (!row) return
    await integrations[slug].disconnect({ webhookUrl: row.webhookUrl ? decrypt(row.webhookUrl) : undefined })
    await prisma.toolConnection.delete({ where: whereOwn(userId, slug) })
}

export const integration = { list, authorizeUrl, connect, getConnection, sendTest, setEnabled, disconnect }
