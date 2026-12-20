import type { ToolProvider } from "../generated/prisma/enums.js"

export interface ConnectionTokens {
    accessToken: string
    refreshToken?: string
    expiresAt?: Date
    scope?: string
    webhookUrl?: string
    details?: Record<string, string>
}

export interface DecryptedConnection {
    accessToken: string
    webhookUrl?: string
}

export interface Integration {
    provider: ToolProvider
    name: string
    authorizeUrl: (state: string) => string
    exchangeCode: (code: string) => Promise<ConnectionTokens>
    send: (connection: DecryptedConnection, message: string) => Promise<void>
    disconnect: (saved: { webhookUrl?: string }) => Promise<void>
}
