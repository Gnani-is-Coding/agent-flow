import { z } from "zod"
import { NODE_KINDS, type GeneratedGraph } from "@agentflow/shared"
import { toGraph, type Graph } from "./graph.js"
import { SYSTEM_PROMPT } from "./prompt.js"
import { PROVIDERS, type Provider } from "./providers.js"
import { buildFromRules } from "./ruleBased.js"

const MAX_NODES = 20

const draftSchema = z.object({
    nodes: z
        .array(
            z.object({
                id: z.string().trim().min(1),
                kind: z.enum(NODE_KINDS),
                config: z.record(z.string(), z.union([z.string(), z.number()])).optional(),
            }),
        )
        .min(2)
        .max(MAX_NODES),
    edges: z.array(z.object({ source: z.string(), target: z.string() })),
})

// models often wrap the JSON in prose or a code fence
export function parseReply(reply: string): Graph {
    const start = reply.indexOf("{")
    const end = reply.lastIndexOf("}")
    if (start === -1 || end <= start) throw new Error("Reply holds no JSON object")

    const { nodes, edges } = draftSchema.parse(JSON.parse(reply.slice(start, end + 1)))
    return toGraph(
        nodes.map(({ config, ...node }) => (config ? { ...node, config } : node)),
        edges,
    )
}

// ponytail: one attempt per provider; add a retry that feeds the error back if fallbacks fire too often
async function generateWorkflow(prompt: string, providers: readonly Provider[] = PROVIDERS): Promise<GeneratedGraph> {
    for (const provider of providers) {
        if (!provider.isConfigured) continue
        try {
            return { ...parseReply(await provider.complete(SYSTEM_PROMPT, prompt)), source: provider.source }
        } catch (e: unknown) {
            console.warn(`[generate] ${provider.source} failed, trying the next option:`, e instanceof Error ? e.message : e)
        }
    }
    return buildFromRules(prompt)
}

export { generateWorkflow }
export const generation = { generateWorkflow }
