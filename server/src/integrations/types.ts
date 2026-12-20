import type { ToolProvider } from "../generated/prisma/enums.js"

export interface ConnectionTokens {
    accessToken: string
    refreshToken?: string
    expiresAt?: Date
    scope?: string
    webhookUrl?: string
    details?: Record<string, string>
}

export interface Integration {
    provider: ToolProvider
    authorizeUrl: (state: string) => string
    exchangeCode: (code: string) => Promise<ConnectionTokens>
    disconnect: (saved: { webhookUrl?: string }) => Promise<void>
}
