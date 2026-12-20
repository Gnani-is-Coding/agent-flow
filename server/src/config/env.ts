import { z } from "zod"

// an empty value in the env file means "not set"
const optionalText = z.string().optional().transform((value) => value?.trim() || undefined)

const envSchema = z.object({
    PORT: z.coerce.number().int().positive(),
    ENV: z.string(),
    ALLOWED_ORIGINS: z.string().transform((origins) => origins.split(",").map((origin) => origin.trim())),
    MORGAN_LOG_FORMAT: z.string().default("dev"),
    DATABASE_URL: z.url(),
    REDIS_URL: optionalText,
    JWT_SECRET: z.string().min(32, "must be at least 32 characters"),
    CREDENTIAL_ENCRYPTION_KEY: z
        .string()
        .transform((value) => Buffer.from(value, "base64"))
        .refine((key) => key.length === 32, "must be 32 bytes in base64 (openssl rand -base64 32)"),
    ACCESS_TOKEN_TTL_MINUTES: z.coerce.number().int().positive().default(15),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(7),
    AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
    AUTH_RATE_LIMIT_WINDOW_MINUTES: z.coerce.number().int().positive().default(15),
    DISCORD_CLIENT_ID: optionalText,
    DISCORD_CLIENT_SECRET: optionalText,
    DISCORD_REDIRECT_URI: optionalText,
    hostname: z.string(),
    OPENROUTER_API_KEY: optionalText,
    OPENROUTER_MODEL: optionalText,
    GEMINI_API_KEY: optionalText,
    GEMINI_MODEL: optionalText,
    LLM_TIMEOUT_MS: z.coerce.number().int().positive().default(20_000),
    GENERATE_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
    GENERATE_RATE_LIMIT_WINDOW_MINUTES: z.coerce.number().int().positive().default(15),
})

const parsed = envSchema.safeParse(process.env)

if (!parsed.success) {
    console.error(`Invalid environment variables:\n${z.prettifyError(parsed.error)}`)
    process.exit(1)
}

export const env = parsed.data
