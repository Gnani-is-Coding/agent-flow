import { z } from "zod"
import type { GenerationSource } from "@agentflow/shared"
import { env } from "../../config/env.js"
import { HttpError } from "../../helpers/errorHelpers.js"

export interface Provider {
    source: GenerationSource
    isConfigured: boolean
    complete: (system: string, user: string) => Promise<string>
}

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models"
const BAD_GATEWAY = 502
const MAX_ERROR_DETAIL = 200
// a graph reply is small; without a cap OpenRouter reserves credit for the model's full output limit
const MAX_REPLY_TOKENS = 4000
// low: the reply must be a correct graph, not a creative one
const TEMPERATURE = 0.2

const openRouterReply = z.object({
    choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1),
})

const geminiReply = z.object({
    candidates: z.array(z.object({ content: z.object({ parts: z.array(z.object({ text: z.string() })) }) })).min(1),
})

async function postJson(url: string, headers: Record<string, string>, body: unknown): Promise<unknown> {
    const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(env.LLM_TIMEOUT_MS),
    })
    if (!res.ok) {
        const detail = (await res.text()).slice(0, MAX_ERROR_DETAIL)
        throw new HttpError(BAD_GATEWAY, `${new URL(url).host} responded ${res.status}: ${detail}`)
    }
    return res.json()
}

// the models list prints ids as "models/<id>"; accept either form
const geminiModel = (env.GEMINI_MODEL ?? "").replace(/^models\//, "")

const openRouter: Provider = {
    source: "openrouter",
    isConfigured: Boolean(env.OPENROUTER_API_KEY && env.OPENROUTER_MODEL),
    complete: async (system, user) => {
        const reply = await postJson(
            OPENROUTER_URL,
            { Authorization: `Bearer ${env.OPENROUTER_API_KEY}` },
            {
                model: env.OPENROUTER_MODEL,
                temperature: TEMPERATURE,
                max_tokens: MAX_REPLY_TOKENS,
                messages: [
                    { role: "system", content: system },
                    { role: "user", content: user },
                ],
            },
        )
        return openRouterReply.parse(reply).choices[0]?.message.content ?? ""
    },
}

const gemini: Provider = {
    source: "gemini",
    isConfigured: Boolean(env.GEMINI_API_KEY && env.GEMINI_MODEL),
    complete: async (system, user) => {
        const reply = await postJson(
            `${GEMINI_URL}/${encodeURIComponent(geminiModel)}:generateContent`,
            { "x-goog-api-key": env.GEMINI_API_KEY ?? "" },
            {
                system_instruction: { parts: [{ text: system }] },
                contents: [{ role: "user", parts: [{ text: user }] }],
                generationConfig: { temperature: TEMPERATURE, responseMimeType: "application/json" },
            },
        )
        const parts = geminiReply.parse(reply).candidates[0]?.content.parts ?? []
        return parts.map((part) => part.text).join("")
    },
}

export const PROVIDERS: readonly Provider[] = [openRouter, gemini]
