export type ErrorKind = "MISSING_FIELDS" | "API_FAILURE" | "AUTH_EXPIRED" | "RATE_LIMIT" | "TRANSIENT" | "INTEGRATION_NOT_CONNECTED"

export class AgentError extends Error {
    readonly kind: ErrorKind

    constructor(kind: ErrorKind, message: string) {
        super(message)
        this.name = "AgentError"
        this.kind = kind
    }
}

function isObject(e: unknown): e is Record<string, unknown> {
    return typeof e === "object" && e !== null
}

export function classifyError(e: unknown): ErrorKind {
    if (e instanceof AgentError) {
        return e.kind
    }

    if (!isObject(e)) {
        return "API_FAILURE"
    }

    if (e.code === "ECONNRESET") {
        return "TRANSIENT"
    }

    switch (e.status) {
        case 400:
            return "MISSING_FIELDS"
        case 401:
        case 403:
            return "AUTH_EXPIRED"
        case 429:
            return "RATE_LIMIT"
        default:
            return "API_FAILURE"
    }
}

export const MAX_RETRIES = 3
export const BASE_DELAY_MS = 500
const RETRYABLE: ReadonlySet<ErrorKind> = new Set(["RATE_LIMIT", "TRANSIENT", "API_FAILURE"])

export type Decision = { action: "retry_with_backoff"; delayMs: number } | { action: "escalate" }

export function decide(kind: ErrorKind, attempt: number, random: () => number = Math.random): Decision {
    if (!RETRYABLE.has(kind) || attempt >= MAX_RETRIES) return { action: "escalate" }
    const delay = BASE_DELAY_MS * 2 ** attempt
    // jitter spreads retries so many failed runs don't hit the API at the same instant
    return { action: "retry_with_backoff", delayMs: delay + random() * delay }
}
