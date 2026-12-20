export interface SystemStatus {
    ai: { openrouter: boolean; gemini: boolean; active: string }
    encryptionKey: boolean
    queue: "redis" | "memory"
    discordApp: boolean
}
